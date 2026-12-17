import toast, { Toaster, type Toast } from 'react-hot-toast'
import type { ReactNode } from 'react'

type Tone = 'success' | 'received' | 'sent' | 'copied' | 'error' | 'info' | 'loading'

const TONE: Record<Tone, { tile: string; icon: ReactNode }> = {
  received: {
    tile: 'bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-emerald-500/40',
    icon: <path d="M17 7 7 17M16 17H7V8" />,
  },
  sent: {
    tile: 'bg-gradient-to-br from-blue-400 to-blue-600 shadow-blue-500/40',
    icon: <path d="M7 17 17 7M8 7h9v9" />,
  },
  success: {
    tile: 'bg-gradient-to-br from-emerald-400 to-teal-600 shadow-emerald-500/40',
    icon: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  },
  copied: {
    tile: 'bg-gradient-to-br from-violet-400 to-indigo-600 shadow-indigo-500/40',
    icon: (
      <>
        <rect x="9" y="9" width="11" height="11" rx="2" />
        <path d="M5 15V5a1 1 0 0 1 1-1h10" />
      </>
    ),
  },
  error: {
    tile: 'bg-gradient-to-br from-rose-400 to-rose-600 shadow-rose-500/40',
    icon: <path d="M12 7.5v5.5M12 16.5h.01" />,
  },
  info: {
    tile: 'bg-gradient-to-br from-slate-500 to-slate-700 shadow-slate-500/30',
    icon: <path d="M12 11v5.5M12 7.5h.01" />,
  },
  loading: {
    tile: 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/40',
    icon: <path d="M12 3a9 9 0 1 0 9 9" className="origin-center animate-spin" />,
  },
}

function ToastCard({ t, tone, title, detail }: Readonly<{ t: Toast; tone: Tone; title: string; detail?: string }>) {
  const { tile, icon } = TONE[tone]
  return (
    <div
      role="status"
      className={`pointer-events-auto flex w-[min(92vw,380px)] items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/95 p-3 pr-4 text-white shadow-2xl shadow-slate-950/30 ring-1 ring-black/5 backdrop-blur transition-all duration-300 ${
        t.visible ? 'translate-y-0 scale-100 opacity-100' : '-translate-y-2 scale-95 opacity-0'
      }`}
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-lg ${tile}`}>
        <svg
          viewBox="0 0 24 24"
          width={20}
          height={20}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {icon}
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{title}</p>
        {detail ? <p className="truncate text-xs text-slate-400 dark:text-slate-500">{detail}</p> : null}
      </div>
      {tone !== 'loading' ? (
        <button
          type="button"
          onClick={() => toast.dismiss(t.id)}
          aria-label="Dismiss"
          className="rounded-lg p-1 text-slate-500 dark:text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      ) : null}
    </div>
  )
}

/** Progress and result toasts share one id so "Sending..." turns into its outcome. */
const STATUS_ID = 'zitere-status'

function show(tone: Tone, title: string, detail?: string, opts: { id?: string; duration?: number } = {}) {
  return toast.custom((t) => <ToastCard t={t} tone={tone} title={title} detail={detail} />, {
    duration: tone === 'loading' ? Infinity : tone === 'error' ? 5000 : 3500,
    ...opts,
  })
}

const usd = (n: number) => `$${n.toFixed(2)}`

export const notify = {
  copied: (what: string, value?: string) => show('copied', `${what} copied`, value),
  received: (amountUSD: number, from?: string) =>
    show('received', `You received ${usd(amountUSD)}`, from ? `From ${from}` : 'Paid over Fiber Network', {
      duration: 6000,
    }),
  sent: (amountUSD: number, to?: string) =>
    show('sent', `${usd(amountUSD)} sent`, to ? `To ${to}` : undefined, { id: STATUS_ID }),
  success: (title: string, detail?: string) => show('success', title, detail, { id: STATUS_ID }),
  error: (title: string, detail?: string) => show('error', title, detail, { id: STATUS_ID }),
  info: (title: string, detail?: string) => show('info', title, detail, { id: STATUS_ID }),
  loading: (title: string) => show('loading', title, undefined, { id: STATUS_ID }),
  clear: () => toast.dismiss(STATUS_ID),
}

const ERROR = /could not|cannot|can't|not enough|failed|wrong|too many|expired|invalid|enter |no code|wait |sign in again|not found|must /i
const PROGRESS = /(\.\.\.|…)$/

/**
 * Drop-in for the old status line: progress messages become a spinner toast,
 * problems become an error toast, everything else a success toast.
 */
export function statusToast(message: string) {
  if (!message) return notify.clear()
  if (PROGRESS.test(message)) return notify.loading(message)
  if (/ copied$/i.test(message)) return notify.copied(message.replace(/ copied$/i, ''))
  if (ERROR.test(message)) return notify.error(message)
  return notify.success(message)
}

export function ZitereToaster() {
  return <Toaster position="top-center" gutter={10} containerStyle={{ top: 'max(16px, env(safe-area-inset-top))' }} />
}
