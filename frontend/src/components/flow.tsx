import type { ReactNode } from 'react'

/** "Back to dashboard" link that sits above the full-width action screens. */
export function BackLink({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mb-4 inline-flex items-center gap-1.5 rounded-full px-1 text-sm font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-50 disabled:opacity-50"
    >
      <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 6l-6 6 6 6" />
      </svg>
      Back to dashboard
    </button>
  )
}

/** Vertical stepper; steps before `active` are done, `active` pulses. -1 = idle. */
export function Steps({
  steps,
  active,
}: {
  steps: { title: string; detail: string; icon: ReactNode }[]
  active: number
}) {
  return (
    <ol className="mt-4">
      {steps.map((s, i) => {
        const done = active > i
        const now = active === i
        return (
          <li key={s.title} className="relative flex gap-3 pb-5 last:pb-0">
            {i < steps.length - 1 ? (
              <span
                className={`absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5 rounded-full transition-colors duration-500 ${
                  done ? 'bg-emerald-400' : 'bg-slate-100 dark:bg-slate-800'
                }`}
              />
            ) : null}
            <span
              className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-300 ${
                done
                  ? 'bg-emerald-500 text-white'
                  : now
                    ? 'bg-gradient-to-br from-blue-500 to-emerald-500 text-white shadow-lg shadow-blue-500/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {now ? <span className="absolute inset-0 animate-ping rounded-xl bg-blue-400/40" /> : null}
              {done ? (
                <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              ) : (
                s.icon
              )}
            </span>
            <div className="pt-0.5">
              <p className={`text-sm font-semibold ${now ? 'text-blue-700' : 'text-slate-900 dark:text-slate-50'}`}>{s.title}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{s.detail}</p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
