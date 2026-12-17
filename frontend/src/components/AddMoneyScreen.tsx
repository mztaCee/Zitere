import { useMemo, useState, type FormEvent } from 'react'
import { addMoney, sleep } from '../api'
import { notify } from '../notify'
import Receipt from './Receipt'
import { BackLink, Steps } from './flow'
import { BankIcon, BoltIcon, PlusIcon, SwapIcon } from './icons'
import type { AddMoneyScreenProps } from '../types'

const QUICK_NGN = [5_000, 10_000, 50_000, 100_000]
const MIN_NGN = 100

const STEPS = [
  { title: 'Pay from OPay', detail: 'Approve the naira payment', icon: <BankIcon width={18} height={18} /> },
  { title: 'Convert at the live rate', detail: 'Naira becomes dollars, no fee', icon: <SwapIcon width={18} height={18} /> },
  { title: 'Dollars land on Fiber', detail: 'Ready to send or spend', icon: <BoltIcon width={18} height={18} /> },
]

const ngnText = (n: number) => '₦' + Math.round(n).toLocaleString('en-NG')

export default function AddMoneyScreen({ ngnPerUsd, rateIsDemo, onDone, onBack, setStatus }: AddMoneyScreenProps) {
  const [digits, setDigits] = useState('')
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState(-1)
  const [receipt, setReceipt] = useState<{ balanceUSD: number; addedUSD: number; amountNGN: number } | null>(null)

  const ngn = Number(digits || 0)
  const usd = useMemo(() => (ngn > 0 && ngnPerUsd ? Math.round((ngn / ngnPerUsd) * 100) / 100 : 0), [ngn, ngnPerUsd])
  const valid = ngn >= MIN_NGN

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!valid) return setStatus(`Enter at least NGN ${MIN_NGN}`)

    setBusy(true)
    setStatus('Connecting to OPay...')
    try {
      // Walk the steps so the (simulated) OPay hop reads like a real one.
      setStep(0)
      await sleep(1100)
      setStep(1)
      const data = await addMoney(ngn)
      await sleep(600)
      if (data.success) {
        setStep(2)
        await sleep(500)
        notify.success(`$${data.addedUSD.toFixed(2)} added`, `${ngnText(data.amountNGN)} from OPay`)
        setReceipt({ balanceUSD: data.balanceUSD, addedUSD: data.addedUSD, amountNGN: data.amountNGN })
      } else {
        setStatus(data.message || 'Payment failed. Try again.')
      }
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
      setStep(-1)
    }
  }

  if (receipt) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-xl shadow-slate-200/50 sm:p-8">
      <Receipt
        title="Added from OPay"
        amountUSD={receipt.addedUSD}
        direction="in"
        amountNGN={receipt.amountNGN}
        rateLine={`${ngnText(ngnPerUsd)} = $1${rateIsDemo ? ' (fallback)' : ' (live)'}`}
        feeLine="$0.00"
        rows={[{ label: 'Source', value: 'OPay (simulated)' }]}
        onDone={() => onDone(receipt.balanceUSD)}
      />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl">
      <BackLink onClick={onBack} disabled={busy} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* Converter */}
        <form
          onSubmit={submit}
          className="relative overflow-hidden rounded-3xl bg-slate-950 p-5 text-white shadow-2xl shadow-slate-900/25 sm:p-8 lg:col-span-3"
        >
          <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-emerald-500/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -right-16 h-80 w-80 rounded-full bg-blue-600/35 blur-3xl" />

          <div className="relative">
            {/* You pay */}
            <div className="rounded-2xl bg-white dark:bg-slate-900/[0.06] p-4 ring-1 ring-white/10 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">You pay</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-[9px] font-black text-slate-950 dark:text-slate-50">O</span>
                  OPay
                </span>
              </div>
              <label className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-slate-500 dark:text-slate-400 sm:text-4xl">₦</span>
                <input
                  inputMode="numeric"
                  autoFocus
                  aria-label="Amount in naira"
                  placeholder="0"
                  value={digits ? Number(digits).toLocaleString('en-NG') : ''}
                  onChange={(e) => setDigits(e.target.value.replace(/\D/g, '').slice(0, 9))}
                  disabled={busy}
                  className="w-full min-w-0 bg-transparent text-4xl font-extrabold tabular-nums tracking-tight text-white outline-none placeholder:text-slate-700 dark:text-slate-200 sm:text-5xl"
                />
              </label>
              <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
                {QUICK_NGN.map((n) => {
                  const on = ngn === n
                  return (
                    <button
                      key={n}
                      type="button"
                      disabled={busy}
                      onClick={() => setDigits(String(n))}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        on
                          ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-50 shadow-lg shadow-white/10'
                          : 'bg-white dark:bg-slate-900/10 text-slate-200 ring-1 ring-white/15 hover:bg-white/20'
                      }`}
                    >
                      {ngnText(n)}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Rate divider */}
            <div className="relative my-3 flex items-center justify-center">
              <span className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
              <span className="relative flex items-center gap-2 rounded-full bg-slate-900 py-1 pl-1 pr-3 text-xs text-slate-300 ring-1 ring-white/15">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-emerald-500 text-white">
                  <SwapIcon width={15} height={15} className={busy ? 'animate-spin' : ''} />
                </span>
                $1 = {ngnText(ngnPerUsd)}
                <span className={`h-1.5 w-1.5 rounded-full ${rateIsDemo ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                <span className="text-slate-500 dark:text-slate-400">{rateIsDemo ? 'fallback' : 'live'}</span>
              </span>
            </div>

            {/* You get */}
            <div className="rounded-2xl bg-gradient-to-br from-emerald-500/20 to-blue-500/10 p-4 ring-1 ring-emerald-400/25 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-200/80">You get</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-slate-900/10 px-2.5 py-1 text-xs font-semibold text-white ring-1 ring-white/15">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-blue-500 text-[10px] font-black">$</span>
                  USD
                </span>
              </div>
              <p
                key={usd}
                className="mt-2 animate-[pop_.25s_ease-out] text-4xl font-extrabold tabular-nums tracking-tight text-emerald-300 sm:text-5xl"
              >
                ${usd.toFixed(2)}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Fee $0.00 · lands in your Fiber wallet</p>
            </div>

            <button
              type="submit"
              disabled={busy || !valid}
              className="group relative mt-5 flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-blue-500 px-5 py-4 text-base font-bold text-slate-950 dark:text-slate-50 shadow-xl shadow-emerald-500/25 transition-all hover:shadow-emerald-500/40 disabled:cursor-not-allowed disabled:from-slate-700 disabled:via-slate-700 disabled:to-slate-700 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:shadow-none"
            >
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-enabled:group-hover:translate-x-full" />
              {busy ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-white" />
                  {STEPS[Math.max(0, step)].title}...
                </>
              ) : (
                <>
                  <PlusIcon width={20} height={20} />
                  {valid ? `Add $${usd.toFixed(2)} with OPay` : `Enter at least ${ngnText(MIN_NGN)}`}
                </>
              )}
            </button>
          </div>
        </form>

        {/* Side: steps + breakdown */}
        <div className="space-y-5 lg:col-span-2">
          <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <h2 className="text-sm font-bold">How it works</h2>
            <Steps steps={STEPS} active={step} />
          </div>

          <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <h2 className="text-sm font-bold">Breakdown</h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">You pay</dt>
                <dd className="font-semibold tabular-nums">{ngnText(ngn)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Rate</dt>
                <dd className="font-semibold tabular-nums">{ngnText(ngnPerUsd)} / $1</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Fee</dt>
                <dd className="font-semibold text-emerald-600">$0.00</dd>
              </div>
              <div className="flex justify-between border-t border-dashed border-slate-200 dark:border-slate-700 pt-2.5">
                <dt className="font-semibold">You get</dt>
                <dd className="text-lg font-extrabold tabular-nums">${usd.toFixed(2)}</dd>
              </div>
            </dl>
            <p className="mt-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-100">
              OPay is simulated in this demo: no real naira moves. The rate is {rateIsDemo ? 'a fixed fallback' : 'live'}.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
