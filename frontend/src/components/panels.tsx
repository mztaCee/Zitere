import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cleanAmount } from '../amount'
import { cleanRecipient, idBody, type Recipient } from '../recipients'

/** Dark card with the blue and green glow used for the main figure on each money screen. */
export function GlowPanel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-3xl bg-slate-950 p-5 text-white shadow-2xl shadow-slate-900/25 sm:p-6 ${className}`}>
      <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue-600/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-emerald-500/25 blur-3xl" />
      <div className="relative">{children}</div>
    </div>
  )
}

export function GlowButton({
  busy,
  children,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return (
    <button
      {...props}
      className={`group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400 px-5 py-4 text-base font-bold text-white shadow-xl shadow-blue-600/30 transition-all disabled:cursor-not-allowed disabled:from-slate-800 disabled:via-slate-800 disabled:to-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:shadow-none ${className}`}
    >
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-enabled:group-hover:translate-x-full" />
      {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : null}
      {children}
    </button>
  )
}

export function FieldLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-3">
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{children}</span>
      {aside ? <span className="text-xs text-slate-500 dark:text-slate-400">{aside}</span> : null}
    </div>
  )
}

/** Small selectable pill for suggestions and presets. */
export function Chip({ active, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      {...props}
      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all disabled:opacity-50 ${
        active ? 'bg-slate-950 text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:bg-slate-700'
      }`}
    />
  )
}

const AVATARS = [
  'from-emerald-400 to-teal-600',
  'from-blue-500 to-indigo-600',
  'from-amber-400 to-orange-600',
  'from-fuchsia-500 to-purple-700',
  'from-cyan-400 to-blue-600',
]

/** Two letters on a colour that stays the same for the same ID. */
export function IdAvatar({ id, name, className = 'h-11 w-11 rounded-2xl text-sm' }: { id: string; name?: string; className?: string }) {
  const letters = name
    ? name
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
    : idBody(id).slice(0, 2)
  const tone = id ? AVATARS[[...idBody(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % AVATARS.length] : 'from-slate-300 to-slate-400'
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center bg-gradient-to-br font-black uppercase text-white ${tone} ${className}`}>
      {letters || '?'}
    </span>
  )
}

/** Recipient input: @username or ztr_ ID. The ring colour follows the lookup. */
export function IdInput({
  value,
  onChange,
  disabled,
  bad,
  good,
  label,
  compact,
}: {
  value: string
  onChange: (body: string) => void
  disabled?: boolean
  bad?: boolean
  good?: boolean
  label: string
  compact?: boolean
}) {
  return (
    <label
      className={`flex min-w-0 items-center rounded-2xl bg-slate-50 dark:bg-slate-950 ring-1 transition-all focus-within:bg-white dark:bg-slate-900 focus-within:ring-2 ${
        bad ? 'ring-rose-300 focus-within:ring-rose-400' : good ? 'ring-emerald-300 focus-within:ring-emerald-400' : 'ring-slate-200 dark:ring-slate-700 focus-within:ring-blue-500'
      }`}
    >
      <input
        aria-label={label}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="@username or ztr_ ID"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(cleanRecipient(e.target.value))}
        className={`w-full min-w-0 bg-transparent px-4 font-mono font-semibold outline-none placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500 disabled:text-slate-500 dark:disabled:text-slate-400 ${
          compact ? 'py-2.5 text-sm' : 'py-4 text-lg'
        }`}
      />
    </label>
  )
}

export function AmountInput({
  value,
  onChange,
  disabled,
  bad,
  label,
  compact,
  children,
}: {
  value: string
  onChange: (v: string) => void
  disabled?: boolean
  bad?: boolean
  label: string
  compact?: boolean
  children?: ReactNode
}) {
  return (
    <label
      className={`flex min-w-0 items-center gap-1 rounded-2xl bg-slate-50 dark:bg-slate-950 ring-1 transition-all focus-within:bg-white dark:bg-slate-900 focus-within:ring-2 ${
        bad ? 'ring-rose-300 focus-within:ring-rose-400' : 'ring-slate-200 dark:ring-slate-700 focus-within:ring-blue-500'
      } ${compact ? 'px-3 py-2.5' : 'px-4 py-3'}`}
    >
      <span className={`font-bold text-slate-400 dark:text-slate-500 ${compact ? 'text-sm' : 'text-3xl'}`}>$</span>
      <input
        aria-label={label}
        inputMode="decimal"
        placeholder="0.00"
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const v = cleanAmount(e.target.value)
          if (v !== null) onChange(v)
        }}
        className={`w-full min-w-0 bg-transparent font-extrabold tabular-nums tracking-tight outline-none placeholder:text-slate-300 disabled:text-slate-500 dark:disabled:text-slate-400 ${
          compact ? 'text-sm' : 'text-4xl'
        }`}
      />
      {children}
    </label>
  )
}

/** One line under an ID field saying who it belongs to. */
export function RecipientLine({ recipient, self, hint }: { recipient: Recipient; self?: boolean; hint?: string }) {
  if (self) return <span className="text-rose-600">That is your own ID</span>
  if (recipient.state === 'checking') return <span className="text-slate-500 dark:text-slate-400">Looking them up…</span>
  if (recipient.state === 'missing') return <span className="text-rose-600">No Zitere user found. Check the ID or @username</span>
  if (recipient.state === 'found')
    return (
      <span className="text-emerald-700">
        ✓ {recipient.name || 'Zitere user'}
        {recipient.username ? ` · @${recipient.username}` : ` · ${recipient.fiberId}`}
      </span>
    )
  return <span className="text-slate-500 dark:text-slate-400">{hint}</span>
}
