import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { payProfile, send } from '../api'
import { notify } from '../notify'
import Receipt from './Receipt'
import { BackLink } from './flow'
import { BoltIcon, CopyIcon, SendIcon } from './icons'
import type { SendScreenProps, Tx } from '../types'

type Mode = 'id' | 'invoice'
/** Answer for one ID from the server; the shown state is derived from it during render. */
type Checked = { id: string; found: boolean | null; name?: string; username?: string }

const QUICK_USD = [1, 5, 10, 20]
const ID_BODY = /^[a-z0-9-]{4,40}$/i

/** "ztr_abc123", "abc123" or " ZTR_abc123 " all become "abc123". */
const idBody = (raw: string) => raw.trim().replace(/^ztr_/i, '').toLowerCase()

function Avatar({ id, tone }: { id: string; tone: 'me' | 'them' }) {
  return (
    <span
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-black uppercase text-white shadow-lg ${
        tone === 'me' ? 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/30' : 'bg-gradient-to-br from-emerald-400 to-teal-600 shadow-emerald-500/30'
      }`}
    >
      {id.replace(/^ztr_/, '').slice(0, 2) || '?'}
    </span>
  )
}

export default function SendScreen({
  balanceUSD,
  fiberId = '',
  history = [],
  ngnPerUsd = 1600,
  rateIsDemo = true,
  onDone,
  onBack,
  setStatus,
}: SendScreenProps) {
  const [mode, setMode] = useState<Mode>('id')
  const [idInput, setIdInput] = useState('')
  const [invoice, setInvoice] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [checked, setChecked] = useState<Checked>({ id: '', found: null })
  const [receipt, setReceipt] = useState<{ balanceUSD: number; tx: Tx } | null>(null)

  const body = idBody(idInput)
  const recipient = ID_BODY.test(body) ? `ztr_${body}` : ''
  const isSelf = recipient !== '' && recipient === fiberId
  const usd = Math.round(Number(amount || 0) * 100) / 100
  const ngn = Math.round(usd * ngnPerUsd)
  const after = Math.round((balanceUSD - usd) * 100) / 100

  // Recent people from history, newest first, without duplicates.
  const recents = useMemo(() => {
    const seen = new Set<string>()
    for (const tx of history) {
      const cp = tx.counterparty ?? ''
      if (/^ztr_/i.test(cp) && cp !== fiberId) seen.add(cp.toLowerCase())
      if (seen.size >= 6) break
    }
    return [...seen]
  }, [history, fiberId])

  // Check the ID exists on this Zitere server while the user types.
  const shouldCheck = mode === 'id' && recipient !== '' && !isSelf
  useEffect(() => {
    if (!shouldCheck) return
    let live = true
    const t = setTimeout(() => {
      payProfile(recipient)
        .then(
          (r) =>
            live &&
            setChecked(
              r.success
                ? { id: recipient, found: true, name: r.fullName, username: r.username }
                : { id: recipient, found: false },
            ),
        )
        .catch(() => live && setChecked({ id: recipient, found: null }))
    }, 350)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [shouldCheck, recipient])

  const lookup: { state: 'idle' | 'checking' | 'found' | 'missing' } = !shouldCheck
    ? { state: 'idle' }
    : checked.id !== recipient
      ? { state: 'checking' }
      : { state: checked.found === true ? 'found' : checked.found === false ? 'missing' : 'idle' }
  const idReady = lookup.state === 'found'
  const amountOk = usd > 0 && usd <= balanceUSD
  const canSend = !busy && (mode === 'id' ? idReady && amountOk : invoice.trim().length > 40)

  async function paste() {
    try {
      const text = (await navigator.clipboard.readText()).trim()
      if (!text) return
      if (text.length > 40) {
        setMode('invoice')
        setInvoice(text)
      } else {
        setMode('id')
        setIdInput(idBody(text))
      }
    } catch {
      setStatus('Could not read the clipboard. Paste with your keyboard instead.')
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (mode === 'id') {
      if (!recipient) return setStatus('Enter a Zitere ID')
      if (isSelf) return setStatus('That is your own ID')
      if (lookup.state === 'missing') return setStatus(`No Zitere user with the ID ${recipient}`)
      if (!usd) return setStatus('Enter an amount')
      if (usd > balanceUSD) return setStatus('Not enough balance')
    } else if (!invoice.trim()) return setStatus('Paste a Fiber invoice')

    setBusy(true)
    setStatus(mode === 'id' ? 'Sending...' : 'Paying over Fiber Network...')
    try {
      const data = mode === 'id' ? await send(recipient, usd) : await send(invoice.trim())
      if (data.success) {
        notify.sent(data.tx.amountUSD, data.tx.counterparty)
        setReceipt({ balanceUSD: data.balanceUSD, tx: data.tx })
      } else setStatus(data.message)
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  if (receipt) {
    const { tx, balanceUSD: nextBalance } = receipt
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
        <Receipt
          title={tx.onFiber ? 'Sent over Fiber' : 'Sent'}
          amountUSD={tx.amountUSD}
          direction="out"
          amountNGN={Math.round(tx.amountUSD * ngnPerUsd)}
          rateLine={`₦${ngnPerUsd.toLocaleString('en-NG')} = $1${rateIsDemo ? ' (fallback)' : ' (live)'}`}
          feeLine={tx.onFiber ? '$0.00 · Fiber Network' : '$0.00 · instant'}
          rows={[
            ...(tx.counterparty ? [{ label: 'To', value: tx.counterparty }] : []),
            { label: 'Status', value: tx.status },
          ]}
          paymentHash={tx.paymentHash}
          onDone={() => onDone(nextBalance)}
        />
      </div>
    )
  }

  const to = mode === 'id' ? recipient || 'ztr_…' : 'Fiber invoice'

  return (
    <form onSubmit={submit} className="mx-auto max-w-5xl">
      <BackLink onClick={onBack} disabled={busy} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* Builder */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-7 lg:col-span-3">
          {/* Mode switch */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1">
            {(
              [
                ['id', 'Zitere ID', <SendIcon key="i" width={16} height={16} />],
                ['invoice', 'Fiber invoice', <BoltIcon key="b" width={16} height={16} />],
              ] as const
            ).map(([m, label, icon]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all ${
                  mode === m ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>

          {mode === 'id' ? (
            <>
              {/* Recipient */}
              <div className="mt-6 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Send to</span>
                <button type="button" onClick={() => void paste()} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700">
                  <CopyIcon width={14} height={14} /> Paste
                </button>
              </div>
              <label
                className={`mt-2 flex items-center rounded-2xl bg-slate-50 ring-1 transition-all focus-within:bg-white focus-within:ring-2 ${
                  lookup.state === 'missing' || isSelf
                    ? 'ring-rose-300 focus-within:ring-rose-400'
                    : idReady
                      ? 'ring-emerald-300 focus-within:ring-emerald-400'
                      : 'ring-slate-200 focus-within:ring-blue-500'
                }`}
              >
                <span className="ml-3 rounded-lg bg-slate-900 px-2 py-1 font-mono text-sm font-bold text-white">ztr_</span>
                <input
                  autoFocus
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="fbcs93t3"
                  value={idInput}
                  onChange={(e) => setIdInput(idBody(e.target.value))}
                  className="w-full min-w-0 bg-transparent px-2.5 py-4 font-mono text-lg font-semibold outline-none placeholder:font-normal placeholder:text-slate-300"
                />
                <span className="mr-4 shrink-0 text-xs font-semibold">
                  {lookup.state === 'checking' ? (
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
                  ) : idReady ? (
                    <span className="inline-block max-w-40 truncate align-middle text-emerald-600">{checked.name ? `${checked.name} ✓` : 'Found ✓'}</span>
                  ) : lookup.state === 'missing' ? (
                    <span className="text-rose-600">Not found</span>
                  ) : null}
                </span>
              </label>
              <p className="mt-2 min-h-4 text-xs text-slate-500">
                {isSelf
                  ? 'That is your own ID.'
                  : lookup.state === 'missing'
                    ? 'No Zitere user has this ID on this server. Check it, or ask them for a Fiber invoice instead.'
                    : idReady
                      ? `${checked.name ? `Sending to ${checked.name}${checked.username ? ` (@${checked.username})` : ''}.` : 'Zitere user found.'} Money arrives instantly with no fee.`
                      : 'Their Zitere ID, with or without ztr_.'}
              </p>

              {recents.length > 0 ? (
                <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
                  {recents.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setIdInput(idBody(r))}
                      className={`inline-flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-xs font-semibold ring-1 transition-all ${
                        recipient === r ? 'bg-slate-950 text-white ring-slate-950' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-[10px] font-black uppercase text-white">
                        {r.slice(4, 6)}
                      </span>
                      <span className="font-mono">{r}</span>
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Amount */}
              <div className="mt-6 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Amount</span>
                <span className="text-xs text-slate-500">
                  Available <span className="font-semibold text-slate-800">${balanceUSD.toFixed(2)}</span>
                </span>
              </div>
              <label
                className={`mt-2 flex items-baseline gap-1 rounded-2xl bg-slate-50 px-4 py-3 ring-1 focus-within:bg-white focus-within:ring-2 ${
                  usd > balanceUSD ? 'ring-rose-300 focus-within:ring-rose-400' : 'ring-slate-200 focus-within:ring-blue-500'
                }`}
              >
                <span className="text-3xl font-bold text-slate-300">$</span>
                <input
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^\d.]/g, '')
                    if (/^\d{0,6}(\.\d{0,2})?$/.test(v)) setAmount(v)
                  }}
                  className="w-full min-w-0 bg-transparent text-4xl font-extrabold tabular-nums tracking-tight outline-none placeholder:text-slate-300"
                />
                <button
                  type="button"
                  onClick={() => setAmount(balanceUSD.toFixed(2))}
                  className="self-center rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100"
                >
                  MAX
                </button>
              </label>
              <p className={`mt-2 text-xs ${usd > balanceUSD ? 'font-semibold text-rose-600' : 'text-slate-500'}`}>
                {usd > balanceUSD
                  ? 'More than your balance'
                  : usd > 0
                    ? `≈ ₦${ngn.toLocaleString('en-NG')} at the ${rateIsDemo ? 'fallback' : 'live'} rate`
                    : 'Dollars, settled on Fiber'}
              </p>
              <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
                {QUICK_USD.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setAmount(n.toFixed(2))}
                    className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-all ${
                      usd === n ? 'bg-slate-950 text-white shadow-md' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    ${n}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="mt-6 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Fiber invoice</span>
                <button type="button" onClick={() => void paste()} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700">
                  <CopyIcon width={14} height={14} /> Paste
                </button>
              </div>
              <textarea
                autoFocus
                spellCheck={false}
                placeholder="fibt1…"
                value={invoice}
                onChange={(e) => setInvoice(e.target.value)}
                className="mt-2 h-40 w-full resize-none rounded-2xl bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-300 outline-none ring-1 ring-slate-800 placeholder:text-slate-600 focus:ring-2 focus:ring-blue-500"
              />
              <p className="mt-2 text-xs text-slate-500">
                Any Fiber Network invoice. The amount is set by the invoice. Paid from Zitere's node, refunded if the payment fails.
              </p>
            </>
          )}
        </div>

        {/* Transfer preview */}
        <div className="lg:col-span-2">
          <div className="relative overflow-hidden rounded-3xl bg-slate-950 p-5 text-white shadow-2xl shadow-slate-900/25 sm:p-6 lg:sticky lg:top-24">
            <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-600/40 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-emerald-500/25 blur-3xl" />

            <div className="relative">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Transfer preview</p>

              {/* From → To */}
              <div className="mt-5 flex items-center gap-2">
                <div className="flex min-w-0 flex-col items-center gap-1.5">
                  <Avatar id={fiberId} tone="me" />
                  <span className="text-[11px] font-semibold text-slate-300">You</span>
                </div>
                <div className="relative mx-1 h-12 flex-1">
                  <span className="absolute inset-x-0 top-6 border-t-2 border-dashed border-white/20" />
                  <span className="absolute top-[18px] h-4 w-4 animate-[travel_1.8s_ease-in-out_infinite] rounded-full bg-emerald-400 shadow-[0_0_16px] shadow-emerald-400" />
                </div>
                <div className="flex min-w-0 flex-col items-center gap-1.5">
                  {mode === 'id' ? (
                    <Avatar id={recipient || '?'} tone="them" />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-orange-500/30">
                      <BoltIcon />
                    </span>
                  )}
                  <span className="max-w-24 truncate font-mono text-[11px] font-semibold text-slate-300">{to}</span>
                </div>
              </div>

              <p className="mt-6 text-5xl font-extrabold tabular-nums tracking-tight">
                {mode === 'id' ? `$${usd.toFixed(2)}` : <span className="text-3xl text-slate-300">Invoice amount</span>}
              </p>

              <dl className="mt-5 space-y-2 rounded-2xl bg-white/5 p-4 text-sm ring-1 ring-white/10">
                <div className="flex justify-between">
                  <dt className="text-slate-400">Fee</dt>
                  <dd className="font-semibold text-emerald-300">$0.00</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Arrives</dt>
                  <dd className="font-semibold">{mode === 'id' ? 'Instantly' : '~2 seconds'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Route</dt>
                  <dd className="font-semibold">{mode === 'id' ? 'Inside Zitere' : 'Fiber Network'}</dd>
                </div>
                {mode === 'id' ? (
                  <div className="flex justify-between border-t border-dashed border-white/10 pt-2">
                    <dt className="text-slate-400">Balance after</dt>
                    <dd className={`font-bold tabular-nums ${after < 0 ? 'text-rose-400' : ''}`}>${after.toFixed(2)}</dd>
                  </div>
                ) : null}
              </dl>

              <button
                type="submit"
                disabled={!canSend}
                className="group relative mt-5 flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400 px-5 py-4 text-base font-bold text-white shadow-xl shadow-blue-600/30 transition-all disabled:cursor-not-allowed disabled:from-slate-800 disabled:via-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:shadow-none"
              >
                <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-enabled:group-hover:translate-x-full" />
                {busy ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Sending...
                  </>
                ) : (
                  <>
                    <SendIcon width={20} height={20} />
                    {mode === 'id' ? (usd > 0 && recipient ? `Send $${usd.toFixed(2)}` : 'Send') : 'Pay invoice'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  )
}
