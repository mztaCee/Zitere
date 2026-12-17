import { useState, type FormEvent } from 'react'
import { batchSend } from '../api'
import { MAX_USD, ngnText, parseUsd, usdText } from '../amount'
import { notify } from '../notify'
import { cleanRecipient, recipientKey, useRecipients } from '../recipients'
import { BackLink } from './flow'
import { CheckIcon, CloseIcon, CopyIcon, PlusIcon, SendIcon } from './icons'
import { AmountInput, GlowButton, GlowPanel, IdAvatar, IdInput, RecipientLine } from './panels'
import type { BatchPayScreenProps } from '../types'

const MAX_ROWS = 20

/** `sent` rows are paid: they stay visible but are locked and never submitted again. */
type Row = { id: string; to: string; amount: string; sent?: boolean; error?: string }

const newRow = (to = '', amount = ''): Row => ({ id: crypto.randomUUID(), to, amount })
const isBlank = (r: Row) => !r.to && !r.amount

/** Parse pasted lines: "ztr_xxx 12.50", "12.50 ztr_xxx", "ztr_xxx,12.50"; @usernames and pay links work too. */
function parsePaste(text: string): Row[] {
  const out: Row[] = []
  for (const line of text.split(/\r?\n/)) {
    let to = ''
    let amount = ''
    for (const p of line.trim().split(/[\s,;]+/).filter(Boolean)) {
      const n = p.replace(/^\$/, '')
      if (/^\d+(\.\d+)?$/.test(n)) amount = n
      else if (!/^(ztr_|@|https?:)/i.test(to)) to = p
    }
    if (to || amount) out.push(newRow(cleanRecipient(to), amount))
  }
  return out
}

export default function BatchPayScreen({
  balanceUSD,
  fiberId = '',
  ngnPerUsd,
  rateIsDemo,
  onDone,
  onBack,
  setStatus,
}: BatchPayScreenProps) {
  const [rows, setRows] = useState<Row[]>(() => [newRow(), newRow()])
  const [busy, setBusy] = useState(false)
  const [pasting, setPasting] = useState(false)

  const lookup = useRecipients(rows.map((r) => recipientKey(r.to)))
  /** The ztr_ ID once known, otherwise what was typed. */
  const resolve = (r: Row) => {
    const key = recipientKey(r.to)
    const found = lookup(key)
    return found.state === 'found' ? found.fiberId : key
  }
  const list = rows.map((row) => {
    const to = resolve(row)
    const usd = parseUsd(row.amount)
    const self = to !== '' && to === fiberId
    const recipient = lookup(recipientKey(row.to))
    const bad = self || recipient.state === 'missing' || usd > MAX_USD
    const ready = !row.sent && !bad && to !== '' && usd > 0 && recipient.state !== 'checking'
    const repeat = to !== '' && rows.filter((r) => resolve(r) === to).length > 1
    return { row, to, usd, self, recipient, ready, repeat }
  })

  const pending = list.filter((x) => x.ready)
  const unfinished = list.filter((x) => !x.row.sent && !x.ready && !isBlank(x.row)).length
  const sent = list.filter((x) => x.row.sent)
  const total = Math.round(pending.reduce((s, x) => s + x.usd, 0) * 100) / 100
  const after = Math.round((balanceUSD - total) * 100) / 100
  const over = after < 0
  const finished = sent.length > 0 && pending.length === 0 && unfinished === 0
  const firstAmount = rows.find((r) => !r.sent && parseUsd(r.amount))?.amount
  const canCopyAmount = Boolean(firstAmount) && rows.some((r) => !r.sent && r.to && !r.amount)

  function setRow(id: string, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, error: undefined, ...patch } : r)))
  }

  function fillFrom(text: string) {
    const parsed = parsePaste(text)
    if (!parsed.length) return setStatus('No payments found in that text')
    if (parsed.length > MAX_ROWS) setStatus(`Only the first ${MAX_ROWS} of ${parsed.length} payments were added`)
    setRows(parsed.slice(0, MAX_ROWS))
    setPasting(false)
  }

  async function run(e: FormEvent) {
    e.preventDefault()
    if (busy || over || !pending.length) return
    setBusy(true)
    setStatus('')
    try {
      const res = await batchSend(pending.map((x) => ({ to: x.to, amountUSD: x.usd })))
      if (!res.success) return setStatus(res.message)
      // Result indexes refer to the submitted payments, not to the rows on screen.
      const byRow = new Map(res.results.map((x) => [pending[x.index]?.row.id, x]))
      setRows((prev) =>
        prev.map((r) => {
          const x = byRow.get(r.id)
          if (!x) return r
          return x.success ? { ...r, sent: true, error: undefined } : { ...r, error: x.message }
        }),
      )
      onDone(res.balanceUSD)
      if (res.failedCount === 0)
        notify.success('Batch sent', `${res.sentCount} payment${res.sentCount === 1 ? '' : 's'} · ${usdText(res.totalSentUSD)}`)
      else if (res.sentCount === 0) notify.error('No payments sent', 'See the reason under each person')
      else notify.info('Batch partly sent', `${res.sentCount} sent · ${res.failedCount} failed · ${usdText(res.totalSentUSD)}`)
    } catch {
      setStatus('Connection lost. Check your activity before sending again')
      onDone(null)
    } finally {
      setBusy(false)
    }
  }

  const faces = [...pending, ...sent]

  return (
    <form onSubmit={run} className="mx-auto max-w-5xl">
      <BackLink onClick={onBack} disabled={busy} />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-5">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 sm:p-6 lg:col-span-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-bold">Who are you paying?</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {rows.length} of {MAX_ROWS} rows
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPasting((v) => !v)}
              disabled={busy}
              aria-expanded={pasting}
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/40 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
            >
              <CopyIcon width={14} height={14} /> Paste a list
            </button>
          </div>

          {pasting ? (
            <div className="mt-4 animate-[pop_.2s_ease-out]">
              <textarea
                autoFocus
                rows={4}
                aria-label="Paste a list of payments"
                placeholder={'@username 10.00\nztr_xxxxxxxx 25.50'}
                className="w-full resize-none rounded-2xl bg-slate-950 p-4 font-mono text-sm leading-relaxed text-emerald-300 outline-none placeholder:text-slate-500 dark:placeholder:text-slate-500 dark:text-slate-400 focus:ring-2 focus:ring-blue-500"
                onPaste={(e) => {
                  e.preventDefault()
                  fillFrom(e.clipboardData.getData('text'))
                }}
              />
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">One person per line: @username or ID, then the amount. This replaces the rows below.</p>
            </div>
          ) : null}

          <ul className="mt-4 space-y-3">
            {list.map(({ row, to, usd, self, recipient, repeat }, i) => {
              const name = recipient.state === 'found' && !self ? recipient.name : undefined
              return (
                <li key={row.id} className={`rounded-2xl p-3 ring-1 transition-colors ${row.sent ? 'bg-emerald-50 dark:bg-emerald-950/40/60 dark:bg-emerald-950/30 ring-emerald-200' : row.error ? 'bg-rose-50 dark:bg-rose-950/40/50 dark:bg-rose-950/30 ring-rose-200' : 'ring-slate-200 dark:ring-slate-700'}`}>
                  <div className="flex items-start gap-2.5">
                    {row.sent ? (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                        <CheckIcon />
                      </span>
                    ) : (
                      <IdAvatar id={self ? '' : to} name={name} className="h-10 w-10 rounded-xl text-xs" />
                    )}
                    <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_8rem]">
                      <IdInput
                        compact
                        label={`Recipient ${i + 1}`}
                        value={row.to}
                        onChange={(v) => setRow(row.id, { to: v })}
                        disabled={busy || row.sent}
                        bad={self || recipient.state === 'missing'}
                        good={recipient.state === 'found' && !self}
                      />
                      <AmountInput
                        compact
                        label={`Amount ${i + 1}`}
                        value={row.amount}
                        onChange={(v) => setRow(row.id, { amount: v })}
                        disabled={busy || row.sent}
                        bad={usd > MAX_USD}
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove row ${i + 1}`}
                      disabled={busy || rows.length <= 1}
                      onClick={() => setRows((prev) => prev.filter((x) => x.id !== row.id))}
                      className="mt-1 shrink-0 rounded-lg p-1.5 text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-rose-600 disabled:opacity-30"
                    >
                      <CloseIcon width={16} height={16} />
                    </button>
                  </div>
                  <p className="mt-1.5 pl-[3.125rem] text-xs font-medium empty:hidden">
                    {row.sent ? (
                      <span className="text-emerald-700">Sent{name ? ` to ${name}` : ''}</span>
                    ) : row.error ? (
                      <span className="text-rose-600">{row.error}</span>
                    ) : usd > MAX_USD ? (
                      <span className="text-rose-600">At most {usdText(MAX_USD)} per payment</span>
                    ) : to ? (
                      <>
                        <RecipientLine recipient={recipient} self={self} />
                        {repeat ? <span className="text-amber-700"> · listed more than once</span> : null}
                      </>
                    ) : null}
                  </p>
                </li>
              )
            })}
          </ul>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setRows((r) => [...r, newRow()])}
              disabled={rows.length >= MAX_ROWS || busy}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40/50 hover:text-blue-700 disabled:opacity-50"
            >
              <PlusIcon width={18} height={18} /> Add person
            </button>
            {canCopyAmount ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => setRows((prev) => prev.map((r) => (!r.sent && r.to && !r.amount ? { ...r, amount: firstAmount! } : r)))}
                className="flex-1 rounded-2xl bg-slate-100 dark:bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:bg-slate-700"
              >
                Pay everyone ${firstAmount}
              </button>
            ) : null}
          </div>
        </div>

        <GlowPanel className="lg:sticky lg:top-24 lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">{finished ? 'All sent' : 'Total to send'}</p>
          <p className={`mt-3 truncate text-5xl font-extrabold tabular-nums tracking-tight ${over ? 'text-rose-300' : ''}`}>
            {usdText(finished ? sent.reduce((s, x) => s + x.usd, 0) : total)}
          </p>
          <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
            ≈ {ngnText((finished ? sent.reduce((s, x) => s + x.usd, 0) : total) * ngnPerUsd)}
            {rateIsDemo ? ' (fallback rate)' : ''}
          </p>

          <div className="mt-5 flex h-10 items-center">
            {faces.length ? (
              <>
                {faces.slice(0, 6).map((x) => (
                  <span key={x.row.id} className="-mr-2 rounded-full ring-2 ring-slate-950">
                    <IdAvatar id={x.to} name={x.recipient.state === 'found' ? x.recipient.name : undefined} className="h-10 w-10 rounded-full text-xs" />
                  </span>
                ))}
                {faces.length > 6 ? <span className="ml-4 text-sm font-semibold text-slate-300">+{faces.length - 6}</span> : null}
              </>
            ) : (
              <p className="text-sm text-slate-400 dark:text-slate-500">Add a person and an amount to start.</p>
            )}
          </div>

          <dl className="mt-5 space-y-2 rounded-2xl bg-white dark:bg-slate-900/5 p-4 text-sm ring-1 ring-white/10">
            <div className="flex justify-between">
              <dt className="text-slate-400 dark:text-slate-500">Ready to send</dt>
              <dd className="font-semibold">{pending.length}</dd>
            </div>
            {unfinished ? (
              <div className="flex justify-between">
                <dt className="text-slate-400 dark:text-slate-500">Need fixing, will be skipped</dt>
                <dd className="font-semibold text-amber-300">{unfinished}</dd>
              </div>
            ) : null}
            {sent.length ? (
              <div className="flex justify-between">
                <dt className="text-slate-400 dark:text-slate-500">Already sent</dt>
                <dd className="font-semibold text-emerald-300">{sent.length}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-slate-400 dark:text-slate-500">Fee</dt>
              <dd className="font-semibold text-emerald-300">$0.00</dd>
            </div>
            <div className="flex justify-between border-t border-dashed border-white/10 pt-2">
              <dt className="text-slate-400 dark:text-slate-500">{over ? 'Short by' : 'Balance after'}</dt>
              <dd className={`font-bold tabular-nums ${over ? 'text-rose-300' : ''}`}>{usdText(Math.abs(after))}</dd>
            </div>
          </dl>

          {finished ? (
            <GlowButton key="new" type="button" className="mt-5" onClick={() => setRows([newRow(), newRow()])}>
              <PlusIcon /> Start a new batch
            </GlowButton>
          ) : (
            <GlowButton key="send" type="submit" busy={busy} disabled={busy || over || !pending.length} className="mt-5">
              {busy ? null : <SendIcon />}
              {busy ? 'Sending…' : over ? 'Not enough balance' : pending.length ? `Send ${pending.length} payment${pending.length === 1 ? '' : 's'}` : 'Send payments'}
            </GlowButton>
          )}
          <p className="mt-3 text-center text-xs text-slate-400 dark:text-slate-500">Arrives instantly inside Zitere</p>
        </GlowPanel>
      </div>
    </form>
  )
}
