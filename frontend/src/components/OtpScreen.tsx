import { useEffect, useState, type FormEvent } from 'react'
import { sendOtp, verifyOtp } from '../api'
import OtpInput from './OtpInput'
import type { OtpScreenProps } from '../types'

export default function OtpScreen({
  session,
  onResent,
  onChangeEmail,
  onVerified,
  setStatus,
}: OtpScreenProps) {
  const [otp, setOtp] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const resendAt = session.sentAt + session.resendAfterSeconds * 1000
  const secondsLeft = Math.max(0, Math.ceil((resendAt - now) / 1000))

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    await verify(otp)
  }

  async function verify(value: string) {
    if (busy) return
    if (value.length !== session.codeLength) {
      return setStatus(`Enter the ${session.codeLength}-digit code`)
    }

    setBusy(true)
    setStatus('Verifying...')
    try {
      const data = await verifyOtp(session.email, value)
      if (data.success) {
        setStatus('')
        onVerified(data.user)
      } else {
        setOtp('')
        setStatus(data.message)
      }
    } catch {
      setStatus('Cannot reach server.')
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    setBusy(true)
    setStatus('Sending a new code...')
    try {
      const data = await sendOtp(session.email)
      if (data.success) {
        setOtp('')
        setStatus('New code sent')
        onResent({
          ...session,
          email: data.email,
          codeLength: data.codeLength,
          resendAfterSeconds: data.resendAfterSeconds,
          sentAt: Date.now(),
        })
      } else {
        setStatus(data.message)
      }
    } catch {
      setStatus('Cannot reach server.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-emerald-500 text-white shadow-lg shadow-blue-500/25">
        <svg viewBox="0 0 24 24" width={26} height={26} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="m4 7 8 6 8-6" />
        </svg>
      </span>
      <h2 className="mt-5 text-3xl font-extrabold tracking-tight">Check your email</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
        Enter the {session.codeLength}-digit code we sent to
      </p>
      <div className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-slate-50 dark:bg-slate-950 px-4 py-3 ring-1 ring-slate-100 dark:ring-slate-800">
        <span className="min-w-0 truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{session.email}</span>
        <button
          type="button"
          onClick={onChangeEmail}
          disabled={busy}
          className="shrink-0 text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50"
        >
          Change
        </button>
      </div>

      <div className="mt-6">
        <OtpInput
          id="zitere-otp"
          length={session.codeLength}
          value={otp}
          onChange={setOtp}
          onComplete={verify}
          disabled={busy}
          autoFocus
        />
      </div>

      <button
        type="submit"
        disabled={busy || otp.length !== session.codeLength}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 py-4 text-base font-bold text-white shadow-lg shadow-slate-900/20 transition-all hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 dark:disabled:bg-slate-700 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:shadow-none"
      >
        {busy ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-white" />
            Verifying...
          </>
        ) : (
          'Verify code'
        )}
      </button>

      <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
        Didn't get it? Check spam, or{' '}
        <button
          type="button"
          onClick={resend}
          disabled={busy || secondsLeft > 0}
          className="font-semibold text-blue-600 hover:text-blue-700 disabled:font-medium disabled:text-slate-400 dark:disabled:text-slate-500"
        >
          {secondsLeft > 0 ? `resend in ${secondsLeft}s` : 'resend the code'}
        </button>
      </p>
    </form>
  )
}
