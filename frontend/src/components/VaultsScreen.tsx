import { useState } from 'react'
import { createVault, depositVault, withdrawVault } from '../api'
import { notify } from '../notify'
import type { VaultsScreenProps } from '../types'
import { ShieldIcon } from './icons'

export default function VaultsScreen({
  balanceUSD,
  vaults,
  ngnPerUsd,
  onChanged,
  onBack,
  setStatus,
}: VaultsScreenProps) {
  const [name, setName] = useState('')
  const [unlockAt, setUnlockAt] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [amounts, setAmounts] = useState<Record<string, string>>({})

  const total = vaults.reduce((s, v) => s + v.balanceUSD, 0)

  async function create() {
    const clean = name.trim()
    if (!clean) {
      setStatus('Give the vault a name')
      return
    }
    // The input has no time zone: convert from the user's local time before sending it.
    const unlock = unlockAt ? new Date(unlockAt) : null
    if (unlock && !(unlock.getTime() > Date.now())) {
      setStatus('Pick an unlock date in the future')
      return
    }
    setBusy('create')
    try {
      const res = await createVault(clean, unlock?.toISOString())
      if (res.success) {
        setName('')
        setUnlockAt('')
        onChanged(balanceUSD, res.vaults)
        notify.success('Vault created', clean)
      } else {
        setStatus(res.message)
      }
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(null)
    }
  }

  async function move(id: string, dir: 'deposit' | 'withdraw') {
    const raw = amounts[id] ?? ''
    const amount = Math.round(Number(raw) * 100) / 100
    if (!Number.isFinite(amount) || amount <= 0) {
      setStatus('Enter a positive amount')
      return
    }
    setBusy(id + dir)
    try {
      const res = dir === 'deposit' ? await depositVault(id, amount) : await withdrawVault(id, amount)
      if (res.success) {
        setAmounts((prev) => ({ ...prev, [id]: '' }))
        onChanged(res.balanceUSD, res.vaults)
        notify.success(dir === 'deposit' ? 'Deposited' : 'Withdrawn', `$${amount.toFixed(2)}`)
      } else {
        setStatus(res.message)
      }
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Savings vaults</h2>
          <p className="text-sm text-slate-500">
            {total > 0 ? `$${total.toFixed(2)} locked` : 'Lock dollars away from everyday spending'} · ≈ ₦
            {Math.round(total * ngnPerUsd).toLocaleString('en-NG')}
          </p>
        </div>
        <button type="button" onClick={onBack} className="text-sm font-semibold text-blue-600 hover:text-blue-700">
          Back
        </button>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="mb-3 text-sm font-semibold">New vault</h3>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            placeholder="Name (e.g. Rent, Travel)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-blue-500"
          />
          <input
            type="datetime-local"
            aria-label="Unlock date (optional)"
            value={unlockAt}
            onChange={(e) => setUnlockAt(e.target.value)}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={() => void create()}
            disabled={busy === 'create'}
            className="rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {busy === 'create' ? 'Creating…' : 'Create'}
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">Optional unlock date locks withdrawals until that time.</p>
      </section>

      {vaults.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
          <ShieldIcon className="mx-auto text-slate-400" width={32} height={32} />
          <p className="mt-3 text-sm font-medium text-slate-700">No vaults yet</p>
          <p className="mt-1 text-xs text-slate-500">Create one above to start saving.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {vaults.map((v) => {
            const locked = Boolean(v.unlockAt && Date.parse(v.unlockAt) > Date.now())
            return (
              <li key={v.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{v.name}</p>
                    <p className="mt-0.5 text-2xl font-bold tabular-nums">${v.balanceUSD.toFixed(2)}</p>
                    {v.unlockAt ? (
                      <p className="mt-1 text-xs text-slate-500">
                        {locked ? 'Locked until' : 'Unlocked since'} {new Date(v.unlockAt).toLocaleString()}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-500">Open vault</p>
                    )}
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                    Vault
                  </span>
                </div>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    placeholder="Amount"
                    value={amounts[v.id] ?? ''}
                    onChange={(e) => setAmounts((prev) => ({ ...prev, [v.id]: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 sm:w-36"
                  />
                  <button
                    type="button"
                    onClick={() => void move(v.id, 'deposit')}
                    disabled={busy !== null}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    Deposit
                  </button>
                  <button
                    type="button"
                    onClick={() => void move(v.id, 'withdraw')}
                    disabled={busy !== null || locked}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Withdraw
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
