/** Largest single amount the API accepts, in dollars. */
export const MAX_USD = 1000

/** Dollars rounded to cents; 0 when the text is not a positive number. */
export function parseUsd(raw: string) {
  const n = Math.round(Number(raw) * 100) / 100
  return Number.isFinite(n) && n > 0 ? n : 0
}

/** Keeps digits and at most two decimals; null when the edit should be ignored. */
export function cleanAmount(raw: string) {
  const v = raw.replace(/[^\d.]/g, '')
  return /^\d{0,6}(\.\d{0,2})?$/.test(v) ? v : null
}

export const usdText = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const ngnText = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`
