import { Button } from './ui'

export interface ReceiptProps {
  title: string
  amountUSD: number
  direction: 'in' | 'out'
  amountNGN?: number
  rateLine?: string
  feeLine?: string
  rows?: { label: string; value: string }[]
  paymentHash?: string
  onDone: () => void
}

const SPARKS = [
  'left-[8%] top-[18%] bg-emerald-400',
  'left-[20%] top-[62%] bg-blue-400',
  'right-[10%] top-[22%] bg-amber-400',
  'right-[22%] top-[66%] bg-fuchsia-400',
  'left-[34%] top-[6%] bg-sky-400',
  'right-[34%] top-[8%] bg-emerald-300',
]

/** Success receipt after a money movement. */
export default function Receipt({
  title,
  amountUSD,
  direction,
  amountNGN,
  rateLine,
  feeLine = '$0.00 · Fiber settlement',
  rows = [],
  paymentHash,
  onDone,
}: ReceiptProps) {
  const incoming = direction === 'in'

  return (
    <div className="text-center">
      <div className="relative mx-auto h-28">
        {SPARKS.map((c, i) => (
          <span
            key={c}
            className={`absolute h-2 w-2 animate-ping rounded-full opacity-70 ${c}`}
            style={{ animationDelay: `${i * 140}ms`, animationDuration: '1.6s', animationIterationCount: 2 }}
          />
        ))}
        <span className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-emerald-400/20 [animation-iteration-count:1]" />
        <span
          className={`absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-3xl bg-gradient-to-br text-white shadow-2xl ${
            incoming ? 'from-emerald-400 to-emerald-600 shadow-emerald-500/40' : 'from-blue-500 to-indigo-600 shadow-blue-500/40'
          }`}
        >
          <svg viewBox="0 0 24 24" width={40} height={40} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m5 12.5 4.5 4.5L19 7.5" className="[stroke-dasharray:24] [stroke-dashoffset:24] animate-[draw_.5s_.15s_ease-out_forwards]" />
          </svg>
        </span>
      </div>

      <p className="mt-3 text-sm font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">{title}</p>
      <p className={`mt-1 text-5xl font-extrabold tabular-nums tracking-tight ${incoming ? 'text-emerald-600' : 'text-slate-900 dark:text-slate-50'}`}>
        {incoming ? '+' : '-'}${amountUSD.toFixed(2)}
      </p>
      {amountNGN != null && (
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">≈ ₦{Math.round(amountNGN).toLocaleString('en-NG')}</p>
      )}

      <div className="relative mt-6 rounded-2xl bg-slate-50 dark:bg-slate-950 p-4 text-left text-sm ring-1 ring-slate-100 dark:ring-slate-800">
        <span className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 bg-slate-50 dark:bg-slate-950 ring-1 ring-slate-100 dark:ring-slate-800 [clip-path:polygon(0_0,100%_0,0_100%)]" />
        {rateLine && (
          <div className="flex justify-between gap-2 py-1.5">
            <span className="text-slate-500 dark:text-slate-400">Rate</span>
            <span className="font-semibold text-slate-800 dark:text-slate-100">{rateLine}</span>
          </div>
        )}
        <div className="flex justify-between gap-2 py-1.5">
          <span className="text-slate-500 dark:text-slate-400">Fee</span>
          <span className="font-semibold text-emerald-600">{feeLine}</span>
        </div>
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-2 py-1.5">
            <span className="shrink-0 text-slate-500 dark:text-slate-400">{row.label}</span>
            <span className="truncate text-right font-semibold text-slate-800 dark:text-slate-100" title={row.value}>
              {row.value}
            </span>
          </div>
        ))}
        {paymentHash && (
          <div className="mt-1 border-t border-dashed border-slate-200 dark:border-slate-700 pt-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">Fiber payment hash</p>
            <p className="mt-0.5 break-all font-mono text-[10px] text-slate-600 dark:text-slate-300">{paymentHash}</p>
          </div>
        )}
      </div>

      <Button type="button" onClick={onDone} className="mt-5 rounded-2xl bg-slate-950 py-4 font-bold hover:bg-slate-800">
        Done
      </Button>
    </div>
  )
}
