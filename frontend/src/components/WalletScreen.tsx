import { useState, type ReactNode } from 'react'
import { payLink } from '../api'
import { notify } from '../notify'
import type { WalletScreenProps } from '../types'
import BalanceTrend from './BalanceTrend'
import { TxList } from './TxList'
import {
  BankIcon,
  BoltIcon,
  ChevronRightIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  GiftIcon,
  LinkIcon,
  PlusIcon,
  QrIcon,
  ReceiveIcon,
  SendIcon,
  ShieldIcon,
  VaultIcon,
  LockIcon,
  UsersIcon,
} from './icons'

import { HIDE_KEY } from '../profile'
const MASK = '******'

/** Glassy action on the dark hero: a circle + label on phones, a pill on wide screens. */
function HeroAction({
  label,
  icon,
  onClick,
  primary,
}: {
  label: string
  icon: ReactNode
  onClick: () => void
  primary?: boolean
}) {
  return (
    <button type="button" onClick={onClick} className="group flex flex-col items-center gap-2 sm:flex-row sm:gap-0">
      <span
        className={`flex h-14 w-14 items-center justify-center rounded-full transition-all sm:h-auto sm:w-auto sm:gap-2 sm:rounded-xl sm:px-5 sm:py-3 sm:text-sm sm:font-semibold ${
          primary
            ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-slate-50 shadow-lg shadow-white/10 group-hover:bg-blue-50 dark:hover:bg-blue-950/40'
            : 'bg-white dark:bg-slate-900/10 text-white ring-1 ring-white/15 backdrop-blur group-hover:bg-white dark:group-hover:bg-slate-800/20'
        }`}
      >
        {icon}
        <span className="hidden sm:inline">{label}</span>
      </span>
      <span className="text-xs font-medium text-slate-300 sm:hidden">{label}</span>
    </button>
  )
}

function QuickTile({
  title,
  detail,
  icon,
  gradient,
  onClick,
  disabled,
  cta,
}: {
  title: string
  detail: string
  icon: ReactNode
  gradient: string
  onClick: () => void
  disabled?: boolean
  cta?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group relative flex flex-col items-start overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-slate-300 dark:border-slate-600 hover:shadow-lg hover:shadow-slate-200/60 disabled:opacity-60 sm:p-5"
    >
      <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg ${gradient}`}>
        {icon}
      </span>
      <span className="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-50">{title}</span>
      <span className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{detail}</span>
      <span className="mt-3 inline-flex items-center gap-0.5 text-xs font-semibold text-blue-600">
        {cta ?? 'Open'}
        <ChevronRightIcon width={14} height={14} className="transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  )
}

function BalanceCard({
  badge,
  badgeClass,
  label,
  amount,
  chip,
  onChip,
}: {
  badge: ReactNode
  badgeClass: string
  label: string
  amount: string
  chip: ReactNode
  onChip?: () => void
}) {
  return (
    <div className="relative w-[78%] shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:w-auto sm:min-w-0 sm:flex-1">
      <span className={`flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br text-sm font-bold text-white shadow-md ${badgeClass}`}>
        {badge}
      </span>
      <p className="mt-4 text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-0.5 truncate text-xl font-bold tabular-nums tracking-tight">{amount}</p>
      <button
        type="button"
        onClick={onChip}
        disabled={!onChip}
        className="mt-3 inline-flex max-w-full items-center gap-1.5 truncate rounded-md bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs text-slate-600 dark:text-slate-300 ring-1 ring-slate-100 dark:ring-slate-800 enabled:hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        {chip}
      </button>
    </div>
  )
}

function LiveRow({ label, live, detail }: { label: string; live: boolean; detail: string }) {
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span
        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${live ? 'bg-emerald-500 shadow-[0_0_0_3px] shadow-emerald-100' : 'bg-amber-400 shadow-[0_0_0_3px] shadow-amber-100'}`}
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{label}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{detail}</p>
      </div>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${live ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700' : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700'}`}>
        {live ? 'Live' : 'Simulated'}
      </span>
    </li>
  )
}

export default function WalletScreen({
  balanceUSD,
  fiberId,
  history,
  asset,
  ngnPerUsd,
  rateIsDemo,
  faucet,
  claiming,
  onGetTestDollars,
  onAddMoney,
  onCashOut,
  onReceive,
  onSend,
  onTill,
  onVaults,
  onBatchPay,
  onEscrow,
  vaultedUSD = 0,
  onViewAll,
  setStatus,
}: WalletScreenProps) {
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDE_KEY) === '1')

  function toggleHidden() {
    setHidden((h) => {
      localStorage.setItem(HIDE_KEY, h ? '0' : '1')
      return !h
    })
  }

  function copy(text: string, what: string) {
    void navigator.clipboard.writeText(text).then(
      () => notify.copied(what, text),
      () => setStatus('Could not copy'),
    )
  }

  const usd = hidden ? MASK : `$${balanceUSD.toFixed(2)}`
  const ngn = hidden ? MASK : `₦${Math.round(balanceUSD * ngnPerUsd).toLocaleString('en-NG')}`
  const rate = `$1 = ₦${ngnPerUsd.toLocaleString('en-NG')}`
  const canClaim = Boolean(faucet && faucet.amountUSD > 0)
  const vaulted = hidden ? MASK : `$${vaultedUSD.toFixed(2)}`

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 p-5 text-white shadow-2xl shadow-slate-900/20 sm:p-7">
        <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-blue-600/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 h-80 w-80 rounded-full bg-emerald-500/30 blur-3xl" />

        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-slate-300">
              Total balance
              <button
                type="button"
                onClick={toggleHidden}
                title={hidden ? 'Show balance' : 'Hide balance'}
                className="rounded-full p-1 text-slate-400 dark:text-slate-500 hover:bg-white/10 hover:text-white"
              >
                {hidden ? <EyeOffIcon width={18} height={18} /> : <EyeIcon width={18} height={18} />}
              </button>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-slate-900/10 px-2.5 py-1 text-[11px] font-medium text-slate-200 ring-1 ring-white/15">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              Fiber {asset?.network ?? 'network'}
            </span>
          </div>

          <div className="mt-3 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-5xl font-extrabold tabular-nums tracking-tight sm:text-6xl">{usd}</p>
              <p className="mt-2 text-sm text-slate-400 dark:text-slate-500">
                ≈ <span className="font-semibold text-slate-200">{ngn}</span>
                <span className="mx-1.5 text-slate-600 dark:text-slate-300">•</span>
                {rate} {rateIsDemo ? '(fallback)' : 'live'}
              </p>
            </div>
            <div className="grid grid-cols-4 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
              <HeroAction primary label="Add money" icon={<PlusIcon />} onClick={onAddMoney} />
              <HeroAction label="Send" icon={<SendIcon />} onClick={onSend} />
              <HeroAction label="Receive" icon={<ReceiveIcon />} onClick={onReceive} />
              <HeroAction label="Cash out" icon={<BankIcon />} onClick={onCashOut} />
            </div>
          </div>

          <div className="mt-6 border-t border-white/10 pt-4">
            <BalanceTrend balanceUSD={balanceUSD} history={history} hidden={hidden} />
          </div>
        </div>
      </section>

      {/* Quick actions */}
      <section>
        <h2 className="mb-3 text-base font-bold">Quick actions</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {canClaim ? (
            <QuickTile
              title={claiming ? 'Sending...' : `Claim $${faucet!.amountUSD.toFixed(2)}`}
              detail={`Test dollars over Fiber. $${faucet!.remainingUSD.toFixed(2)} left.`}
              icon={<GiftIcon />}
              gradient="from-emerald-400 to-emerald-600 shadow-emerald-500/30"
              onClick={onGetTestDollars}
              disabled={claiming}
              cta="Claim now"
            />
          ) : null}
          {onTill ? (
            <QuickTile
              title="Merchant till"
              detail="Type an amount, show the QR, get paid."
              icon={<QrIcon />}
              gradient="from-slate-700 to-slate-950 shadow-slate-900/30"
              onClick={onTill}
            />
          ) : null}
          {onVaults ? (
            <QuickTile
              title="Savings vaults"
              detail={vaultedUSD > 0 ? `${vaulted} locked away` : 'Lock dollars away from everyday spending.'}
              icon={<VaultIcon />}
              gradient="from-indigo-500 to-violet-700 shadow-violet-500/30"
              onClick={onVaults}
              cta="Open vaults"
            />
          ) : null}
          {onEscrow ? (
            <QuickTile
              title="Escrow"
              detail="Lock dollars for a seller. Release when the work is done."
              icon={<LockIcon />}
              gradient="from-amber-500 to-orange-700 shadow-orange-500/30"
              onClick={onEscrow}
              cta="Open escrow"
            />
          ) : null}
          {onBatchPay ? (
            <QuickTile
              title="Batch pay"
              detail="Pay freelancers or a roster — up to 20 ztr_ IDs at once."
              icon={<UsersIcon />}
              gradient="from-cyan-500 to-blue-700 shadow-cyan-500/30"
              onClick={onBatchPay}
              cta="Open batch pay"
            />
          ) : null}
          <QuickTile
            title="Request money"
            detail="Send a pay link with the amount filled in."
            icon={<LinkIcon />}
            gradient="from-violet-400 to-indigo-600 shadow-indigo-500/30"
            onClick={onReceive}
          />
          <QuickTile
            title="Pay an invoice"
            detail="Paste any Fiber invoice or ztr_ ID."
            icon={<BoltIcon />}
            gradient="from-blue-400 to-blue-600 shadow-blue-500/30"
            onClick={onSend}
          />
          {!canClaim ? (
            <QuickTile
              title="Share pay link"
              detail="Anyone can pay you, no account needed."
              icon={<CopyIcon />}
              gradient="from-amber-400 to-orange-500 shadow-orange-500/30"
              onClick={() => copy(payLink(fiberId), 'Pay link')}
              disabled={!fiberId}
              cta="Copy link"
            />
          ) : null}
        </div>
      </section>

      {/* My balances */}
      <section>
        <h2 className="mb-3 text-base font-bold">My balances</h2>
        <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:gap-4 sm:px-0">
          <BalanceCard
            badge="$"
            badgeClass="from-blue-500 to-blue-700"
            label="US Dollars"
            amount={usd}
            chip={
              <>
                <span className="font-mono">{fiberId || '...'}</span>
                <CopyIcon width={13} height={13} />
              </>
            }
            onChip={fiberId ? () => copy(fiberId, 'Zitere ID') : undefined}
          />
          <BalanceCard
            badge="₦"
            badgeClass="from-emerald-500 to-emerald-700"
            label="Naira value"
            amount={ngn}
            chip={`${rate}${rateIsDemo ? ' (fallback)' : ' live'}`}
          />
          <BalanceCard
            badge={<BoltIcon width={18} height={18} />}
            badgeClass="from-slate-700 to-slate-950"
            label="Settles on Fiber Network"
            amount={asset ? asset.name : 'Fiber'}
            chip={asset ? `Fiber ${asset.network}` : 'Connecting...'}
          />
        </div>
      </section>

      {/* Activity + side panel */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 lg:col-span-2">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-base font-bold">Recent activity</h2>
            {history.length > 0 ? (
              <button
                type="button"
                onClick={onViewAll}
                className="inline-flex items-center gap-0.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
              >
                View all <ChevronRightIcon width={15} height={15} />
              </button>
            ) : null}
          </div>
          <TxList history={history} limit={6} />
        </div>

        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 p-5 text-white shadow-xl shadow-blue-900/20">
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-400/30 blur-2xl" />
            <div className="relative">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">Your Zitere ID</p>
                <QrIcon className="text-blue-200" />
              </div>
              <p className="mt-2 truncate font-mono text-xl font-bold">{fiberId || '...'}</p>
              <p className="mt-1 text-sm text-blue-100/80">Share it so anyone can pay you on Fiber.</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => copy(fiberId, 'Zitere ID')}
                  className="rounded-xl bg-white dark:bg-slate-900 px-3 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                >
                  Copy ID
                </button>
                <button
                  type="button"
                  onClick={() => copy(payLink(fiberId), 'Pay link')}
                  className="rounded-xl bg-white dark:bg-slate-900/15 px-3 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 hover:bg-white dark:bg-slate-900/25"
                >
                  Copy pay link
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center gap-2">
              <ShieldIcon className="text-emerald-600" />
              <h2 className="text-sm font-bold">What's live</h2>
            </div>
            <ul className="mt-1 divide-y divide-slate-100 dark:divide-slate-800">
              <LiveRow label="Fiber payments" live detail={`Real ${asset?.name ?? 'stablecoin'} on Fiber ${asset?.network ?? ''}`} />
              <LiveRow label="NGN / USD rate" live={!rateIsDemo} detail={rateIsDemo ? 'Feed unreachable, using fallback' : 'Daily market rate'} />
              <LiveRow label="OPay top-up and payout" live={false} detail="No real naira moves yet" />
            </ul>
          </div>
        </div>
      </section>
    </div>
  )
}
