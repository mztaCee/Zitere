import { useState } from 'react'
import type { ReactNode } from 'react'
import type { Tx } from '../types'
import { BankIcon, PlusIcon, ReceiveIcon, SendIcon, ShieldIcon, UsersIcon } from './icons'

const ICON: Record<Tx['type'], ReactNode> = {
  'add-money': <PlusIcon />,
  'cash-out': <BankIcon />,
  send: <SendIcon />,
  receive: <ReceiveIcon />,
  'vault-in': <ShieldIcon />,
  'vault-out': <ShieldIcon />,
  'escrow-lock': <ShieldIcon />,
  'escrow-release': <SendIcon />,
  'escrow-refund': <ReceiveIcon />,
  'referral-bonus': <UsersIcon />,
}

const TILE: Record<Tx['type'], string> = {
  'add-money': 'bg-blue-50 dark:bg-blue-950/40 text-blue-600',
  'cash-out': 'bg-amber-50 dark:bg-amber-950/40 text-amber-600',
  send: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200',
  receive: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600',
  'vault-in': 'bg-violet-50 dark:bg-violet-950/40 text-violet-600',
  'vault-out': 'bg-violet-50 dark:bg-violet-950/40 text-violet-600',
  'escrow-lock': 'bg-amber-50 dark:bg-amber-950/40 text-amber-700',
  'escrow-release': 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600',
  'escrow-refund': 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200',
  'referral-bonus': 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600',
}

const LABEL: Record<Tx['type'], string> = {
  'add-money': 'Added from OPay',
  'cash-out': 'Cashed out',
  send: 'Sent',
  receive: 'Received',
  'vault-in': 'Locked in vault',
  'vault-out': 'Unlocked from vault',
  'escrow-lock': 'Locked in escrow',
  'escrow-release': 'Escrow released',
  'escrow-refund': 'Escrow refunded',
  'referral-bonus': 'Invite bonus',
}

export function TxRow({ tx }: { tx: Tx }) {
  const [open, setOpen] = useState(false)
  const incoming =
    tx.type === 'add-money' ||
    tx.type === 'receive' ||
    tx.type === 'vault-out' ||
    tx.type === 'escrow-refund' ||
    tx.type === 'referral-bonus' ||
    (tx.type === 'escrow-release' && tx.amountUSD > 0)
  const hasDetail = Boolean(tx.paymentHash || tx.onFiber || tx.note || tx.counterparty)

  return (
    <li className="py-3.5">
      <button
        type="button"
        className="flex w-full items-center gap-3 text-left"
        onClick={() => hasDetail && setOpen((v) => !v)}
        disabled={!hasDetail}
      >
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${TILE[tx.type]}`}>
          {ICON[tx.type]}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-50">
            {LABEL[tx.type]}
            {tx.counterparty ? (
              <span className="font-normal text-slate-500 dark:text-slate-400"> - {tx.counterparty}</span>
            ) : null}
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            {new Date(tx.createdAt).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
            {tx.onFiber ? (
              <span className="ml-1.5 rounded-full bg-blue-50 dark:bg-blue-950/40 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                Fiber
              </span>
            ) : null}
            {tx.status !== 'success' ? <span className="ml-1.5 text-amber-600">{tx.status}</span> : null}
          </p>
        </div>
        <span
          className={`shrink-0 text-sm font-semibold tabular-nums ${
            incoming ? 'text-emerald-700' : 'text-slate-900 dark:text-slate-50'
          }`}
        >
          {tx.amountUSD > 0 ? `${incoming ? '+' : '-'}$${tx.amountUSD.toFixed(2)}` : null}
        </span>
      </button>

      {open ? (
        <div className="mt-2 rounded-xl bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-600 dark:text-slate-300" style={{ marginLeft: '3.5rem' }}>
          {tx.note ? (
            <p>
              <span className="text-slate-400 dark:text-slate-500">Note - </span>
              {tx.note}
            </p>
          ) : null}
          {tx.counterparty ? (
            <p className="mt-0.5">
              <span className="text-slate-400 dark:text-slate-500">Counterparty - </span>
              <span className="font-mono">{tx.counterparty}</span>
            </p>
          ) : null}
          {tx.onFiber ? (
            <p className="mt-0.5">
              <span className="text-slate-400 dark:text-slate-500">Rail - </span>
              Fiber Network
            </p>
          ) : null}
          {tx.paymentHash ? (
            <div className="mt-1">
              <p className="text-slate-400 dark:text-slate-500">Fiber payment hash</p>
              <p className="mt-0.5 break-all font-mono text-[10px] text-slate-700 dark:text-slate-200">{tx.paymentHash}</p>
              <button
                type="button"
                className="mt-1 font-medium text-blue-600"
                onClick={(e) => {
                  e.stopPropagation()
                  void navigator.clipboard.writeText(tx.paymentHash!)
                }}
              >
                Copy hash
              </button>
            </div>
          ) : null}
          {!tx.paymentHash && !tx.onFiber ? (
            <p className="text-slate-400 dark:text-slate-500">Internal Zitere ledger - not settled on Fiber</p>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

export function TxList({ history, limit }: { history: Tx[]; limit?: number }) {
  const rows = limit ? history.slice(0, limit) : history
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 px-4 py-10 text-center">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">No activity yet</p>
        <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Add money, claim test dollars, or share your ID to get paid</p>
      </div>
    )
  }
  return (
    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
      {rows.map((tx) => (
        <TxRow key={tx.id} tx={tx} />
      ))}
    </ul>
  )
}
