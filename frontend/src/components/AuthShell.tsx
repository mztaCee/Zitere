import type { ReactNode } from 'react'
import { BASE } from '../api'

const STEPS = ['Email', 'Code', 'Profile'] as const

/** Three thin bars: done, current, still to come. */
function Progress({ step }: { step: number }) {
  return (
    <div className="flex gap-1.5" aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}>
      {STEPS.map((label, i) => (
        <span
          key={label}
          className={`h-1 flex-1 rounded-full transition-colors duration-500 ${
            i < step ? 'bg-emerald-500' : i === step ? 'bg-slate-900' : 'bg-slate-200 dark:bg-slate-700'
          }`}
        />
      ))}
    </div>
  )
}

/** Landing + sign-in: one line about Zitere on the left, the current step on the right. */
export default function AuthShell({ step, children }: { step: number; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 font-sans text-white antialiased lg:grid lg:grid-cols-2">
      {/* Brand */}
      <section className="relative flex flex-col overflow-hidden px-6 pb-16 pt-6 sm:px-10 lg:min-h-screen lg:px-16 lg:py-12">
        <div className="pointer-events-none absolute -left-32 top-1/3 h-[32rem] w-[32rem] rounded-full bg-emerald-500/20 blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-40 right-0 h-[34rem] w-[34rem] rounded-full bg-blue-600/25 blur-[120px]" />

        <div className="relative flex items-center gap-2.5">
          <img src={`${BASE}favicon.svg`} alt="" className="h-8 w-8 rounded-lg bg-white dark:bg-slate-900 p-0.5" />
          <span className="text-lg font-bold tracking-tight">Zitere</span>
        </div>

        <div className="relative mt-12 lg:my-auto">
          <h1 className="max-w-xl text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl xl:text-7xl">
            Naira in.
            <br />
            <span className="bg-gradient-to-r from-emerald-300 to-blue-400 bg-clip-text text-transparent">Dollars out.</span>
          </h1>
          <p className="mt-5 max-w-md text-base text-slate-400 dark:text-slate-500 sm:text-lg">
            Hold dollars and send them anywhere in seconds, on Fiber Network.
          </p>
        </div>

      </section>

      {/* Sign-in */}
      <section className="relative -mt-6 flex-1 rounded-t-[2rem] bg-white dark:bg-slate-900 px-6 pb-12 pt-8 text-slate-900 dark:text-slate-50 sm:px-10 lg:mt-0 lg:flex lg:min-h-screen lg:flex-col lg:justify-center lg:rounded-none lg:px-14 xl:px-20">
        <div className="mx-auto w-full max-w-sm">
          <Progress step={step} />
          <div key={step} className="mt-10 animate-[pop_.25s_ease-out]">
            {children}
          </div>
        </div>
      </section>
    </div>
  )
}
