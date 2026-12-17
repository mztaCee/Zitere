import { useMemo, useState, type FormEvent } from 'react'
import { cashOut, sleep } from '../api'
import { notify } from '../notify'
import Receipt from './Receipt'
import { BackLink, Steps } from './flow'
import { BankIcon, BoltIcon, SwapIcon } from './icons'
import type { CashOutScreenProps } from '../types'

const QUICK_USD = [10, 25, 50]

const STEPS = [
  { title: 'Take dollars from Fiber', detail: 'Debited from your Zitere balance', icon: <BoltIcon width={18} height={18} /> },
  { title: 'Convert at the live rate', detail: 'Dollars become naira, no fee', icon: <SwapIcon width={18} height={18} /> },
  { title: 'Naira lands in OPay', detail: 'Paid out to your bank account', icon: <BankIcon width={18} height={18} /> },
]

const ngnText = (n: number) => '₦' + Math.round(n).toLocaleString('en-NG')

function dollars(raw: string) {
  const value = Number(raw)
  if (!Number.isFinite(value) || value <= 0) return 0
  return Math.round(value * 100) / 100
}

export default function CashOutScreen({ balanceUSD, ngnPerUsd, rateIsDemo, onDone, onBack, setStatus }: CashOutScreenProps) {
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState(-1)
  const [receipt, setReceipt] = useState<{ balanceUSD: number; removedUSD: number; amountNGN: number } | null>(null)

  const usd = dollars(amount)
  const ngn = useMemo(() => (usd && ngnPerUsd ? Math.round(usd * ngnPerUsd) : 0), [usd, ngnPerUsd])
  const tooMuch = usd > balanceUSD
  const valid = usd > 0 && !tooMuch
  const left = Math.max(0, balanceUSD - usd)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!usd) return setStatus('Enter an amount')
    if (tooMuch) return setStatus('Not enough balance')

    setBusy(true)
    setStatus('Processing cash out...')
    try {
      // Walk the steps so the (simulated) bank payout reads like a real one.
      setStep(0)
      await sleep(900)
      setStep(1)
      const data = await cashOut(usd)
      await sleep(600)
      if (data.success) {
        setStep(2)
        await sleep(500)
        notify.sent(data.removedUSD, `your bank (${ngnText(data.amountNGN)})`)
        setReceipt({ balanceUSD: data.balanceUSD, removedUSD: data.removedUSD, amountNGN: data.amountNGN })
      } else {
        setStatus(data.message || 'Cash out failed. Try again.')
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
          title="Cashed out to bank"
          amountUSD={receipt.removedUSD}
          direction="out"
          amountNGN={receipt.amountNGN}
          rateLine={`${ngnText(ngnPerUsd)} = $1${rateIsDemo ? ' (fallback)' : ' (live)'}`}
          feeLine="$0.00"
          rows={[{ label: 'Destination', value: 'OPay (simulated)' }]}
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
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-blue-600/35 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-emerald-500/25 blur-3xl" />

          <div className="relative">
            {/* You send */}
            <div className={`rounded-2xl bg-white dark:bg-slate-900/[0.06] p-4 ring-1 sm:p-5 ${tooMuch ? 'ring-rose-400/60' : 'ring-white/10'}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">You send</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-slate-900/10 px-2.5 py-1 text-xs font-semibold text-white ring-1 ring-white/15">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-blue-500 text-[10px] font-black">$</span>
                  USD
                </span>
              </div>
              <label className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-slate-500 dark:text-slate-400 sm:text-4xl">$</span>
                <input
                  inputMode="decimal"
                  autoFocus
                  aria-label="Amount in dollars"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^\d.]/g, '')
                    if (/^\d{0,6}(\.\d{0,2})?$/.test(v)) setAmount(v)
                  }}
                  disabled={busy}
                  className="w-full min-w-0 bg-transparent text-4xl font-extrabold tabular-nums tracking-tight text-white outline-none placeholder:text-slate-700 dark:text-slate-200 sm:text-5xl"
                />
              </label>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <div className="no-scrollbar flex gap-2 overflow-x-auto">
                  {QUICK_USD.filter((n) => n <= balanceUSD).map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={busy}
                      onClick={() => setAmount(String(n))}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        usd === n
                          ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-50 shadow-lg shadow-white/10'
                          : 'bg-white dark:bg-slate-900/10 text-slate-200 ring-1 ring-white/15 hover:bg-white/20'
                      }`}
                    >
                      ${n}
                    </button>
                  ))}
                  {balanceUSD > 0 ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setAmount(balanceUSD.toFixed(2))}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                        usd === Math.round(balanceUSD * 100) / 100
                          ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-50 shadow-lg shadow-white/10'
                          : 'bg-blue-500/20 text-blue-200 ring-1 ring-blue-400/30 hover:bg-blue-500/30'
                      }`}
                    >
                      Max
                    </button>
                  ) : null}
                </div>
                <span className={`shrink-0 text-xs tabular-nums ${tooMuch ? 'font-semibold text-rose-300' : 'text-slate-400 dark:text-slate-500'}`}>
                  {tooMuch ? 'Over balance' : `Available $${balanceUSD.toFixed(2)}`}
                </span>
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
            <div className="rounded-2xl bg-gradient-to-br from-blue-500/20 to-emerald-500/10 p-4 ring-1 ring-blue-400/25 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-200/80">You get</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-[9px] font-black text-slate-950 dark:text-slate-50">O</span>
                  OPay
                </span>
              </div>
              <p key={ngn} className="mt-2 animate-[pop_.25s_ease-out] truncate text-4xl font-extrabold tabular-nums tracking-tight text-blue-200 sm:text-5xl">
                {ngnText(ngn)}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Fee ₦0 · paid out to your bank account</p>
            </div>

            <button
              type="submit"
              disabled={busy || !valid}
              className="group relative mt-5 flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-blue-500 via-blue-500 to-emerald-400 px-5 py-4 text-base font-bold text-white shadow-xl shadow-blue-500/25 transition-all hover:shadow-blue-500/40 disabled:cursor-not-allowed disabled:from-slate-700 disabled:via-slate-700 disabled:to-slate-700 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:shadow-none"
            >
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-enabled:group-hover:translate-x-full" />
              {busy ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-white" />
                  {STEPS[Math.max(0, step)].title}...
                </>
              ) : (
                <>
                  <BankIcon width={20} height={20} />
                  {tooMuch ? 'Not enough balance' : valid ? `Cash out ${ngnText(ngn)}` : 'Enter an amount'}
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
                <dt className="text-slate-500 dark:text-slate-400">You send</dt>
                <dd className="font-semibold tabular-nums">${usd.toFixed(2)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Rate</dt>
                <dd className="font-semibold tabular-nums">{ngnText(ngnPerUsd)} / $1</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Fee</dt>
                <dd className="font-semibold text-emerald-600">$0.00</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Balance after</dt>
                <dd className={`font-semibold tabular-nums ${tooMuch ? 'text-rose-600' : ''}`}>
                  {tooMuch ? '-' : `$${left.toFixed(2)}`}
                </dd>
              </div>
              <div className="flex justify-between border-t border-dashed border-slate-200 dark:border-slate-700 pt-2.5">
                <dt className="font-semibold">You get</dt>
                <dd className="text-lg font-extrabold tabular-nums">{ngnText(ngn)}</dd>
              </div>
            </dl>
            <p className="mt-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-100">
              The bank / OPay payout is simulated in this demo: no real naira moves. The rate is{' '}
              {rateIsDemo ? 'a fixed fallback' : 'live'}.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
