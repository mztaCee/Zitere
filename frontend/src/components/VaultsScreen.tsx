import { useEffect, useState, type FormEvent } from 'react'
import { createVault, depositVault, withdrawVault } from '../api'
import { MAX_USD, ngnText, parseUsd, usdText } from '../amount'
import { notify } from '../notify'
import { BackLink } from './flow'
import { LockIcon, PlusIcon, VaultIcon } from './icons'
import { AmountInput, Chip, FieldLabel, GlowButton, GlowPanel } from './panels'
import type { Vault, VaultsScreenProps } from '../types'

const NAMES = ['Rent', 'School fees', 'Travel', 'Emergency']
const DAY = 86_400_000
const LOCKS = [
  { id: 'none', label: 'No lock', days: 0 },
  { id: 'week', label: '1 week', days: 7 },
  { id: 'month', label: '30 days', days: 30 },
  { id: 'quarter', label: '90 days', days: 90 },
  { id: 'custom', label: 'Pick a date', days: 0 },
] as const
type Lock = (typeof LOCKS)[number]['id']

const CARD_TONES = [
  'from-indigo-500 to-violet-700',
  'from-blue-500 to-cyan-600',
  'from-emerald-500 to-teal-700',
  'from-amber-500 to-orange-600',
]

const dateText = (t: number) =>
  new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** "12 days", "5 hours" or "3 min", rounded up. */
function timeLeft(ms: number) {
  if (ms > DAY) {
    const d = Math.ceil(ms / DAY)
    return `${d} days`
  }
  if (ms > 3_600_000) return `${Math.ceil(ms / 3_600_000)} hours`
  return `${Math.max(1, Math.ceil(ms / 60_000))} min`
}

export default function VaultsScreen({ balanceUSD, vaults, ngnPerUsd, onChanged, onBack, setStatus }: VaultsScreenProps) {
  const [name, setName] = useState('')
  const [lock, setLock] = useState<Lock>('none')
  const [customDate, setCustomDate] = useState('')
  const [creating, setCreating] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  // Keeps countdowns moving and unlocks cards on time.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(id)
  }, [])

  const isLocked = (v: Vault) => Boolean(v.unlockAt && Date.parse(v.unlockAt) > now)
  const total = vaults.reduce((s, v) => s + v.balanceUSD, 0)
  const locked = vaults.filter(isLocked)
  const lockedUSD = locked.reduce((s, v) => s + v.balanceUSD, 0)
  const nextUnlock = locked.length ? Math.min(...locked.map((v) => Date.parse(v.unlockAt!))) : null

  async function create(e: FormEvent) {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return setStatus('Give the vault a name')
    const days = LOCKS.find((l) => l.id === lock)!.days
    // The date input has no time zone: new Date() reads it as the user's local time.
    const unlock = lock === 'custom' ? new Date(customDate) : days ? new Date(Date.now() + days * DAY) : null
    if (unlock && !(unlock.getTime() > Date.now())) return setStatus('Pick an unlock date in the future')

    setCreating(true)
    try {
      const res = await createVault(clean, unlock?.toISOString())
      if (!res.success) return setStatus(res.message)
      setName('')
      setLock('none')
      setCustomDate('')
      onChanged(balanceUSD, res.vaults)
      notify.success('Vault created', `${clean} is ready for its first deposit`)
    } catch {
      setStatus('Could not reach server')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <BackLink onClick={onBack} disabled={creating} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <GlowPanel className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Total saved</p>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white dark:bg-slate-900/10 text-emerald-300 ring-1 ring-white/15">
              <VaultIcon />
            </span>
          </div>
          <p className="mt-3 truncate text-5xl font-extrabold tabular-nums tracking-tight">{usdText(total)}</p>
          <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">≈ {ngnText(total * ngnPerUsd)}</p>
          <dl className="mt-6 space-y-2 rounded-2xl bg-white dark:bg-slate-900/5 p-4 text-sm ring-1 ring-white/10">
            <div className="flex justify-between">
              <dt className="text-slate-400 dark:text-slate-500">Locked now</dt>
              <dd className="font-semibold tabular-nums">{usdText(lockedUSD)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400 dark:text-slate-500">Next unlock</dt>
              <dd className="font-semibold">{nextUnlock ? `in ${timeLeft(nextUnlock - now)}` : 'None'}</dd>
            </div>
            <div className="flex justify-between border-t border-dashed border-white/10 pt-2">
              <dt className="text-slate-400 dark:text-slate-500">Left to spend</dt>
              <dd className="font-bold tabular-nums">{usdText(balanceUSD)}</dd>
            </div>
          </dl>
        </GlowPanel>

        <form onSubmit={create} className="flex flex-col rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-7 lg:col-span-3">
          <FieldLabel>What are you saving for?</FieldLabel>
          <input
            type="text"
            aria-label="Vault name"
            placeholder="Vault name"
            value={name}
            maxLength={40}
            disabled={creating}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-2xl bg-slate-50 dark:bg-slate-950 px-4 py-3.5 text-lg font-semibold outline-none ring-1 ring-slate-200 dark:ring-slate-700 transition-all placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500"
          />
          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
            {NAMES.map((n) => (
              <Chip key={n} active={name === n} disabled={creating} onClick={() => setName(n)}>
                {n}
              </Chip>
            ))}
          </div>

          <div className="mt-6">
            <FieldLabel>Lock it until</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {LOCKS.map((l) => (
                <Chip key={l.id} active={lock === l.id} disabled={creating} onClick={() => setLock(l.id)}>
                  {l.label}
                </Chip>
              ))}
            </div>
            {lock === 'custom' ? (
              <input
                type="datetime-local"
                aria-label="Unlock date"
                value={customDate}
                disabled={creating}
                onChange={(e) => setCustomDate(e.target.value)}
                className="mt-3 w-full rounded-2xl bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm font-semibold outline-none ring-1 ring-slate-200 dark:ring-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500"
              />
            ) : null}
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              {lock === 'none'
                ? 'You can withdraw at any time.'
                : 'You can add money at any time, but nobody can withdraw before the unlock date. It cannot be changed later.'}
            </p>
          </div>

          <div className="mt-auto pt-6">
            <GlowButton type="submit" busy={creating} disabled={creating || !name.trim() || (lock === 'custom' && !customDate)}>
              <PlusIcon />
              {creating ? 'Creating…' : 'Create vault'}
            </GlowButton>
          </div>
        </form>
      </div>

      <h2 className="mb-3 mt-8 text-base font-bold">Your vaults</h2>
      {vaults.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-6 py-10 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-700 text-white shadow-lg shadow-violet-500/30">
            <VaultIcon width={26} height={26} />
          </span>
          <p className="mt-4 font-semibold">No vaults yet</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Name one above, then move dollars into it.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
          {vaults.map((v, i) => (
            <VaultCard
              key={v.id}
              vault={v}
              tone={CARD_TONES[i % CARD_TONES.length]}
              now={now}
              locked={isLocked(v)}
              balanceUSD={balanceUSD}
              ngnPerUsd={ngnPerUsd}
              onChanged={onChanged}
              setStatus={setStatus}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

function VaultCard({
  vault,
  tone,
  now,
  locked,
  balanceUSD,
  ngnPerUsd,
  onChanged,
  setStatus,
}: {
  vault: Vault
  tone: string
  now: number
  locked: boolean
} & Pick<VaultsScreenProps, 'balanceUSD' | 'ngnPerUsd' | 'onChanged' | 'setStatus'>) {
  const [mode, setMode] = useState<'deposit' | 'withdraw' | null>(null)
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)

  const usd = parseUsd(amount)
  const limit = Math.min(MAX_USD, mode === 'withdraw' ? vault.balanceUSD : balanceUSD)
  const tooMuch = usd > limit
  const unlockAt = vault.unlockAt ? Date.parse(vault.unlockAt) : null
  const start = Date.parse(vault.createdAt)
  const progress = unlockAt ? Math.min(100, Math.max(3, ((now - start) / (unlockAt - start)) * 100)) : 0

  function open(next: 'deposit' | 'withdraw') {
    setMode(mode === next ? null : next)
    setAmount('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!mode || !usd || tooMuch) return
    setBusy(true)
    try {
      const res = mode === 'deposit' ? await depositVault(vault.id, usd) : await withdrawVault(vault.id, usd)
      if (!res.success) return setStatus(res.message)
      onChanged(res.balanceUSD, res.vaults)
      notify.success(mode === 'deposit' ? `Added to ${vault.name}` : `Withdrawn from ${vault.name}`, usdText(usd))
      setAmount('')
      setMode(null)
    } catch {
      setStatus('Could not reach server')
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-col rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 transition-shadow hover:shadow-lg hover:shadow-slate-200/60 sm:p-6">
      <div className="flex items-center gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white ${tone}`}>
          {locked ? <LockIcon /> : <VaultIcon />}
        </span>
        <p className="min-w-0 flex-1 truncate font-bold">{vault.name}</p>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
            locked ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 ring-1 ring-amber-200' : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 ring-1 ring-emerald-200'
          }`}
        >
          {locked && unlockAt ? `${timeLeft(unlockAt - now)} left` : unlockAt ? 'Unlocked' : 'Open'}
        </span>
      </div>

      <p className="mt-4 text-3xl font-extrabold tabular-nums tracking-tight">{usdText(vault.balanceUSD)}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400">≈ {ngnText(vault.balanceUSD * ngnPerUsd)}</p>

      {unlockAt ? (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className={`h-full rounded-full bg-gradient-to-r ${locked ? tone : 'from-emerald-400 to-emerald-500'}`} style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {locked ? 'Unlocks' : 'Unlocked'} {dateText(unlockAt)}
          </p>
        </div>
      ) : null}

      <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
        <button
          type="button"
          aria-expanded={mode === 'deposit'}
          disabled={busy}
          onClick={() => open('deposit')}
          className={`rounded-xl py-2.5 text-sm font-semibold transition-colors ${
            mode === 'deposit' ? 'bg-slate-950 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:bg-slate-700'
          }`}
        >
          Add money
        </button>
        <button
          type="button"
          aria-expanded={mode === 'withdraw'}
          disabled={busy || locked || vault.balanceUSD <= 0}
          onClick={() => open('withdraw')}
          className={`rounded-xl py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:text-slate-400 dark:disabled:text-slate-500 disabled:hover:bg-slate-100 dark:hover:bg-slate-800 ${
            mode === 'withdraw' ? 'bg-slate-950 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:bg-slate-700'
          }`}
        >
          {locked ? 'Locked' : 'Withdraw'}
        </button>
      </div>

      {mode ? (
        <form onSubmit={submit} className="mt-3 animate-[pop_.2s_ease-out] rounded-2xl bg-slate-50 dark:bg-slate-950 p-3">
          <AmountInput compact label={`Amount for ${vault.name}`} value={amount} onChange={setAmount} disabled={busy} bad={tooMuch}>
            <button
              type="button"
              onClick={() => setAmount(limit.toFixed(2))}
              className="rounded-lg bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
            >
              MAX
            </button>
          </AmountInput>
          <p className={`mt-2 px-1 text-xs ${tooMuch ? 'font-semibold text-rose-600' : 'text-slate-500 dark:text-slate-400'}`}>
            {tooMuch
              ? `The most you can move now is ${usdText(limit)}`
              : mode === 'deposit' && locked
                ? `This will be locked with the rest of the vault`
                : `${usdText(mode === 'deposit' ? balanceUSD : vault.balanceUSD)} available`}
          </p>
          <button
            type="submit"
            disabled={busy || !usd || tooMuch}
            className="mt-2 w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 dark:disabled:bg-slate-700 disabled:text-slate-500 dark:disabled:text-slate-400"
          >
            {busy ? 'Moving…' : `${mode === 'deposit' ? 'Add' : 'Withdraw'}${usd ? ` ${usdText(usd)}` : ''}`}
          </button>
        </form>
      ) : null}
    </li>
  )
}
