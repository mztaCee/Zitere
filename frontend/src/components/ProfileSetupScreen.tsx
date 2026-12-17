import { useState } from 'react'
import ProfileForm from './ProfileForm'
import { cleanName, cleanUsername, initialsOf } from '../profile'
import type { SetStatus, User } from '../types'

interface ProfileSetupScreenProps {
  user: User | null
  email: string
  onDone: (user: User) => void
  onSignOut: () => void
  setStatus: SetStatus
}

/** Shown once after the first sign-in (and to older accounts without a profile). */
export default function ProfileSetupScreen({ user, email, onDone, onSignOut, setStatus }: ProfileSetupScreenProps) {
  const [draft, setDraft] = useState({ fullName: user?.fullName ?? '', username: user?.username ?? '' })
  const name = cleanName(draft.fullName)
  const handle = cleanUsername(draft.username)

  return (
    <div>
      <h2 className="text-3xl font-extrabold tracking-tight">Make it yours</h2>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">How people will see you on Zitere.</p>

      {/* Live preview */}
      <div className="relative mt-5 overflow-hidden rounded-2xl bg-slate-950 p-4 text-white">
        <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-500/40 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-blue-600/40 blur-2xl" />
        <div className="relative flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-emerald-500 text-base font-black">
            {initialsOf(name, email)}
          </span>
          <div className="min-w-0">
            <p className={`truncate text-base font-bold ${name ? '' : 'text-white/40'}`}>{name || 'Your name'}</p>
            <p className={`truncate text-sm ${handle ? 'text-emerald-300' : 'text-white/40'}`}>@{handle || 'username'}</p>
          </div>
        </div>
      </div>

      <div className="mt-5">
        <ProfileForm user={user} submitLabel="Continue to wallet" onSaved={onDone} setStatus={setStatus} onDraft={setDraft} />
      </div>

      <p className="mt-4 text-center text-xs text-slate-400 dark:text-slate-500">
        Signed in as <span className="font-medium text-slate-600 dark:text-slate-300">{email}</span> ·{' '}
        <button type="button" onClick={onSignOut} className="font-semibold text-slate-600 dark:text-slate-300 underline-offset-2 hover:underline">
          Not you?
        </button>
      </p>
    </div>
  )
}
