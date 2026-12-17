import { useState, type FormEvent } from 'react'
import { createEscrow, refundEscrow, releaseEscrow } from '../api'
import { MAX_USD, ngnText, parseUsd, usdText } from '../amount'
import { notify } from '../notify'
import { recipientKey, useRecipients } from '../recipients'
import { BackLink } from './flow'
import { CheckIcon, LockIcon } from './icons'
import { AmountInput, Chip, FieldLabel, GlowButton, GlowPanel, IdAvatar, IdInput, RecipientLine } from './panels'
import type { Escrow, EscrowScreenProps } from '../types'

const QUICK_USD = [5, 10, 25, 50]
type Filter = 'all' | 'payer' | 'payee'
type Action = 'release' | 'refund'

export default function EscrowScreen({
  balanceUSD,
  fiberId = '',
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
  const [filter, setFilter] = useState<Filter>('all')

  const key = recipientKey(to)
  const recipient = useRecipients([key])(key)
  const seller = recipient.state === 'found' ? recipient.fiberId : key
  const isSelf = seller !== '' && seller === fiberId
  const sellerName = recipient.state === 'found' ? recipient.name : undefined
  const sellerOk = seller !== '' && !isSelf && (recipient.state === 'found' || recipient.state === 'unknown')

  const usd = parseUsd(amount)
  const overBalance = usd > balanceUSD
  const tooMuch = overBalance || usd > MAX_USD
  const canLock = !busy && sellerOk && usd > 0 && !tooMuch

  const open = escrows.filter((e) => e.status === 'funded')
  const sum = (role: Escrow['role']) => open.filter((e) => e.role === role).reduce((s, e) => s + e.amountUSD, 0)
  const shown = escrows.filter((e) => filter === 'all' || e.role === filter)

  async function create(e: FormEvent) {
    e.preventDefault()
    if (!canLock) return
    setBusy(true)
    setStatus('')
    try {
      const res = await createEscrow(seller, usd, note.trim() || undefined)
      if (!res.success) return setStatus(res.message)
      onChanged(res.balanceUSD, res.escrows)
      setTo('')
      setAmount('')
      setNote('')
      notify.success('Money locked', `${usdText(usd)} held for ${sellerName || res.escrow.counterparty}`)
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  async function act(id: string, action: Action) {
    setBusy(true)
    setStatus('')
    try {
      const res = action === 'release' ? await releaseEscrow(id) : await refundEscrow(id)
      if (!res.success) return setStatus(res.message)
      onChanged(res.balanceUSD, res.escrows)
      notify.success(action === 'release' ? 'Released to the seller' : 'Refunded to you', usdText(res.escrow.amountUSD))
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <BackLink onClick={onBack} disabled={busy} />

      <form onSubmit={create} className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-7 lg:col-span-3">
          <FieldLabel>Who are you paying?</FieldLabel>
          <IdInput
            label="Seller's Zitere ID"
            value={to}
            onChange={setTo}
            disabled={busy}
            bad={isSelf || recipient.state === 'missing'}
            good={recipient.state === 'found' && !isSelf}
          />
          <p className="mt-2 min-h-4 text-xs font-medium">
            <RecipientLine recipient={recipient} self={isSelf} hint="Their @username, Zitere ID or pay link." />
          </p>

          <div className="mt-6">
            <FieldLabel
              aside={
                <>
                  Available <span className="font-semibold text-slate-800 dark:text-slate-100">{usdText(balanceUSD)}</span>
                </>
              }
            >
              Amount to lock
            </FieldLabel>
            <AmountInput label="Amount to lock" value={amount} onChange={setAmount} disabled={busy} bad={tooMuch} />
            <p className={`mt-2 text-xs ${tooMuch ? 'font-semibold text-rose-600' : 'text-slate-500 dark:text-slate-400'}`}>
              {overBalance
                ? 'More than your balance'
                : tooMuch
                  ? `At most ${usdText(MAX_USD)} per escrow`
                  : usd
                    ? `≈ ${ngnText(usd * ngnPerUsd)} at the ${rateIsDemo ? 'fallback' : 'live'} rate`
                    : 'Leaves your spendable balance until you release or refund it'}
            </p>
            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
              {QUICK_USD.map((n) => (
                <Chip key={n} active={usd === n} disabled={busy} onClick={() => setAmount(String(n))}>
                  ${n}
                </Chip>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <FieldLabel aside="Optional">What is it for?</FieldLabel>
            <input
              type="text"
              aria-label="What is it for?"
              maxLength={80}
              placeholder="Logo design, second-hand phone…"
              value={note}
              disabled={busy}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-2xl bg-slate-50 dark:bg-slate-950 px-4 py-3.5 text-sm font-medium outline-none ring-1 ring-slate-200 dark:ring-slate-700 placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <GlowPanel className="lg:sticky lg:top-24">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Held by Zitere</p>
            <div className="mt-5 flex items-start">
              <Party id={fiberId} label="You" />
              <span className="mt-6 flex-1 border-t-2 border-dashed border-white/25" />
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-400 text-slate-950 dark:text-slate-50 shadow-[0_0_28px] shadow-amber-400/40">
                <LockIcon width={22} height={22} />
              </span>
              <span className="mt-6 flex-1 border-t-2 border-dashed border-white/25" />
              <Party id={isSelf ? '' : seller} name={isSelf ? undefined : sellerName} label={isSelf ? 'Seller' : sellerName?.split(' ')[0] || 'Seller'} />
            </div>

            <p className="mt-6 truncate text-5xl font-extrabold tabular-nums tracking-tight">{usdText(usd)}</p>

            <ol className="mt-5 space-y-3 rounded-2xl bg-white dark:bg-slate-900/5 p-4 text-sm ring-1 ring-white/10">
              {['You lock the money. The seller sees it is there.', 'The seller does the work or delivers.', 'You release it to them, or refund yourself.'].map((text, i) => (
                <li key={text} className="flex gap-3 text-slate-200">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white dark:bg-slate-900/10 text-[11px] font-bold">{i + 1}</span>
                  {text}
                </li>
              ))}
            </ol>

            <GlowButton type="submit" busy={busy} disabled={!canLock} className="mt-5">
              <LockIcon />
              {overBalance ? 'Not enough balance' : usd && !tooMuch ? `Lock ${usdText(usd)}` : 'Lock money'}
            </GlowButton>
          </GlowPanel>
        </div>
      </form>

      <div className="mb-3 mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold">Your escrows</h2>
        {escrows.length ? (
          <div className="flex gap-2">
            <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
              All
            </Chip>
            <Chip active={filter === 'payer'} onClick={() => setFilter('payer')}>
              You pay
            </Chip>
            <Chip active={filter === 'payee'} onClick={() => setFilter('payee')}>
              You get
            </Chip>
          </div>
        ) : null}
      </div>

      {escrows.length ? (
        <dl className="mb-5 grid grid-cols-2 gap-3 sm:gap-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
            <dt className="text-xs text-slate-500 dark:text-slate-400">You have locked</dt>
            <dd className="mt-1 text-xl font-extrabold tabular-nums">{usdText(sum('payer'))}</dd>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4">
            <dt className="text-xs text-slate-500 dark:text-slate-400">Locked for you</dt>
            <dd className="mt-1 text-xl font-extrabold tabular-nums text-emerald-700">{usdText(sum('payee'))}</dd>
          </div>
        </dl>
      ) : null}

      {shown.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-6 py-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 text-white shadow-lg shadow-orange-500/30">
            <LockIcon width={26} height={26} />
          </span>
          <p className="mt-4 font-semibold">{escrows.length ? 'Nothing here' : 'No escrows yet'}</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {escrows.length ? 'Try another filter.' : 'Lock money for a seller above, or share your ID so a buyer can lock it for you.'}
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
          {shown.map((e) => (
            <EscrowCard key={e.id} escrow={e} busy={busy} onAct={act} />
          ))}
        </ul>
      )}
    </div>
  )
}

function Party({ id, name, label }: { id: string; name?: string; label: string }) {
  return (
    <div className="flex w-16 shrink-0 flex-col items-center gap-1.5">
      <IdAvatar id={id} name={name} className="h-12 w-12 rounded-2xl text-sm" />
      <span className="max-w-full truncate text-[11px] font-semibold text-slate-300">{label}</span>
    </div>
  )
}

const STATUS: Record<Escrow['status'], { label: string; chip: string }> = {
  funded: { label: 'Locked', chip: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 ring-amber-200' },
  released: { label: 'Released', chip: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 ring-emerald-200' },
  refunded: { label: 'Refunded', chip: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 ring-slate-200 dark:ring-slate-700' },
}

function EscrowCard({ escrow, busy, onAct }: { escrow: Escrow; busy: boolean; onAct: (id: string, action: Action) => Promise<void> }) {
  const [confirm, setConfirm] = useState<Action | null>(null)
  const open = escrow.status === 'funded'
  const payer = escrow.role === 'payer'
  const end = escrow.status === 'refunded' ? 'Refunded' : 'Released'

  return (
    <li className="flex flex-col rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <IdAvatar id={escrow.counterparty} />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">{payer ? 'You pay' : 'Pays you'}</p>
          <p className="truncate font-mono text-sm font-semibold">{escrow.counterparty}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${STATUS[escrow.status].chip}`}>{STATUS[escrow.status].label}</span>
      </div>

      <p className="mt-4 text-3xl font-extrabold tabular-nums tracking-tight">{usdText(escrow.amountUSD)}</p>
      <p className="mt-1 break-words text-sm text-slate-600 dark:text-slate-300">{escrow.note || 'No description'}</p>

      <div className="mb-5 mt-4 flex items-center gap-2 text-xs font-semibold">
        <span className="inline-flex items-center gap-1 text-emerald-700">
          <CheckIcon width={14} height={14} /> Locked {new Date(escrow.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
        </span>
        <span className={`h-0.5 flex-1 rounded-full ${open ? 'bg-slate-200 dark:bg-slate-700' : 'bg-emerald-400'}`} />
        <span className={open ? 'text-slate-500 dark:text-slate-400' : 'inline-flex items-center gap-1 text-emerald-700'}>
          {open ? null : <CheckIcon width={14} height={14} />}
          {open ? (payer ? 'Waiting for you' : 'Waiting for the payer') : end}
        </span>
      </div>

      {open && payer ? (
        confirm ? (
          <div className="mt-auto animate-[pop_.2s_ease-out] rounded-2xl bg-slate-50 dark:bg-slate-950 p-3" role="group" aria-label="Confirm">
            <p className="px-1 text-sm font-medium">
              {confirm === 'release' ? `Send ${usdText(escrow.amountUSD)} to the seller?` : `Take back ${usdText(escrow.amountUSD)}?`}{' '}
              <span className="text-slate-500 dark:text-slate-400">This cannot be undone.</span>
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" disabled={busy} onClick={() => setConfirm(null)} className="rounded-xl bg-white dark:bg-slate-900 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 ring-1 ring-slate-200 dark:ring-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onAct(escrow.id, confirm).then(() => setConfirm(null))}
                className={`rounded-xl py-2.5 text-sm font-bold text-white disabled:opacity-60 ${confirm === 'release' ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-slate-950 hover:bg-slate-800'}`}
              >
                {confirm === 'release' ? 'Yes, release' : 'Yes, refund'}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-auto grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={() => setConfirm('refund')} className="rounded-xl bg-slate-100 dark:bg-slate-800 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:bg-slate-700 disabled:opacity-60">
              Refund me
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirm('release')} className="rounded-xl bg-emerald-700 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">
              Release
            </button>
          </div>
        )
      ) : null}
      {open && !payer ? (
        <p className="mt-auto rounded-xl bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-100">
          The payer can release this to you or refund it to themselves.
        </p>
      ) : null}
    </li>
  )
}
