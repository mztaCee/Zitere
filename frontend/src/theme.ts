/** Appearance preference for the app shell. */
export type ThemeMode = 'light' | 'dark' | 'system'

export const THEME_KEY = 'zitere.theme'

export function readTheme(): ThemeMode {
  const v = localStorage.getItem(THEME_KEY)
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system'
}

export function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

/** Resolves light/dark from the stored mode. */
export function resolvedDark(mode: ThemeMode = readTheme()): boolean {
  return mode === 'dark' || (mode === 'system' && systemPrefersDark())
}

/** Applies or removes the `dark` class on <html>. Call before first paint when possible. */
export function applyTheme(mode?: ThemeMode): void {
  const dark = resolvedDark(mode ?? readTheme())
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}

export function setTheme(mode: ThemeMode): void {
  localStorage.setItem(THEME_KEY, mode)
  applyTheme(mode)
  window.dispatchEvent(new Event('zitere-theme'))
}
