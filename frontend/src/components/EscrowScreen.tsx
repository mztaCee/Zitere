import { useState } from 'react'
import { createEscrow, refundEscrow, releaseEscrow } from '../api'
import { notify } from '../notify'
import type { Escrow, EscrowScreenProps } from '../types'

export default function EscrowScreen({
  balanceUSD,
  escrows,
  ngnPerUsd,
  rateIsDemo,
  onChanged,
  onBack,
  setStatus,
}: EscrowScreenProps) {
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const amountUSD = Math.round(Number(amount) * 100) / 100
  const valid = to.trim().length > 0 && Number.isFinite(amountUSD) && amountUSD > 0 && amountUSD <= balanceUSD

  async function create() {
    if (!valid) {
      setStatus(amountUSD > balanceUSD ? 'Not enough balance' : 'Enter a ztr_ ID and an amount')
      return
    }
    setBusy(true)
    setStatus('')
    try {
      const res = await createEscrow(to.trim(), amountUSD, note.trim() || undefined)
      if (!res.success) {
        setStatus(res.message)
        return
      }
      onChanged(res.balanceUSD, res.escrows)
      setTo('')
      setAmount('')
      setNote('')
      notify.success('Escrow funded', `$${amountUSD.toFixed(2)} locked for ${res.escrow.counterparty}`)
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  async function act(id: string, action: 'release' | 'refund') {
    const question = action === 'release' ? 'Release this money to the seller?' : 'Refund this money to yourself?'
    if (!window.confirm(`${question} This cannot be undone.`)) return
    setBusy(true)
    setStatus('')
    try {
      const res = action === 'release' ? await releaseEscrow(id) : await refundEscrow(id)
      if (!res.success) {
        setStatus(res.message)
        return
      }
      onChanged(res.balanceUSD, res.escrows)
      notify.success(action === 'release' ? 'Released' : 'Refunded', `$${res.escrow.amountUSD.toFixed(2)}`)
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Escrow</h2>
          <p className="text-sm text-slate-500">
            Lock dollars until you release them · available ${balanceUSD.toFixed(2)}
          </p>
        </div>
        <button type="button" onClick={onBack} className="text-sm font-semibold text-blue-600 hover:text-blue-700">
          Back
        </button>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-semibold">Fund an escrow</h3>
        <p className="mt-1 text-xs text-slate-500">
          The seller cannot take the money. You release it when the work is done, or refund it to yourself.
        </p>
        <div className="mt-4 space-y-3">
          <input
            type="text"
            placeholder="Seller ztr_ ID"
            value={to}
            disabled={busy}
            onChange={(e) => setTo(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm outline-none focus:border-blue-500 disabled:opacity-60"
          />
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            placeholder="USD"
            value={amount}
            disabled={busy}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 disabled:opacity-60"
          />
          <input
            type="text"
            maxLength={80}
            placeholder="What is this for? (optional)"
            value={note}
            disabled={busy}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 disabled:opacity-60"
          />
          <p className="text-xs text-slate-500">
            {valid
              ? `Locks $${amountUSD.toFixed(2)} · ≈ ₦${Math.round(amountUSD * ngnPerUsd).toLocaleString('en-NG')}${rateIsDemo ? ' (fallback rate)' : ''}`
              : 'Funds leave your spendable balance until you release or refund.'}
          </p>
          <button
            type="button"
            onClick={() => void create()}
            disabled={busy || !valid}
            className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {busy ? 'Working…' : 'Lock funds'}
          </button>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Your escrows</h3>
        {escrows.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-sm text-slate-500">
            None yet. Fund one above, or wait for someone to lock dollars for you.
          </p>
        ) : (
          <ul className="space-y-3">
            {escrows.map((e) => (
              <EscrowCard key={e.id} escrow={e} busy={busy} onAct={act} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function EscrowCard({
  escrow,
  busy,
  onAct,
}: {
  escrow: Escrow
  busy: boolean
  onAct: (id: string, action: 'release' | 'refund') => void
}) {
  const open = escrow.status === 'funded'
  const tone =
    escrow.status === 'funded'
      ? 'text-amber-700 bg-amber-50'
      : escrow.status === 'released'
        ? 'text-emerald-700 bg-emerald-50'
        : 'text-slate-600 bg-slate-100'
  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-bold tabular-nums">${escrow.amountUSD.toFixed(2)}</p>
          <p className="text-sm text-slate-600">
            {escrow.role === 'payer' ? 'You pay' : 'Pays you'}{' '}
            <span className="font-mono text-xs">{escrow.counterparty}</span>
          </p>
          {escrow.note ? <p className="mt-1 text-sm text-slate-500">{escrow.note}</p> : null}
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tone}`}>{escrow.status}</span>
      </div>
      {open && escrow.role === 'payer' ? (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onAct(escrow.id, 'release')}
            className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            Release
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onAct(escrow.id, 'refund')}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"
          >
            Refund
          </button>
        </div>
      ) : null}
      {open && escrow.role === 'payee' ? (
        <p className="mt-3 text-xs text-slate-500">Waiting on the payer. They can release this to you or refund it to themselves.</p>
      ) : null}
    </li>
  )
}
