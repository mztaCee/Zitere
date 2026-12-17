import { useMemo, useState, type FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { payLink, receive } from '../api'
import { notify } from '../notify'
import InvoiceBox from './InvoiceBox'
import { BackLink } from './flow'
import { BoltIcon, CopyIcon, LinkIcon, SendIcon } from './icons'
import type { FiberInvoice, ReceiveScreenProps } from '../types'

const QUICK_USD = [5, 10, 25, 50]
const NOTE_MAX = 80

function dollars(raw: string) {
  const value = Number(raw)
  if (!Number.isFinite(value) || value <= 0) return null
  return Math.round(value * 100) / 100
}

function FlipButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className="inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-slate-900/10 px-2.5 py-1 text-[11px] font-semibold text-white ring-1 ring-white/20 hover:bg-white/20"
    >
      <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5" />
      </svg>
      {label}
    </button>
  )
}

/** Request an exact amount. The link opens the public pay page with the amount and note filled in. */
export default function ReceiveScreen({ fiberId, incoming = null, ngnPerUsd, rateIsDemo, onPaid, onBack, setStatus }: ReceiveScreenProps) {
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState<FiberInvoice | null>(null)
  const [flipped, setFlipped] = useState(false)
  // Payments that were already there when the screen opened don't count as new.
  const [seenId, setSeenId] = useState(incoming?.id ?? null)
  const [arrived, setArrived] = useState<typeof incoming>(null)
  if (incoming && incoming.id !== seenId) {
    // Adjusting state while rendering (React's pattern for reacting to a changed prop).
    setSeenId(incoming.id)
    setArrived(incoming)
    setFlipped(true)
  }

  const usd = dollars(amount)
  const ngn = useMemo(() => (usd && ngnPerUsd ? Math.round(usd * ngnPerUsd) : null), [usd, ngnPerUsd])
  const requestUrl = usd ? payLink(fiberId, { amountUSD: usd, note }) : payLink(fiberId)
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  async function copyRequest() {
    await navigator.clipboard.writeText(requestUrl)
    notify.copied(usd ? 'Request link' : 'Pay link', requestUrl)
  }

  async function share() {
    try {
      await navigator.share({
        title: 'Pay me on Zitere',
        text: usd ? `Pay me $${usd.toFixed(2)}${note ? ` for ${note}` : ''} on Fiber` : 'Pay me on Fiber',
        url: requestUrl,
      })
    } catch {
      /* user closed the share sheet */
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!usd) return setStatus('Enter an amount')
    setBusy(true)
    setStatus('Creating Fiber invoice...')
    try {
      const data = await receive(usd)
      if (data.success) {
        setInvoice(data.invoice)
        notify.success('Fiber invoice ready', 'Waiting for payment')
      } else setStatus(data.message)
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <BackLink onClick={onBack} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Builder */}
        <form onSubmit={submit} className="order-2 rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-7 lg:order-1">
          <h2 className="text-lg font-bold">Build your request</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Anyone who opens the link pays you on Fiber. No Zitere account needed.</p>

          <label className="mt-5 block rounded-2xl bg-slate-50 dark:bg-slate-950 p-4 ring-1 ring-slate-200 dark:ring-slate-700 focus-within:bg-white dark:bg-slate-900 focus-within:ring-2 focus-within:ring-blue-500">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Amount</span>
            <span className="mt-1 flex items-baseline gap-1">
              <span className="text-3xl font-bold text-slate-300">$</span>
              <input
                inputMode="decimal"
                autoFocus
                placeholder="0.00"
                value={amount}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^\d.]/g, '')
                  if (/^\d{0,6}(\.\d{0,2})?$/.test(v)) setAmount(v)
                }}
                className="w-full min-w-0 bg-transparent text-4xl font-extrabold tabular-nums tracking-tight outline-none placeholder:text-slate-300"
              />
            </span>
            <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
              {ngn !== null ? `≈ ₦${ngn.toLocaleString('en-NG')} at the ${rateIsDemo ? 'fallback' : 'live'} rate` : 'Leave empty to let them choose'}
            </span>
          </label>

          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
            {QUICK_USD.map((n) => {
              const on = usd === n
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => setAmount(n.toFixed(2))}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-all ${
                    on ? 'bg-slate-950 text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:bg-slate-700'
                  }`}
                >
                  ${n}
                </button>
              )
            })}
          </div>

          <label className="mt-4 block">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">What's it for?</span>
            <input
              type="text"
              placeholder="e.g. Jollof rice x2"
              maxLength={NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-3 text-sm outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void copyRequest()}
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/25 hover:from-blue-700 hover:to-indigo-700"
            >
              <CopyIcon width={18} height={18} />
              Copy {usd ? 'request' : 'pay'} link
            </button>
            {canShare ? (
              <button
                type="button"
                onClick={() => void share()}
                className="flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3.5 text-sm font-bold text-white hover:bg-slate-800"
              >
                <SendIcon width={18} height={18} />
                Share
              </button>
            ) : (
              <button
                type="submit"
                disabled={busy || !usd}
                className="flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-40"
              >
                <BoltIcon width={18} height={18} />
                {busy ? 'Creating...' : 'Fiber invoice'}
              </button>
            )}
          </div>
          {canShare ? (
            <button
              type="submit"
              disabled={busy || !usd}
              className="mt-3 w-full text-center text-sm font-semibold text-blue-600 hover:text-blue-700 disabled:text-slate-300"
            >
              {busy ? 'Creating invoice...' : 'Or create a raw Fiber invoice'}
            </button>
          ) : null}

          {invoice ? <InvoiceBox invoice={invoice} onPaid={onPaid} /> : null}
        </form>

        {/* Live preview: a two-sided card. Front = the ticket the payer sees, back = how the money reaches you. */}
        <div className="order-1 perspective-[1600px] lg:order-2">
          <div
            onClick={() => setFlipped((f) => !f)}
            className={`grid cursor-pointer transition-transform duration-700 ease-[cubic-bezier(.2,.8,.2,1)] transform-3d ${flipped ? 'rotate-y-180' : ''}`}
          >
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-700 to-slate-950 p-5 text-white shadow-2xl shadow-blue-900/30 backface-hidden [grid-area:1/1] sm:p-7">
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-400/40 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-10 h-64 w-64 rounded-full bg-fuchsia-500/25 blur-3xl" />

            <div className="relative">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-slate-900/15 px-2.5 py-1 text-[11px] font-semibold ring-1 ring-white/20">
                  <LinkIcon width={13} height={13} />
                  Payment request
                </span>
                <FlipButton onClick={() => setFlipped(true)} label="How it works" />
              </div>

              <div className="mt-5 flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white dark:bg-slate-900/15 text-sm font-black uppercase ring-1 ring-white/25">
                  {fiberId.replace(/^ztr_/, '').slice(0, 2) || 'Z'}
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-blue-200">Pay</p>
                  <p className="truncate font-mono text-base font-bold">{fiberId || '...'}</p>
                </div>
              </div>

              <p className="mt-5 text-5xl font-extrabold tabular-nums tracking-tight sm:text-6xl">
                {usd ? `$${usd.toFixed(2)}` : <span className="text-white/40">$0.00</span>}
              </p>
              <p className="mt-2 min-h-5 truncate text-sm text-blue-100/90">{note ? `“${note}”` : ngn ? `≈ ₦${ngn.toLocaleString('en-NG')}` : 'They choose the amount'}</p>

              {/* Ticket tear line */}
              <div className="relative -mx-5 my-5 sm:-mx-7">
                <span className="absolute -left-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-slate-50 dark:bg-slate-950" />
                <span className="absolute -right-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-slate-50 dark:bg-slate-950" />
                <div className="mx-5 border-t-2 border-dashed border-white/20 sm:mx-7" />
              </div>

              <div className="flex items-center gap-4">
                <div className="shrink-0 rounded-2xl bg-white dark:bg-slate-900 p-2.5 shadow-xl">
                  <QRCodeSVG value={requestUrl} size={112} level="M" bgColor="#ffffff" fgColor="#0b1220" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Scan to pay on Fiber</p>
                  <p className="mt-1 text-xs text-blue-100/80">Settles in about 2 seconds, zero fee.</p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      void copyRequest()
                    }}
                    className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-lg bg-white dark:bg-slate-900/15 px-2.5 py-1.5 text-xs font-medium ring-1 ring-white/20 hover:bg-white dark:bg-slate-900/25"
                  >
                    <span className="truncate">{requestUrl.replace(/^https?:\/\//, '')}</span>
                    <CopyIcon width={13} height={13} className="shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          </div>

            {/* Back */}
            <div className="relative overflow-hidden rounded-3xl bg-slate-950 p-5 text-white shadow-2xl shadow-slate-900/30 backface-hidden rotate-y-180 [grid-area:1/1] sm:p-7">
              <div className="pointer-events-none absolute -left-16 -top-20 h-64 w-64 rounded-full bg-emerald-500/30 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-indigo-600/40 blur-3xl" />

              <div className="relative flex h-full flex-col">
                <div className="flex items-center justify-between">
                  {arrived ? (
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                      </span>
                      Payment received
                    </p>
                  ) : (
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">How you get paid</p>
                  )}
                  <FlipButton onClick={() => setFlipped(false)} label="Show QR" />
                </div>

                {/* Payer -> Fiber -> You */}
                <div className="mt-6 flex items-center gap-2">
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-orange-500/30">
                      <SendIcon />
                    </span>
                    <span className="max-w-24 truncate font-mono text-[11px] font-semibold text-slate-300">{arrived?.counterparty ?? 'Payer'}</span>
                  </div>
                  <div className="relative mx-1 h-12 flex-1">
                    <span className="absolute inset-x-0 top-6 border-t-2 border-dashed border-white/20" />
                    <span className="absolute left-1/2 top-[13px] flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full bg-slate-900 text-emerald-300 ring-1 ring-white/20">
                      <BoltIcon width={13} height={13} />
                    </span>
                    {flipped ? (
                      <span className="absolute top-[18px] h-4 w-4 animate-[travel_1.8s_ease-in-out_infinite] rounded-full bg-emerald-400 shadow-[0_0_16px] shadow-emerald-400" />
                    ) : null}
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <span
                      className={`relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-sm font-black uppercase text-white shadow-lg shadow-emerald-500/30 ${
                        arrived ? 'ring-4 ring-emerald-400/40' : ''
                      }`}
                    >
                      {arrived ? <span key={arrived.id} className="absolute inset-0 animate-ping rounded-2xl bg-emerald-400/50 [animation-iteration-count:3]" /> : null}
                      {fiberId.replace(/^ztr_/, '').slice(0, 2) || 'Z'}
                    </span>
                    <span className="max-w-24 truncate font-mono text-[11px] font-semibold text-slate-300">{fiberId || 'You'}</span>
                  </div>
                </div>

                {arrived ? (
                  <p key={arrived.id} className="mt-6 animate-[pop_.4s_ease-out] text-5xl font-extrabold tabular-nums tracking-tight text-emerald-300">
                    +${arrived.amountUSD.toFixed(2)}
                  </p>
                ) : (
                  <p className="mt-6 text-5xl font-extrabold tabular-nums tracking-tight">
                    {usd ? `$${usd.toFixed(2)}` : <span className="text-white/40">$0.00</span>}
                  </p>
                )}

                <dl className="mt-5 space-y-2 rounded-2xl bg-white dark:bg-slate-900/5 p-4 text-sm ring-1 ring-white/10">
                  <div className="flex justify-between">
                    <dt className="text-slate-400 dark:text-slate-500">Fee</dt>
                    <dd className="font-semibold text-emerald-300">$0.00</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-400 dark:text-slate-500">Arrives</dt>
                    <dd className="font-semibold">~2 seconds</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-400 dark:text-slate-500">Route</dt>
                    <dd className="font-semibold">Fiber Network</dd>
                  </div>
                  <div className="flex justify-between border-t border-dashed border-white/10 pt-2">
                    <dt className="text-slate-400 dark:text-slate-500">Status</dt>
                    <dd className="inline-flex items-center gap-1.5 font-semibold">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${arrived ? 'bg-emerald-400' : invoice ? 'animate-pulse bg-amber-400' : 'bg-slate-500'}`}
                      />
                      {arrived
                        ? `Received ${new Date(arrived.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
                        : invoice
                          ? 'Waiting for payment'
                          : 'Watching for payments'}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
