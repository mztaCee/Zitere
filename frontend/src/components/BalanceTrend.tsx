import { useMemo, useRef, useState } from 'react'
import type { Tx } from '../types'

interface Point {
  t: number
  bal: number
}

/** Rebuilds the balance after each move, oldest first, ending at the current balance. */
function series(balanceUSD: number, history: Tx[]): Point[] {
  const moves = history.filter((tx) => tx.status === 'success')
  const pts: Point[] = [{ t: Date.now(), bal: balanceUSD }]
  let bal = balanceUSD
  for (const tx of moves) {
    const t = new Date(tx.createdAt).getTime()
    pts.push({ t, bal })
    const incoming =
      tx.type === 'add-money' ||
      tx.type === 'receive' ||
      tx.type === 'vault-out' ||
      tx.type === 'escrow-refund' ||
      tx.type === 'referral-bonus' ||
      (tx.type === 'escrow-release' && tx.amountUSD > 0)
    bal -= incoming ? tx.amountUSD : -tx.amountUSD
  }
  const oldest = pts[pts.length - 1].t
  pts.push({ t: oldest - 60_000, bal: Math.max(0, Math.round(bal * 100) / 100) })
  return pts.reverse()
}

const W = 600
const H = 110
const PAD = 8

/** One-series area chart of the balance, with a crosshair tooltip on hover/touch. */
export default function BalanceTrend({
  balanceUSD,
  history,
  hidden,
}: {
  balanceUSD: number
  history: Tx[]
  hidden: boolean
}) {
  const pts = useMemo(() => series(balanceUSD, history), [balanceUSD, history])
  const box = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<number | null>(null)

  const t0 = pts[0].t
  const t1 = pts[pts.length - 1].t
  const max = Math.max(...pts.map((p) => p.bal), 1)
  const x = (t: number) => (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * W)
  const y = (b: number) => H - PAD - (b / max) * (H - PAD * 2)

  // Step line: the balance holds flat until the next move.
  let line = `M${x(pts[0].t)},${y(pts[0].bal)}`
  for (let i = 1; i < pts.length; i++) line += ` H${x(pts[i].t)} V${y(pts[i].bal)}`
  const area = `${line} V${H} H0 Z`

  function onMove(clientX: number) {
    const el = box.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const tx = t0 + ((clientX - r.left) / r.width) * (t1 - t0)
    let best = 0
    pts.forEach((p, i) => {
      if (Math.abs(p.t - tx) < Math.abs(pts[best].t - tx)) best = i
    })
    setHover(best)
  }

  const moves = pts.length - 2
  const h = hover != null ? pts[hover] : null

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs text-slate-400 dark:text-slate-500">
        <span>Balance trend</span>
        <span>{moves > 0 ? `${moves} move${moves === 1 ? '' : 's'}` : 'No moves yet'}</span>
      </div>
      <div
        ref={box}
        className="relative h-24 touch-none select-none sm:h-28"
        onPointerMove={(e) => onMove(e.clientX)}
        onPointerDown={(e) => onMove(e.clientX)}
        onPointerLeave={() => setHover(null)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full" role="img" aria-label="Balance over time">
          <defs>
            <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
            </linearGradient>
          </defs>
          <line x1="0" x2={W} y1={H - 0.5} y2={H - 0.5} stroke="rgba(255,255,255,0.08)" vectorEffect="non-scaling-stroke" />
          <path d={area} fill="url(#trend-fill)" />
          <path d={line} fill="none" stroke="#34d399" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {h ? (
            <line x1={x(h.t)} x2={x(h.t)} y1={0} y2={H} stroke="rgba(255,255,255,0.35)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          ) : null}
        </svg>
        {h ? (
          <>
            <span
              className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-950 bg-emerald-400"
              style={{ left: `${(x(h.t) / W) * 100}%`, top: `${(y(h.bal) / H) * 100}%` }}
            />
            <div
              className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-50 shadow-lg"
              style={{ left: `clamp(48px, ${(x(h.t) / W) * 100}%, calc(100% - 48px))` }}
            >
              <p className="font-semibold tabular-nums">{hidden ? '******' : `$${h.bal.toFixed(2)}`}</p>
              <p className="text-slate-500 dark:text-slate-400">
                {new Date(h.t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
