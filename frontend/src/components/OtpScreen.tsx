import { useEffect, useState, type FormEvent } from 'react'
import { sendOtp, verifyOtp } from '../api'
import { Button, Input } from './ui'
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
    const value = otp.trim()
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
    <form onSubmit={submit} className="-mt-1">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Almost there</p>
      <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Enter your code</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
        We sent a {session.codeLength}-digit code to{' '}
        <span className="font-medium text-slate-800 break-all">{session.email}</span>.
        Check spam if it is not in your inbox.
      </p>

      <label className="mt-5 mb-1.5 block text-xs font-medium text-slate-600" htmlFor="zitere-otp">
        One-time code
      </label>
      <Input
        id="zitere-otp"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder={'0'.repeat(session.codeLength)}
        maxLength={session.codeLength}
        value={otp}
        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
        autoFocus
        className="!my-0 rounded-xl border-slate-200 bg-slate-50 text-center text-lg tracking-[0.35em] font-semibold tabular-nums focus:bg-white"
      />

      <Button type="submit" disabled={busy} className="mt-4 rounded-xl">
        {busy ? 'Verifying...' : 'Verify and open wallet'}
      </Button>

      <div className="mt-4 flex items-center justify-between text-sm">
        <button
          type="button"
          onClick={onChangeEmail}
          disabled={busy}
          className="font-medium text-slate-500 hover:text-slate-800 disabled:opacity-50"
        >
          Change email
        </button>
        <button
          type="button"
          onClick={resend}
          disabled={busy || secondsLeft > 0}
          className="font-medium text-blue-600 hover:text-blue-700 disabled:text-slate-400"
        >
          {secondsLeft > 0 ? `Resend in ${secondsLeft}s` : 'Resend code'}
        </button>
      </div>
    </form>
  )
}
