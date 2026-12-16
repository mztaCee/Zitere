import { useEffect, useState } from 'react'
import { payProfile } from './api'

const ID_BODY = /^[a-z0-9-]{4,40}$/i

/** "ztr_abc123", "abc123" or " ZTR_abc123 " all become "abc123". */
export const idBody = (raw: string) => raw.trim().replace(/^ztr_/i, '').toLowerCase()

/** The full ztr_ ID for what was typed, or '' while it is not a complete ID. */
export function toFiberId(raw: string) {
  const body = idBody(raw)
  return ID_BODY.test(body) ? `ztr_${body}` : ''
}

/** `unknown` = the lookup itself failed, so the server decides when the payment is sent. */
export type Recipient =
  | { state: 'idle' | 'checking' | 'missing' | 'unknown' }
  | { state: 'found'; name?: string; username?: string }

/** Looks up Zitere users while their IDs are typed. Answers are kept per ID. */
export function useRecipients(ids: string[]): (id: string) => Recipient {
  const [known, setKnown] = useState<Record<string, Recipient>>({})
  const pending = [...new Set(ids)].filter((id) => id && !known[id]).join(',')

  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => {
      for (const id of pending.split(',')) {
        payProfile(id)
          .then((r): Recipient => (r.success ? { state: 'found', name: r.fullName, username: r.username } : { state: 'missing' }))
          .catch((): Recipient => ({ state: 'unknown' }))
          .then((answer) => setKnown((prev) => ({ ...prev, [id]: answer })))
      }
    }, 350)
    return () => clearTimeout(timer)
  }, [pending])

  return (id) => (id ? (known[id] ?? { state: 'checking' }) : { state: 'idle' })
}
