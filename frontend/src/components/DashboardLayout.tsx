import { useEffect, type ReactNode, type SVGProps } from 'react'
import { BASE } from '../api'
import { firstNameOf, initialsOf } from '../profile'
import type { Route } from '../routes'
import NavLink from './NavLink'
import ProfileMenu from './ProfileMenu'
import ThemeToggle from './ThemeToggle'
import type { User } from '../types'
import {
  BankIcon,
  HomeIcon,
  ListIcon,
  LogoutIcon,
  PlusIcon,
  ReceiveIcon,
  SendIcon,
  SettingsIcon,
  StoreIcon,
  ShieldIcon,
  SwapIcon,
  VaultIcon,
  LockIcon,
  UsersIcon,
} from './icons'

type NavItem = { screen: Route; label: string; icon: (p: SVGProps<SVGSVGElement>) => ReactNode }

const NAV: NavItem[] = [
  { screen: 'wallet', label: 'Dashboard', icon: HomeIcon },
  { screen: 'transactions', label: 'Transactions', icon: ListIcon },
  { screen: 'add-money', label: 'Add money', icon: PlusIcon },
  { screen: 'send', label: 'Send', icon: SendIcon },
  { screen: 'receive', label: 'Receive', icon: ReceiveIcon },
  { screen: 'cash-out', label: 'Cash out', icon: BankIcon },
  { screen: 'till', label: 'Merchant till', icon: StoreIcon },
  { screen: 'vaults', label: 'Vaults', icon: VaultIcon },
  { screen: 'escrow', label: 'Escrow', icon: LockIcon },
  { screen: 'batch-pay', label: 'Batch pay', icon: UsersIcon },
  { screen: 'invite', label: 'Invite', icon: UsersIcon },
  { screen: 'settings', label: 'Settings', icon: SettingsIcon },
]

/** Sidebar skips these: the dashboard already has Send / Receive / Cash out action buttons. */
const SIDEBAR_HIDDEN: Route[] = ['send', 'receive', 'cash-out']

/** Five main destinations for the phone bottom bar. */
const MOBILE_NAV: Route[] = ['wallet', 'send', 'add-money', 'receive', 'transactions']

const TITLES: Partial<Record<Route, { title: string; subtitle: string }>> = {
  transactions: { title: 'Transactions', subtitle: 'Everything that moved in and out of your wallet' },
  'add-money': { title: 'Add money', subtitle: 'Top up your dollar balance from OPay' },
  send: { title: 'Send', subtitle: 'Pay a Fiber invoice or another Zitere user' },
  receive: { title: 'Receive', subtitle: 'Request dollars with a Fiber pay link' },
  'cash-out': { title: 'Cash out', subtitle: 'Move dollars back to naira in your bank' },
  till: { title: 'Merchant till', subtitle: 'Enter an amount, show the QR, get paid on Fiber' },
  vaults: { title: 'Vaults', subtitle: 'Lock dollars away from everyday spending' },
  escrow: { title: 'Escrow', subtitle: 'Hold dollars until you release or refund them' },
  'batch-pay': { title: 'Batch pay', subtitle: 'Pay many Zitere IDs in one run' },
  invite: { title: 'Invite friends', subtitle: 'Share your code and both get a bonus' },
  settings: { title: 'Profile & settings', subtitle: 'Your details, Fiber identity and preferences' },
}

interface DashboardLayoutProps {
  screen: Route
  email: string
  user: User | null
  fiberId: string
  ngnPerUsd: number
  rateIsDemo: boolean
  onNavigate: (screen: Route) => void
  onSignOut: () => void
  children: ReactNode
}

export default function DashboardLayout({
  screen,
  email,
  user,
  fiberId,
  ngnPerUsd,
  rateIsDemo,
  onNavigate,
  onSignOut,
  children,
}: DashboardLayoutProps) {
  const page = TITLES[screen]
  const name = firstNameOf(user?.fullName, email)

  useEffect(() => {
    document.title = page ? `${page.title} · Zitere` : 'Zitere'
    return () => {
      document.title = 'Zitere'
    }
  }, [page])

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-50 antialiased">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 lg:flex">
        <div className="flex items-center gap-2.5 px-7 pb-7 pt-7">
          <img src={`${BASE}favicon.svg`} alt="" className="h-9 w-9 drop-shadow-md" />
          <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">Zitere</span>
        </div>

        <p className="px-8 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Menu</p>
        <nav className="flex-1 space-y-1 overflow-y-auto px-4">
          {NAV.filter((n) => !SIDEBAR_HIDDEN.includes(n.screen)).map(({ screen: target, label, icon: Icon }) => {
            const active = screen === target
            return (
              <NavLink
                key={target}
                to={target}
                active={active}
                onNavigate={onNavigate}
                className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all ${
                  active
                    ? 'bg-slate-950 font-semibold text-white shadow-lg shadow-slate-900/15'
                    : 'font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-50'
                }`}
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                    active
                      ? 'bg-gradient-to-br from-blue-500 to-emerald-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-white dark:group-hover:bg-slate-800 group-hover:text-slate-800 dark:group-hover:text-slate-100'
                  }`}
                >
                  <Icon width={18} height={18} />
                </span>
                {label}
              </NavLink>
            )
          })}
        </nav>

        <div className="relative mx-4 mt-4 overflow-hidden rounded-2xl bg-slate-950 p-4 text-white">
          <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-emerald-500/40 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 -left-6 h-28 w-28 rounded-full bg-blue-600/40 blur-2xl" />
          <div className="relative">
            <ShieldIcon className="text-emerald-300" />
            <p className="mt-2 text-sm font-semibold leading-snug">Get paid from anywhere on Fiber</p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">Share your pay link. No Zitere account needed to pay you.</p>
            <button
              type="button"
              onClick={() => onNavigate('receive')}
              className="mt-3 rounded-lg bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-950 dark:text-slate-50 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            >
              Request money
            </button>
          </div>
        </div>

        <div className="m-4 flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-3">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            title="Profile & settings"
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-emerald-500 text-xs font-bold text-white">
              {initialsOf(user?.fullName, email)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-100">{user?.fullName || name}</span>
              <span className="block truncate text-xs text-slate-400 dark:text-slate-500">{user?.username ? `@${user.username}` : email}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 dark:text-slate-500 hover:bg-slate-200 dark:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <LogoutIcon />
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 px-4 py-3.5 backdrop-blur-xl sm:px-8 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <img src={`${BASE}favicon.svg`} alt="" className="h-8 w-8 lg:hidden" />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight sm:text-xl">
                {page ? page.title : `Hi, ${name} 👋`}
              </h1>
              <p className="hidden truncate text-sm text-slate-500 dark:text-slate-400 sm:block">
                {page ? page.subtitle : 'Hold dollars, send on Fiber and cash out to naira'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-blue-700 sm:inline-flex">
              <SwapIcon width={14} height={14} />
              $1 = ₦{ngnPerUsd.toLocaleString('en-NG')}
              {rateIsDemo ? <span className="text-slate-400 dark:text-slate-500">(fallback)</span> : <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" title="Live rate" />}
            </span>
            <ThemeToggle />
            <ProfileMenu user={user} email={email} fiberId={fiberId} onNavigate={onNavigate} onSignOut={onSignOut} />
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-32 pt-5 sm:px-8 sm:pt-7 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Floating tab bar (phones and tablets), Add money raised in the middle */}
      <nav className="pb-safe fixed inset-x-3 bottom-3 z-20 lg:hidden">
        <div className="grid grid-cols-5 items-end rounded-2xl border border-white/10 bg-slate-950/95 px-1 pt-1.5 shadow-2xl shadow-slate-950/40 backdrop-blur-xl">
          {MOBILE_NAV.map((target) => {
            const item = NAV.find((n) => n.screen === target)!
            const Icon = item.icon
            const active = screen === target
            if (target === 'add-money') {
              return (
                <NavLink
                  key={target}
                  to={target}
                  active={active}
                  onNavigate={onNavigate}
                  aria-label="Add money"
                  className="flex flex-col items-center pb-1.5"
                >
                  <span className="-mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-emerald-500 text-white shadow-xl shadow-blue-600/40 ring-4 ring-slate-50 transition-transform active:scale-95">
                    <Icon width={26} height={26} />
                  </span>
                  <span className={`mt-1 text-[10px] font-semibold ${active ? 'text-white' : 'text-slate-400 dark:text-slate-500'}`}>Add</span>
                </NavLink>
              )
            }
            return (
              <NavLink
                key={target}
                to={target}
                active={active}
                onNavigate={onNavigate}
                className={`flex flex-col items-center gap-1 pb-1.5 pt-1 text-[10px] font-semibold transition-colors ${
                  active ? 'text-white' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                <span className={`flex h-8 w-12 items-center justify-center rounded-full ${active ? 'bg-white dark:bg-slate-900/15' : ''}`}>
                  <Icon width={20} height={20} />
                </span>
                {target === 'wallet' ? 'Home' : target === 'transactions' ? 'Activity' : item.label}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
