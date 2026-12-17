import { useEffect, useState } from 'react'
import { invoiceStatus } from '../api'
import { notify } from '../notify'
import type { InvoiceBoxProps } from '../types'

const STATUS = {
  open: { label: 'Waiting for payment', className: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 ring-amber-200', dot: 'bg-amber-500 animate-pulse' },
  paid: { label: 'Paid', className: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  expired: { label: 'Expired', className: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 ring-rose-200', dot: 'bg-rose-500' },
} as const

/** Shows a Fiber invoice to copy, and watches it until it is paid or expires. */
export default function InvoiceBox({ invoice, onPaid }: InvoiceBoxProps) {
  const [status, setStatus] = useState<'open' | 'paid' | 'expired'>('open')

  useEffect(() => {
    if (status !== 'open') return
    const id = setInterval(async () => {
      const r = await invoiceStatus(invoice.paymentHash).catch(() => null)
      if (r?.success && r.status !== 'open') {
        setStatus(r.status)
        if (r.status === 'paid') onPaid?.()
      }
    }, 3000)
    return () => clearInterval(id)
  }, [invoice.paymentHash, status, onPaid])

  async function copy() {
    await navigator.clipboard.writeText(invoice.invoice)
    notify.copied('Fiber invoice')
  }

  const s = STATUS[status]

  return (
    <div className="mt-4 rounded-2xl bg-slate-950 p-4 text-white">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold tabular-nums">
          ${invoice.amountUSD.toFixed(2)} <span className="font-normal text-slate-400 dark:text-slate-500">to {invoice.fiberId}</span>
        </span>
        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${s.className}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
          {s.label}
        </span>
      </div>
      <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">Fiber invoice: pay it from any Fiber Network wallet</p>
      <button
        type="button"
        onClick={() => void copy()}
        className="mt-1.5 block w-full rounded-xl bg-white dark:bg-slate-900/5 p-3 text-left font-mono text-[11px] leading-relaxed text-slate-300 ring-1 ring-white/10 hover:bg-white/10"
        title="Copy invoice"
      >
        <span className="line-clamp-3 break-all">{invoice.invoice}</span>
      </button>
      <div className="mt-2 flex items-center justify-between text-xs">
        <span className="text-slate-500 dark:text-slate-400">Expires {new Date(invoice.expiresAt).toLocaleTimeString()}</span>
        <button type="button" onClick={() => void copy()} className="font-semibold text-emerald-300 hover:text-emerald-200">
          Copy invoice
        </button>
      </div>
    </div>
  )
}
