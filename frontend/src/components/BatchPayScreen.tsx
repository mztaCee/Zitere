import { useMemo, useState } from 'react'
import { batchSend } from '../api'
import { notify } from '../notify'
import type { BatchPayScreenProps } from '../types'

/** `sent` rows are paid: they stay visible but are locked and never submitted again. */
type Row = { id: string; to: string; amount: string; sent?: boolean; error?: string }

function newRow(): Row {
  return { id: crypto.randomUUID(), to: '', amount: '' }
}

const cents = (amount: string) => Math.round(Number(amount) * 100) / 100

const payable = (r: Row) => !r.sent && Boolean(r.to.trim()) && Number.isFinite(cents(r.amount)) && cents(r.amount) > 0

/** Parse pasted lines: "ztr_xxx 12.50", "12.50 ztr_xxx", "ztr_xxx,12.50"; the ztr_ prefix is optional. */
function parsePaste(text: string): Row[] {
  const out: Row[] = []
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim()
    if (!t) continue
    const parts = t.split(/[\s,;]+/).filter(Boolean)
    let to = ''
    let amount = ''
    for (const p of parts) {
      const n = p.replace(/^\$/, '')
      if (/^\d+(\.\d+)?$/.test(n)) amount = n
      else if (!/^ztr_/i.test(to)) to = p
    }
    if (to || amount) out.push({ id: crypto.randomUUID(), to, amount })
  }
  return out
}

export default function BatchPayScreen({
  balanceUSD,
  ngnPerUsd,
  rateIsDemo,
  onDone,
  onBack,
  setStatus,
}: BatchPayScreenProps) {
  const [rows, setRows] = useState<Row[]>([newRow(), newRow(), newRow()])
  const [busy, setBusy] = useState(false)
  const [pasting, setPasting] = useState(false)

  const preview = useMemo(() => {
    let total = 0
    let valid = 0
    for (const r of rows) {
      if (!payable(r)) continue
      total += cents(r.amount)
      valid += 1
    }
    return { total: Math.round(total * 100) / 100, valid }
  }, [rows])

  function setRow(id: string, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, error: undefined, ...patch } : r)))
  }

  async function run() {
    const pending = rows.filter(payable)
    const payments = pending.map((r) => ({ to: r.to.trim(), amountUSD: cents(r.amount) }))

    if (!payments.length) {
      setStatus('Add at least one ztr_ ID and amount')
      return
    }
    if (payments.length > 20) {
      setStatus('At most 20 payments per batch')
      return
    }
    if (preview.total > balanceUSD) {
      setStatus(`Need $${preview.total.toFixed(2)} but balance is $${balanceUSD.toFixed(2)}`)
      return
    }

    setBusy(true)
    setStatus('')
    try {
      const res = await batchSend(payments)
      if (!res.success) {
        setStatus(res.message)
        return
      }
      // Result indexes refer to the submitted payments, not to the rows on screen.
      const byRow = new Map(res.results.map((x) => [pending[x.index]?.id, x]))
      setRows((prev) =>
        prev.map((r) => {
          const x = byRow.get(r.id)
          if (!x) return r
          return x.success ? { ...r, sent: true, error: undefined } : { ...r, error: x.message }
        }),
      )
      onDone(res.balanceUSD)
      if (res.failedCount === 0) {
        notify.success('Batch sent', `${res.sentCount} payment${res.sentCount === 1 ? '' : 's'} · $${res.totalSentUSD.toFixed(2)}`)
      } else if (res.sentCount === 0) {
        notify.error('No payments sent', 'See the reason next to each row')
      } else {
        notify.info(
          'Batch partly sent',
          `${res.sentCount} sent · ${res.failedCount} failed · $${res.totalSentUSD.toFixed(2)}`,
        )
      }
    } catch {
      setStatus('Connection lost. Check your activity before sending again')
      onDone(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Batch pay</h2>
          <p className="text-sm text-slate-500">
            Pay up to 20 <span className="font-medium text-slate-700">ztr_</span> IDs at once · available $
            {balanceUSD.toFixed(2)}
          </p>
        </div>
        <button type="button" onClick={onBack} className="text-sm font-semibold text-blue-600 hover:text-blue-700">
          Back
        </button>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Recipients</h3>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setRows((r) => [...r, newRow()])}
              disabled={rows.length >= 20 || busy}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Add row
            </button>
            <button
              type="button"
              onClick={() => setPasting((v) => !v)}
              disabled={busy}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Paste list
            </button>
          </div>
        </div>

        <p className="mb-3 text-xs text-slate-500">
          Paste lines like <code className="rounded bg-slate-100 px-1">ztr_abc 10.00</code>. Fiber invoices are not
          supported in batch — use Send for those.
        </p>

        {pasting ? (
          <textarea
            autoFocus
            rows={3}
            aria-label="Paste a list of payments"
            placeholder="Paste your list here. It replaces the rows below."
            className="mb-3 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm outline-none focus:border-blue-500"
            onPaste={(e) => {
              e.preventDefault()
              const parsed = parsePaste(e.clipboardData.getData('text'))
              if (!parsed.length) {
                setStatus('No payments found in that text')
                return
              }
              if (parsed.length > 20) setStatus(`Only the first 20 of ${parsed.length} payments were added`)
              setRows(parsed.slice(0, 20))
              setPasting(false)
            }}
          />
        ) : null}

        <ul className="space-y-2">
          {rows.map((r, i) => {
            return (
              <li key={r.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <span className="w-6 text-xs tabular-nums text-slate-400">{i + 1}</span>
                <input
                  type="text"
                  placeholder="ztr_…"
                  value={r.to}
                  disabled={busy || r.sent}
                  onChange={(e) => setRow(r.id, { to: e.target.value })}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm outline-none focus:border-blue-500 disabled:opacity-60"
                />
                <input
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  placeholder="USD"
                  value={r.amount}
                  disabled={busy || r.sent}
                  onChange={(e) => setRow(r.id, { amount: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 sm:w-28 disabled:opacity-60"
                />
                <button
                  type="button"
                  disabled={busy || rows.length <= 1}
                  onClick={() => {
                    setRows((prev) => prev.filter((x) => x.id !== r.id))
                  }}
                  className="text-xs font-semibold text-slate-400 hover:text-red-600 disabled:opacity-30"
                >
                  Remove
                </button>
                {r.sent || r.error ? (
                  <span className={`text-xs font-semibold ${r.sent ? 'text-emerald-600' : 'text-red-600'}`}>
                    {r.sent ? 'Sent' : r.error}
                  </span>
                ) : null}
              </li>
            )
          })}
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Preview</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">${preview.total.toFixed(2)}</p>
            <p className="text-sm text-slate-500">
              {preview.valid} payment{preview.valid === 1 ? '' : 's'} · fee $0.00
              {` · ≈ ₦${Math.round(preview.total * ngnPerUsd).toLocaleString('en-NG')}${rateIsDemo ? ' (fallback rate)' : ''}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void run()}
            disabled={busy || preview.valid === 0}
            className="rounded-xl bg-slate-950 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {busy ? 'Sending…' : `Send ${preview.valid || ''} payment${preview.valid === 1 ? '' : 's'}`}
          </button>
        </div>
      </section>
    </div>
  )
}
