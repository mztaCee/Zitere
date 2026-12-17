import { useEffect, useRef, useState, type ReactNode } from 'react'
import { payLink } from '../api'
import { notify } from '../notify'
import { initialsOf } from '../profile'
import { ChevronDownIcon, CopyIcon, LinkIcon, ListIcon, LogoutIcon, UserIcon } from './icons'
import type { Route } from '../routes'
import type { User } from '../types'

interface ProfileMenuProps {
  user: User | null
  email: string
  fiberId: string
  onNavigate: (screen: Route) => void
  onSignOut: () => void
}

function Item({ icon, label, detail, onClick, danger }: { icon: ReactNode; label: string; detail?: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors ${
        danger ? 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
      }`}
    >
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${danger ? 'bg-rose-50 dark:bg-rose-950/40' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {detail ? <span className="block truncate text-xs text-slate-400 dark:text-slate-500">{detail}</span> : null}
      </span>
    </button>
  )
}

/** Avatar button in the top bar with the user's profile, shortcuts and sign out. */
export default function ProfileMenu({ user, email, fiberId, onNavigate, onSignOut }: ProfileMenuProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function go(screen: Route) {
    setOpen(false)
    onNavigate(screen)
  }

  async function copy(what: string, value: string) {
    await navigator.clipboard.writeText(value)
    notify.copied(what, value)
  }

  const initials = initialsOf(user?.fullName, email)
  const name = user?.fullName || email

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-2 rounded-full p-0.5 pr-0.5 transition-all sm:pr-2.5 ${
          open ? 'bg-slate-100 dark:bg-slate-800 ring-1 ring-slate-200 dark:ring-slate-700' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-emerald-500 text-xs font-bold text-white ring-2 ring-white">
          {initials}
        </span>
        <span className="hidden max-w-36 text-left sm:block">
          <span className="block truncate text-sm font-semibold leading-tight text-slate-900 dark:text-slate-50">{user?.fullName?.split(' ')[0] || 'Account'}</span>
          {user?.username ? <span className="block truncate text-[11px] leading-tight text-slate-500 dark:text-slate-400">@{user.username}</span> : null}
        </span>
        <ChevronDownIcon width={16} height={16} className={`hidden text-slate-400 dark:text-slate-500 transition-transform sm:block ${open ? 'rotate-180' : ''}`} />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-[min(20rem,calc(100vw-2rem))] origin-top-right animate-[pop_.15s_ease-out] overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl shadow-slate-900/15"
        >
          {/* Profile card */}
          <div className="relative overflow-hidden bg-slate-950 p-4 text-white">
            <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-500/40 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-blue-600/40 blur-2xl" />
            <div className="relative flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-emerald-500 text-base font-black">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-bold">{name}</p>
                {user?.username ? <p className="truncate text-sm text-emerald-300">@{user.username}</p> : null}
                {user?.fullName ? <p className="truncate text-xs text-slate-400 dark:text-slate-500">{email}</p> : null}
              </div>
            </div>
            {fiberId ? (
              <button
                type="button"
                onClick={() => void copy('Zitere ID', fiberId)}
                className="relative mt-3 flex w-full items-center justify-between rounded-xl bg-white dark:bg-slate-900/10 px-3 py-2 text-left ring-1 ring-white/15 hover:bg-white dark:bg-slate-900/15"
              >
                <span>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Zitere ID</span>
                  <span className="block font-mono text-sm font-semibold">{fiberId}</span>
                </span>
                <CopyIcon width={16} height={16} className="text-slate-300" />
              </button>
            ) : null}
          </div>

          <div className="p-2">
            <Item icon={<UserIcon width={17} height={17} />} label="Profile & settings" detail="Name, username, preferences" onClick={() => go('settings')} />
            <Item icon={<ListIcon width={17} height={17} />} label="Transactions" onClick={() => go('transactions')} />
            {fiberId ? (
              <Item
                icon={<LinkIcon width={17} height={17} />}
                label="Copy pay link"
                detail="Anyone on Fiber can pay you"
                onClick={() => {
                  setOpen(false)
                  void copy('Pay link', payLink(fiberId))
                }}
              />
            ) : null}
            <div className="my-1.5 h-px bg-slate-100 dark:bg-slate-800" />
            <Item
              icon={<LogoutIcon width={17} height={17} />}
              label="Sign out"
              danger
              onClick={() => {
                setOpen(false)
                onSignOut()
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}
