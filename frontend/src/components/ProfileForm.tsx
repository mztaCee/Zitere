import { useState, type FormEvent, type ReactNode } from 'react'
import { saveProfile } from '../api'
import {
  NAME_MAX,
  USERNAME_MAX,
  cleanName,
  cleanUsername,
  nameError,
  suggestUsername,
  useUsernameStatus,
} from '../profile'
import type { SetStatus, User } from '../types'

interface ProfileFormProps {
  user: User | null
  submitLabel: string
  onSaved: (user: User) => void
  setStatus: SetStatus
  /** Extra content under the fields, above the button. */
  children?: ReactNode
  /** Called as the user types, for a live preview. */
  onDraft?: (draft: { fullName: string; username: string }) => void
}

const field =
  'w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3.5 text-base text-slate-900 dark:text-slate-50 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/10'

/** Full name + @username, with a live availability check. Used by first-time setup and Settings. */
export default function ProfileForm({ user, submitLabel, onSaved, setStatus, children, onDraft }: ProfileFormProps) {
  const [fullName, setFullName] = useState(user?.fullName ?? '')
  const [username, setUsername] = useState(user?.username ?? '')
  // Until the user types a username, keep suggesting one from their name.
  const [touched, setTouched] = useState(Boolean(user?.username))
  const [busy, setBusy] = useState(false)
  const [tried, setTried] = useState(false)

  const handle = cleanUsername(username)
  const check = useUsernameStatus(username, user?.username)
  const nameProblem = nameError(cleanName(fullName))
  const changed = cleanName(fullName) !== (user?.fullName ?? '') || handle !== (user?.username ?? '')
  const ready = !nameProblem && (check.state === 'available' || check.state === 'unknown') && changed

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setTried(true)
    if (nameProblem) return setStatus(nameProblem)
    if (check.state === 'invalid' || check.state === 'taken') return setStatus(check.message)
    if (!ready) return
    setBusy(true)
    try {
      const data = await saveProfile(cleanName(fullName), handle)
      if (data.success) onSaved(data.user)
      else setStatus(data.message)
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  const hint = (() => {
    switch (check.state) {
      case 'checking':
        return <span className="text-slate-400 dark:text-slate-500">Checking @{handle}...</span>
      case 'available':
        return handle === user?.username ? (
          <span className="text-slate-400 dark:text-slate-500">This is your username</span>
        ) : (
          <span className="font-medium text-emerald-600">@{handle} is available</span>
        )
      case 'taken':
      case 'invalid':
        return <span className="font-medium text-rose-600">{check.message}</span>
      case 'unknown':
        return <span className="text-slate-400 dark:text-slate-500">Couldn't check right now, we'll check when you save</span>
      default:
        return <span className="text-slate-400 dark:text-slate-500">Letters, numbers and _ · people can find you by it</span>
    }
  })()

  return (
    <form onSubmit={submit} noValidate>
      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300" htmlFor="profile-name">
        Full name
      </label>
      <input
        id="profile-name"
        autoComplete="name"
        autoFocus={!user?.fullName}
        placeholder="Ada Obi"
        maxLength={NAME_MAX}
        value={fullName}
        onChange={(e) => {
          const next = touched ? username : suggestUsername(e.target.value)
          setFullName(e.target.value)
          setUsername(next)
          onDraft?.({ fullName: e.target.value, username: next })
        }}
        className={`${field} mt-1.5 ${tried && nameProblem ? 'border-rose-300 bg-rose-50 dark:bg-rose-950/40/50 dark:bg-rose-950/30' : ''}`}
      />
      {tried && nameProblem ? <p className="mt-1.5 text-xs font-medium text-rose-600">{nameProblem}</p> : null}

      <label className="mt-4 block text-xs font-semibold text-slate-600 dark:text-slate-300" htmlFor="profile-username">
        Username
      </label>
      <div className="relative mt-1.5">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base font-semibold text-slate-400 dark:text-slate-500">@</span>
        <input
          id="profile-username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="ada_obi"
          maxLength={USERNAME_MAX + 1}
          value={username}
          onChange={(e) => {
            const next = e.target.value.replace(/\s/g, '').toLowerCase()
            setTouched(true)
            setUsername(next)
            onDraft?.({ fullName, username: next })
          }}
          className={`${field} pl-9 pr-11 ${
            check.state === 'taken' || check.state === 'invalid' ? 'border-rose-300 bg-rose-50 dark:bg-rose-950/40/50 dark:bg-rose-950/30' : ''
          }`}
        />
        <span className="absolute right-4 top-1/2 -translate-y-1/2">
          {check.state === 'checking' ? (
            <span className="block h-4 w-4 animate-spin rounded-full border-2 border-slate-300 dark:border-slate-600 border-t-blue-500" />
          ) : check.state === 'available' ? (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
              <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            </span>
          ) : check.state === 'taken' || check.state === 'invalid' ? (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-xs font-black text-white">!</span>
          ) : null}
        </span>
      </div>
      <p className="mt-1.5 min-h-4 text-xs">{hint}</p>

      {children}

      <button
        type="submit"
        disabled={busy || !ready}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 py-4 text-base font-bold text-white shadow-lg shadow-slate-900/20 transition-all hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 dark:disabled:bg-slate-700 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:shadow-none"
      >
        {busy ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-white" />
            Saving...
          </>
        ) : (
          submitLabel
        )}
      </button>
    </form>
  )
}
