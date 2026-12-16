import { useEffect, useState } from 'react'
import { payProfile } from './api'

/** Short form for avatars: no ztr_ or @. */
export const idBody = (raw: string) => raw.trim().replace(/^(ztr_|@)/i, '').toLowerCase()

/** What a recipient field keeps: lower case, no spaces, and just the ID when a pay link is pasted. */
export function cleanRecipient(raw: string) {
  const text = raw.trim().toLowerCase()
  return /\/pay\/(ztr_[a-z0-9-]+)/.exec(text)?.[1] ?? text
}

/** The recipient to look up (ztr_ ID, @username, or either without its prefix), or '' while incomplete. */
export function recipientKey(raw: string) {
  const text = cleanRecipient(raw)
  return /^(ztr_[a-z0-9-]{4,40}|@?[a-z0-9_-]{3,40})$/.test(text) && text !== 'ztr_' ? text : ''
}

/** `unknown` = the lookup itself failed, so the server decides when the payment is sent. */
export type Recipient =
  | { state: 'idle' | 'checking' | 'missing' | 'unknown' }
  | { state: 'found'; fiberId: string; name?: string; username?: string }

/** Looks up Zitere users while they are typed. Answers are kept while the screen is open. */
export function useRecipients(keys: string[]): (key: string) => Recipient {
  const [known, setKnown] = useState<Record<string, Recipient>>({})
  const pending = [...new Set(keys)].filter((key) => key && !known[key]).join(',')

  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => {
      for (const key of pending.split(',')) {
        payProfile(key)
          .then(
            (r): Recipient =>
              r.success ? { state: 'found', fiberId: r.fiberId, name: r.fullName, username: r.username } : { state: 'missing' },
          )
          .catch((): Recipient => ({ state: 'unknown' }))
          .then((answer) => setKnown((prev) => ({ ...prev, [key]: answer })))
      }
    }, 350)
    return () => clearTimeout(timer)
  }, [pending])

  return (key) => (key ? (known[key] ?? { state: 'checking' }) : { state: 'idle' })
}
