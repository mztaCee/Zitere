import { BASE } from './api'
import type { Screen } from './types'

/** Screens with their own URL: <base><screen>, e.g. /Zitere/vaults. The wallet is the base path itself. */
const ROUTES = [
  'wallet',
  'transactions',
  'add-money',
  'cash-out',
  'receive',
  'send',
  'till',
  'vaults',
  'escrow',
  'batch-pay',
  'invite',
  'settings',
] as const satisfies readonly Screen[]

export type Route = (typeof ROUTES)[number]

export const isRoute = (screen: Screen): screen is Route => (ROUTES as readonly Screen[]).includes(screen)

/** The current path without the base and any trailing slash. */
export function currentPath(): string {
  const { pathname } = window.location
  return pathname.startsWith(BASE) ? pathname.slice(BASE.length).replace(/\/+$/, '') : ''
}

export const hrefOf = (route: Route) => (route === 'wallet' ? BASE : BASE + route)

/** The screen the URL asks for; unknown paths open the wallet. */
export function routeFromUrl(): Route {
  const path = currentPath().toLowerCase()
  return ROUTES.find((r) => r === path) ?? 'wallet'
}

/** Points the URL at a screen. `replace` keeps the current history entry instead of adding one. */
export function setUrl(route: Route, { replace = false } = {}) {
  const href = hrefOf(route)
  if (window.location.pathname === href) return
  if (replace) window.history.replaceState(null, '', href)
  else window.history.pushState(null, '', href)
}
