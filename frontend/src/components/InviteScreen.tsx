import { useEffect, useState } from 'react'
import { inviteLink, referral } from '../api'
import type { ReferralResponse, SetStatus } from '../types'

type ReferralInfo = Extract<ReferralResponse, { success: true }>

export default function InviteScreen({
  setStatus,
  onBack,
}: {
  setStatus: SetStatus
  onBack: () => void
}) {
  const [info, setInfo] = useState<ReferralInfo | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    referral()
      .then((data) => {
        if (data.success) setInfo(data)
        else setStatus(data.message)
      })
      .catch(() => setStatus('Could not reach server'))
  }, [setStatus])

  async function copy() {
    if (!info) return
    try {
      await navigator.clipboard.writeText(inviteLink(info.referralCode))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setStatus('Could not copy link')
    }
  }

  if (!info) return <p className="text-slate-500">Loading invite info…</p>

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Invite friends</h2>
        <p className="mt-1 text-sm text-slate-500">
          Share your code. You and they each get ${info.bonusUSD.toFixed(2)} in test dollars when
          they join, for your first {info.maxRewarded} invites.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Your invite code</p>
        <p className="mt-2 font-mono text-3xl font-bold tracking-widest text-slate-900">{info.referralCode}</p>
        <button
          type="button"
          onClick={copy}
          className="mt-4 rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          {copied ? 'Copied!' : 'Copy invite link'}
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <p className="text-sm text-slate-500">People joined with your code</p>
        <p className="mt-1 text-2xl font-semibold text-slate-900">{info.invited}</p>
        <p className="mt-1 text-xs text-slate-400">
          {info.rewarded} of {info.maxRewarded} bonuses earned
        </p>
      </div>

      <button type="button" onClick={onBack} className="text-sm text-slate-500 hover:text-slate-700">
        ← Back
      </button>
    </div>
  )
}
