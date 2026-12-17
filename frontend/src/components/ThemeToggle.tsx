import { useEffect, useState } from 'react'
import { applyTheme, readTheme, resolvedDark, setTheme, type ThemeMode } from '../theme'
import { MoonIcon, SunIcon } from './icons'

/** Header control: flips between light and dark. Settings still offers System. */
export default function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>(() => readTheme())
  const dark = resolvedDark(mode)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      if (readTheme() === 'system') {
        applyTheme('system')
        setMode('system')
      }
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  function toggle() {
    const next: ThemeMode = dark ? 'light' : 'dark'
    setTheme(next)
    setMode(next)
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 transition hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-50"
    >
      {dark ? <SunIcon width={18} height={18} /> : <MoonIcon width={18} height={18} />}
    </button>
  )
}
