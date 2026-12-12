import { useState, type FormEvent } from 'react'
import { sendOtp } from '../api'
import { Button, Input } from './ui'
import type { EmailScreenProps } from '../types'

export default function EmailScreen({ onSent, setStatus }: EmailScreenProps) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const value = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return setStatus('Enter a valid email address')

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
    <form onSubmit={submit} className="-mt-1">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Welcome</p>
      <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Sign in to Zitere</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
        Hold dollars from your OPay wallet. We will email you a one-time code - no passwords, no crypto jargon.
      </p>

      <label className="mt-5 mb-1.5 block text-xs font-medium text-slate-600" htmlFor="zitere-email">
        Email address
      </label>
      <Input
        id="zitere-email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.com"
        maxLength={254}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoFocus
        className="!my-0 rounded-xl border-slate-200 bg-slate-50 focus:bg-white"
      />

      <Button type="submit" disabled={busy} className="mt-4 rounded-xl">
        {busy ? 'Sending code...' : 'Continue'}
      </Button>

      <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-400">
        By continuing you get a demo wallet on Fiber testnet. OPay funding is simulated for the hackathon.
      </p>
    </form>
  )
}
