import { useEffect, useState } from 'react'
import { checkUsername } from './api'

/**
 * Profile rules, mirrored from backend/src/profile.ts so the form can explain problems
 * before saving. The server has the final say.
 */

export const USERNAME_MAX = 20
export const NAME_MAX = 60

/** localStorage key: "1" hides the balance on the dashboard. */
export const HIDE_KEY = 'zitere.hideBalance'

export const cleanName = (raw: string) => raw.trim().replace(/\s+/g, ' ')
export const cleanUsername = (raw: string) => raw.trim().replace(/^@/, '').toLowerCase()

export function nameError(name: string): string | null {
  if (name.length < 2) return 'Enter your full name'
  if (name.length > NAME_MAX) return `Keep your name under ${NAME_MAX} characters`
  if (!/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u.test(name)) return 'Use letters only in your name'
  return null
}

export function usernameError(username: string): string | null {
  if (username.length < 3) return 'Username needs at least 3 characters'
  if (username.length > USERNAME_MAX) return `Username can be at most ${USERNAME_MAX} characters`
  if (!/^[a-z]/.test(username)) return 'Username must start with a letter'
  if (!/^[a-z][a-z0-9_]*$/.test(username)) return 'Use only letters, numbers and _'
  return null
}

/** Suggests a username from a full name: "Ada Obi-Eze" -> "ada_obieze". */
export function suggestUsername(fullName: string): string {
  const parts = fullName
    .normalize('NFKD')
    .replace(/[^\p{L}\s]/gu, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
  return parts.slice(0, 2).join('_').slice(0, USERNAME_MAX)
}

/** "Ada Obi" -> "AO"; falls back to the email. */
export function initialsOf(fullName: string | undefined, email: string): string {
  const words = (fullName ?? '').split(/\s+/).filter(Boolean)
  if (words.length >= 2) return (words[0][0] + words[words.length - 1][0]).toUpperCase()
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (email.slice(0, 2) || 'ZT').toUpperCase()
}

/** First name for greetings; falls back to the email's local part. */
export function firstNameOf(fullName: string | undefined, email: string): string {
  const first = (fullName ?? '').split(/\s+/).find(Boolean)
  if (first) return first
  const local = email.split('@')[0] ?? ''
  const word = local.split(/[._\-+\d]+/).find(Boolean) ?? local
  return word ? word[0].toUpperCase() + word.slice(1) : 'there'
}

export type UsernameState =
  | { state: 'idle' }
  | { state: 'invalid'; message: string }
  | { state: 'checking' }
  | { state: 'available' }
  | { state: 'taken'; message: string }
  | { state: 'unknown' }

/** Debounced availability check while the user types. `current` is their own username (always fine). */
export function useUsernameStatus(raw: string, current?: string): UsernameState {
  const username = cleanUsername(raw)
  const problem = username ? usernameError(username) : null
  const skip = !username || problem !== null || username === current
  const [result, setResult] = useState<{ username: string; state: UsernameState } | null>(null)

  useEffect(() => {
    if (skip) return
    let live = true
    const id = setTimeout(() => {
      checkUsername(username)
        .then((r) => {
          if (!live) return
          if (!r.success) setResult({ username, state: { state: 'unknown' } })
          else if (r.available) setResult({ username, state: { state: 'available' } })
          else setResult({ username, state: { state: 'taken', message: r.message ?? `@${username} is taken` } })
        })
        .catch(() => live && setResult({ username, state: { state: 'unknown' } }))
    }, 350)
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [username, skip])

  if (!username) return { state: 'idle' }
  if (problem) return { state: 'invalid', message: problem }
  if (username === current) return { state: 'available' }
  return result?.username === username ? result.state : { state: 'checking' }
}
