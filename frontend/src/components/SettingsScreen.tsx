import { useState, type ReactNode } from 'react'
import { payLink } from '../api'
import { notify } from '../notify'
import { HIDE_KEY, initialsOf } from '../profile'
import { readTheme, setTheme, type ThemeMode } from '../theme'
import ProfileForm from './ProfileForm'
import { BackLink } from './flow'
import { BoltIcon, CopyIcon, EyeOffIcon, LinkIcon, LogoutIcon, ShieldIcon, SwapIcon, UserIcon } from './icons'
import type { FiberAsset, SetStatus, User } from '../types'

interface SettingsScreenProps {
  user: User | null
  email: string
  fiberId: string
  asset: FiberAsset | null
  ngnPerUsd: number
  rateIsDemo: boolean
  onSaved: (user: User) => void
  onSignOut: () => void
  onBack: () => void
  setStatus: SetStatus
}

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-sm font-bold">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{icon}</span>
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function CopyRow({ label, value, display, onCopy }: { label: string; value: string; display?: string; onCopy: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-slate-50 dark:bg-slate-950 px-3.5 py-3 ring-1 ring-slate-100 dark:ring-slate-800">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">{label}</p>
        <p className="truncate font-mono text-sm font-semibold text-slate-800 dark:text-slate-100">{display ?? value}</p>
      </div>
      <button
        type="button"
        onClick={onCopy}
        disabled={!value}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 ring-1 ring-slate-200 dark:ring-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
      >
        <CopyIcon width={15} height={15} />
        Copy
      </button>
    </div>
  )
}

function Toggle({ on, onChange, label, detail }: { on: boolean; onChange: (on: boolean) => void; label: string; detail: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 text-left">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">{detail}</p>
      </div>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white dark:bg-slate-900 shadow transition-all ${on ? 'left-6' : 'left-1'}`} />
      </span>
    </button>
  )
}

export default function SettingsScreen({
  user,
  email,
  fiberId,
  asset,
  ngnPerUsd,
  rateIsDemo,
  onSaved,
  onSignOut,
  onBack,
  setStatus,
}: SettingsScreenProps) {
  const [hideBalance, setHideBalance] = useState(() => localStorage.getItem(HIDE_KEY) === '1')
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => readTheme())
  // Remount the form after a save so "changed" resets to the saved values.
  const [formKey, setFormKey] = useState(0)
  const link = fiberId ? payLink(fiberId) : ''
  const since = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
    : null

  async function copy(what: string, value: string) {
    await navigator.clipboard.writeText(value)
    notify.copied(what, value)
  }

  return (
    <div className="mx-auto max-w-5xl">
      <BackLink onClick={onBack} />

      {/* Profile hero */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 p-5 text-white shadow-2xl shadow-slate-900/20 sm:p-8">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-emerald-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-16 h-80 w-80 rounded-full bg-blue-600/35 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-500 to-emerald-500 text-2xl font-black shadow-xl shadow-blue-600/30 ring-4 ring-white/10 sm:h-24 sm:w-24 sm:text-3xl">
            {initialsOf(user?.fullName, email)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-2xl font-extrabold tracking-tight sm:text-3xl">{user?.fullName || 'Your profile'}</p>
            <p className="mt-0.5 truncate text-base font-semibold text-emerald-300">{user?.username ? `@${user.username}` : 'No username yet'}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-white dark:bg-slate-900/10 px-3 py-1 text-slate-200 ring-1 ring-white/15">{email}</span>
              {fiberId ? (
                <button
                  type="button"
                  onClick={() => void copy('Zitere ID', fiberId)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-slate-900/10 px-3 py-1 font-mono text-slate-200 ring-1 ring-white/15 hover:bg-white/20"
                >
                  {fiberId}
                  <CopyIcon width={13} height={13} />
                </button>
              ) : null}
              {since ? <span className="rounded-full bg-white dark:bg-slate-900/5 px-3 py-1 text-slate-400 dark:text-slate-500 ring-1 ring-white/10">Member since {since}</span> : null}
            </div>
          </div>
        </div>
      </section>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <Section title="Personal details" icon={<UserIcon width={18} height={18} />}>
            <ProfileForm
              key={formKey}
              user={user}
              submitLabel="Save changes"
              setStatus={setStatus}
              onSaved={(saved) => {
                onSaved(saved)
                setFormKey((k) => k + 1)
                notify.success('Profile updated', `@${saved.username}`)
              }}
            >
              <label className="mt-4 block text-xs font-semibold text-slate-600 dark:text-slate-300" htmlFor="profile-email">
                Email
              </label>
              <input
                id="profile-email"
                value={email}
                readOnly
                className="mt-1.5 w-full cursor-not-allowed rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-4 py-3.5 text-base text-slate-500 dark:text-slate-400 outline-none"
              />
              <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">You sign in with this email. It can't be changed yet.</p>
            </ProfileForm>
          </Section>

          <Section title="Your Fiber identity" icon={<BoltIcon width={18} height={18} />}>
            <p className="-mt-1 mb-3 text-sm text-slate-500 dark:text-slate-400">Anyone on Fiber Network can pay you with these. No Zitere account needed.</p>
            <div className="space-y-2.5">
              <CopyRow label="Zitere ID" value={fiberId} onCopy={() => void copy('Zitere ID', fiberId)} />
              <CopyRow
                label="Pay link"
                value={link}
                display={link.replace(/^https?:\/\//, '')}
                onCopy={() => void copy('Pay link', link)}
              />
            </div>
            {link ? (
              <a
                href={link}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
              >
                <LinkIcon width={16} height={16} />
                Open my pay page
              </a>
            ) : null}
          </Section>
        </div>

        <div className="space-y-5 lg:col-span-2">

          <Section title="Appearance" icon={<EyeOffIcon width={18} height={18} />}>
            <p className="mb-3 text-sm text-slate-500 dark:text-slate-400">Choose how Zitere looks on this device.</p>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'light', label: 'Light' },
                { id: 'dark', label: 'Dark' },
                { id: 'system', label: 'System' },
              ] as const).map((opt) => {
                const on = themeMode === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setThemeMode(opt.id)
                      setTheme(opt.id)
                    }}
                    className={`rounded-2xl px-3 py-3 text-sm font-semibold ring-1 transition ${
                      on
                        ? 'bg-slate-950 text-white ring-slate-950 dark:bg-white dark:text-slate-950 dark:ring-white'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 ring-slate-200 dark:ring-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </Section>

          <Section title="Preferences" icon={<EyeOffIcon width={18} height={18} />}>
            <Toggle
              on={hideBalance}
              onChange={(on) => {
                setHideBalance(on)
                localStorage.setItem(HIDE_KEY, on ? '1' : '0')
              }}
              label="Hide balance"
              detail="Mask your balance on the dashboard"
            />
          </Section>

          <Section title="Network" icon={<SwapIcon width={18} height={18} />}>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Fiber network</dt>
                <dd className="inline-flex items-center gap-1.5 font-semibold capitalize">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {asset?.network ?? 'connecting'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Dollar asset</dt>
                <dd className="font-semibold">{asset?.name ?? '-'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Naira rate</dt>
                <dd className="font-semibold tabular-nums">
                  ₦{ngnPerUsd.toLocaleString('en-NG')} / $1{' '}
                  <span className={rateIsDemo ? 'text-amber-600' : 'text-emerald-600'}>{rateIsDemo ? '(fallback)' : '(live)'}</span>
                </dd>
              </div>
            </dl>
            <p className="mt-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-100">
              Demo on Fiber testnet: OPay top-ups and bank cash-outs are simulated.
            </p>
          </Section>

          <Section title="Account" icon={<ShieldIcon width={18} height={18} />}>
            <p className="-mt-1 text-sm text-slate-500 dark:text-slate-400">Signed in on this device with a one-time email code.</p>
            <button
              type="button"
              onClick={onSignOut}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm font-bold text-rose-700 hover:bg-rose-100"
            >
              <LogoutIcon width={18} height={18} />
              Sign out
            </button>
          </Section>
        </div>
      </div>
    </div>
  )
}
