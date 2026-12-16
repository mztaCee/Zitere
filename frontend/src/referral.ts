/** Keeps an invite code from the link (<base>?ref=CODE) until the visitor signs in. */

const KEY = 'zitere.ref'
const CODE = /^[a-z0-9]{6}$/

/** Run once on load: saves the code for this tab, then removes it from the address bar. */
export function captureReferral(): void {
  const url = new URL(window.location.href)
  const raw = url.searchParams.get('ref')
  if (raw === null) return
  const code = raw.trim().toLowerCase()
  if (CODE.test(code)) sessionStorage.setItem(KEY, code)
  url.searchParams.delete('ref')
  window.history.replaceState(null, '', url)
}

export const pendingReferral = () => sessionStorage.getItem(KEY)
export const clearReferral = () => sessionStorage.removeItem(KEY)
