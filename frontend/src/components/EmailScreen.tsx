import { useState, type FormEvent } from 'react'
import { sendOtp } from '../api'
import { pendingReferral } from '../referral'
import type { EmailScreenProps } from '../types'

export default function EmailScreen({ onSent, setStatus }: EmailScreenProps) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [invite] = useState(pendingReferral)
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = email.trim()
    if (!valid) return setStatus('Enter a valid email address')

    setBusy(true)
    setStatus('Sending code...')
    try {
      const data = await sendOtp(value)
      if (data.success) {
        setStatus('')
        onSent({
          email: data.email,
          codeLength: data.codeLength,
          resendAfterSeconds: data.resendAfterSeconds,
          sentAt: Date.now(),
        })
      } else {
        setStatus(data.message)
      }
    } catch {
      setStatus('Cannot reach server. Is it running?')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <h2 className="text-3xl font-extrabold tracking-tight">Get started</h2>
      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Sign in or create your wallet with your email.</p>
      {invite ? (
        <p className="mt-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800">
          You were invited. Code <span className="font-mono font-semibold">{invite}</span> will be applied if you
          create a new account.
        </p>
      ) : null}

      <label className="mt-7 block text-xs font-semibold text-slate-600 dark:text-slate-300" htmlFor="zitere-email">
        Email address
      </label>
      <div className="relative mt-1.5">
        <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500">
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="m4 7 8 6 8-6" />
        </svg>
        <input
          id="zitere-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoFocus
          className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 py-4 pl-12 pr-4 text-base outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-4 focus:ring-blue-500/10"
        />
      </div>

      <button
        type="submit"
        disabled={busy || !valid}
        className="group mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 py-4 text-base font-bold text-white shadow-lg shadow-slate-900/20 transition-all hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 dark:disabled:bg-slate-700 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:shadow-none"
      >
        {busy ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-white" />
            Sending code...
          </>
        ) : (
          <>
            Continue
            <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="transition-transform group-enabled:group-hover:translate-x-0.5">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </>
        )}
      </button>

    </form>
  )
}
