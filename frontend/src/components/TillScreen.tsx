import { useCallback, useState, type FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { receive } from '../api'
import { notify } from '../notify'
import InvoiceBox from './InvoiceBox'
import { BackLink } from './flow'
import { BoltIcon, QrIcon, StoreIcon } from './icons'
import type { FiberInvoice, TillScreenProps } from '../types'

const QUICK_USD = [1, 5, 10, 25]
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'] as const

function dollars(raw: string) {
  const value = Number(raw)
  if (!Number.isFinite(value) || value <= 0) return 0
  return Math.round(value * 100) / 100
}

/** Merchant till: key in what the customer owes -> Fiber invoice QR -> watch until paid. */
export default function TillScreen({ fiberId, onPaid, onBack, setStatus }: TillScreenProps) {
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState<FiberInvoice | null>(null)
  const [paid, setPaid] = useState(false)
  // Sales rung up while this till is open (resets when it closes).
  const [sales, setSales] = useState<{ count: number; totalUSD: number }>({ count: 0, totalUSD: 0 })

  const usd = dollars(amount)

  function put(next: string) {
    if (/^\d{0,5}(\.\d{0,2})?$/.test(next)) setAmount(next.replace(/^0(?=\d)/, ''))
  }

  function press(key: (typeof KEYS)[number]) {
    if (key === 'del') return setAmount((a) => a.slice(0, -1))
    if (key === '.' && amount.includes('.')) return
    put((amount === '' && key === '.' ? '0' : amount) + key)
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!usd) return setStatus('Enter an amount')
    setBusy(true)
    setStatus('Opening till on Fiber...')
    try {
      const data = await receive(usd)
      if (data.success) {
        setInvoice(data.invoice)
        setPaid(false)
        setStatus('')
      } else setStatus(data.message)
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  const handlePaid = useCallback(() => {
    setPaid(true)
    if (invoice) {
      setSales((s) => ({ count: s.count + 1, totalUSD: s.totalUSD + invoice.amountUSD }))
      notify.success(`Paid $${invoice.amountUSD.toFixed(2)}`, 'Sale settled on Fiber')
    }
    onPaid()
  }, [invoice, onPaid])

  function newSale() {
    setInvoice(null)
    setPaid(false)
    setAmount('')
    setStatus('')
  }

  return (
    <div className="mx-auto max-w-5xl">
      <BackLink onClick={onBack} disabled={busy} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* Point of sale */}
        <div className="relative overflow-hidden rounded-3xl bg-slate-950 p-5 text-white shadow-2xl shadow-slate-900/25 sm:p-8 lg:col-span-3">
          <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-emerald-500/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -right-16 h-80 w-80 rounded-full bg-blue-600/35 blur-3xl" />

          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-blue-500 text-slate-950 dark:text-slate-50">
                  <StoreIcon width={22} height={22} />
                </span>
                <div className="min-w-0">
                  <p className="text-base font-bold">Merchant till</p>
                  <p className="truncate font-mono text-xs text-slate-400 dark:text-slate-500">{fiberId || '...'}</p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                Open
              </span>
            </div>

            {invoice ? (
              paid ? (
                /* Paid */
                <div className="flex flex-col items-center py-10 text-center">
                  <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-emerald-400 text-slate-950 dark:text-slate-50 shadow-2xl shadow-emerald-500/40">
                    <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400/40" />
                    <svg viewBox="0 0 24 24" width={44} height={44} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                  <p className="mt-6 text-sm font-semibold uppercase tracking-wider text-emerald-300">Payment received</p>
                  <p className="mt-1 animate-[pop_.4s_ease-out] text-6xl font-extrabold tabular-nums tracking-tight">
                    ${invoice.amountUSD.toFixed(2)}
                  </p>
                  <p className="mt-2 text-sm text-slate-400 dark:text-slate-500">Settled on Fiber · added to your balance</p>
                  <button
                    type="button"
                    onClick={newSale}
                    className="mt-8 w-full rounded-2xl bg-white dark:bg-slate-900 px-5 py-4 text-base font-bold text-slate-950 dark:text-slate-50 shadow-xl shadow-white/10 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    New sale
                  </button>
                </div>
              ) : (
                /* Customer scans */
                <div className="mt-6 flex flex-col items-center text-center">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Customer pays</p>
                  <p className="mt-1 text-5xl font-extrabold tabular-nums tracking-tight">${invoice.amountUSD.toFixed(2)}</p>
                  <div className="mt-5 rounded-3xl bg-white dark:bg-slate-900 p-4 shadow-2xl shadow-emerald-500/30 ring-4 ring-emerald-400/30">
                    <QRCodeSVG value={invoice.invoice} size={208} level="M" marginSize={0} />
                  </div>
                  <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-slate-300">
                    <BoltIcon width={16} height={16} className="text-emerald-300" />
                    Scan with any Fiber Network wallet · settles in seconds
                  </p>
                  <div className="mt-6 grid w-full grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={newSale}
                      className="rounded-2xl bg-white dark:bg-slate-900/10 px-4 py-3 text-sm font-semibold ring-1 ring-white/15 hover:bg-white/20"
                    >
                      Change amount
                    </button>
                    <button
                      type="button"
                      onClick={onBack}
                      className="rounded-2xl bg-white dark:bg-slate-900/5 px-4 py-3 text-sm font-semibold text-slate-300 ring-1 ring-white/10 hover:bg-white/10"
                    >
                      Close till
                    </button>
                  </div>
                </div>
              )
            ) : (
              /* Keypad */
              <form onSubmit={submit} className="mt-6">
                <label className="block rounded-2xl bg-white dark:bg-slate-900/[0.06] p-4 text-center ring-1 ring-white/10 focus-within:ring-2 focus-within:ring-emerald-400/60 sm:p-5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Charge customer</span>
                  <span className="mt-1 flex items-baseline justify-center gap-1">
                    <span className="text-3xl font-bold text-slate-500 dark:text-slate-400 sm:text-4xl">$</span>
                    <input
                      inputMode="decimal"
                      autoFocus
                      aria-label="Amount the customer owes"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => put(e.target.value.replace(/[^\d.]/g, ''))}
                      disabled={busy}
                      size={Math.max(4, amount.length)}
                      className="min-w-0 bg-transparent text-center text-5xl [field-sizing:content] font-extrabold tabular-nums tracking-tight text-white outline-none placeholder:text-slate-700 dark:text-slate-200 sm:text-6xl"
                    />
                  </span>
                </label>

                <div className="no-scrollbar mt-3 flex justify-center gap-2 overflow-x-auto">
                  {QUICK_USD.map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={busy}
                      onClick={() => setAmount(String(n))}
                      className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                        usd === n
                          ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-50 shadow-lg shadow-white/10'
                          : 'bg-white dark:bg-slate-900/10 text-slate-200 ring-1 ring-white/15 hover:bg-white/20'
                      }`}
                    >
                      ${n}
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  {KEYS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      disabled={busy}
                      onClick={() => press(k)}
                      aria-label={k === 'del' ? 'Delete' : k}
                      className="flex h-14 items-center justify-center rounded-2xl bg-white dark:bg-slate-900/[0.06] text-2xl font-bold ring-1 ring-white/10 transition-all hover:bg-white dark:bg-slate-900/15 active:scale-95 disabled:opacity-50"
                    >
                      {k === 'del' ? (
                        <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7zM12 9.5l5 5M17 9.5l-5 5" />
                        </svg>
                      ) : (
                        k
                      )}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={busy || !usd}
                  className="group relative mt-5 flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-blue-500 px-5 py-4 text-base font-bold text-slate-950 dark:text-slate-50 shadow-xl shadow-emerald-500/25 transition-all hover:shadow-emerald-500/40 disabled:cursor-not-allowed disabled:from-slate-700 disabled:via-slate-700 disabled:to-slate-700 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:shadow-none"
                >
                  <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-enabled:group-hover:translate-x-full" />
                  {busy ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-white" />
                      Opening till...
                    </>
                  ) : (
                    <>
                      <QrIcon width={20} height={20} />
                      {usd ? `Charge $${usd.toFixed(2)}` : 'Enter an amount'}
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Side: session + invoice */}
        <div className="space-y-5 lg:col-span-2">
          <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <h2 className="text-sm font-bold">This session</h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 p-3 ring-1 ring-slate-100 dark:ring-slate-800">
                <p className="text-xs text-slate-500 dark:text-slate-400">Sales</p>
                <p key={sales.count} className="mt-0.5 animate-[pop_.3s_ease-out] text-2xl font-extrabold tabular-nums">{sales.count}</p>
              </div>
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 p-3 ring-1 ring-emerald-100">
                <p className="text-xs text-emerald-700">Taken</p>
                <p key={sales.totalUSD} className="mt-0.5 animate-[pop_.3s_ease-out] text-2xl font-extrabold tabular-nums text-emerald-700">
                  ${sales.totalUSD.toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          {invoice ? (
            <InvoiceBox key={invoice.paymentHash} invoice={invoice} onPaid={handlePaid} />
          ) : (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6">
              <h2 className="text-sm font-bold">How the till works</h2>
              <ol className="mt-3 space-y-3 text-sm">
                {[
                  ['Key in the amount', 'What the customer owes, in dollars.'],
                  ['Customer scans the QR', 'Any Fiber Network wallet can pay it.'],
                  ['Paid in seconds', 'The sale lands in your Zitere balance, no fee.'],
                ].map(([title, detail], i) => (
                  <li key={title} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300">
                      {i + 1}
                    </span>
                    <div>
                      <p className="font-semibold">{title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
