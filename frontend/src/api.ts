import type {
  AddMoneyResponse,
  ApiPath,
  ApiRoutes,
  CashOutResponse,
  FaucetResponse,
  InvoiceStatusResponse,
  MeResponse,
  PayInvoiceResponse,
  PayProfileResponse,
  CreateVaultResponse,
  ProfileResponse,
  ReferralResponse,
  ReceiveResponse,
  VaultMoveResponse,
  SendOtpResponse,
  SendResponse,
  BatchSendResponse,
  BatchPayment,
  EscrowResponse,
  UsernameCheckResponse,
  VerifyOtpResponse,
} from './types'
import { clearReferral, pendingReferral } from './referral'

/** API origin: empty when the backend serves the app; set VITE_API_URL for GitHub Pages. */
const API = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

/** The app's base path ("/" locally, "/Zitere/" on GitHub Pages). */
export const BASE = import.meta.env.BASE_URL

/* ---------- session token (kept in this browser) ---------- */

const TOKEN_KEY = 'zitere.session'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)

function headers(): HeadersInit {
  const token = getToken()
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

/** POST to a known endpoint; request and response types come from the route map. */
async function post<P extends ApiPath>(path: P, body: ApiRoutes[P]['req']): Promise<ApiRoutes[P]['res']> {
  const res = await fetch(API + path, { method: 'POST', headers: headers(), body: JSON.stringify(body) })
  return res.json() as Promise<ApiRoutes[P]['res']>
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(API + path, { headers: headers() })
  return res.json() as Promise<T>
}

/* ---------- sign in ---------- */

export const sendOtp = (email: string): Promise<SendOtpResponse> => post('/api/send-otp', { email })

export async function verifyOtp(email: string, otp: string): Promise<VerifyOtpResponse> {
  const referralCode = pendingReferral()
  const data = await post('/api/verify-otp', { email, otp, ...(referralCode ? { referralCode } : {}) })
  if (data.success) {
    setToken(data.token)
    clearReferral()
  }
  return data
}

export const me = (): Promise<MeResponse> => get('/api/me')

export async function logout(): Promise<void> {
  await post('/api/logout', {}).catch(() => {})
  clearToken()
}

/* ---------- money ---------- */

export const addMoney = (amountNGN: number): Promise<AddMoneyResponse> => post('/api/add-money', { amountNGN })

export const cashOut = (amountUSD: number): Promise<CashOutResponse> => post('/api/cash-out', { amountUSD })

/* ---------- Fiber ---------- */

/** Testnet: ask the faucet node to pay test dollars to your ztr_ identity over Fiber. */
export const claimFaucet = (): Promise<FaucetResponse> => post('/api/faucet', {})

export const receive = (amountUSD: number): Promise<ReceiveResponse> => post('/api/receive', { amountUSD })

export const send = (to: string, amountUSD?: number): Promise<SendResponse> => post('/api/send', { to, amountUSD })

export const batchSend = (payments: BatchPayment[]): Promise<BatchSendResponse> =>
  post('/api/batch-send', { payments })

export const invoiceStatus = (paymentHash: string): Promise<InvoiceStatusResponse> =>
  get(`/api/invoice/${encodeURIComponent(paymentHash)}`)

/* ---------- profile ---------- */

export const saveProfile = (fullName: string, username: string): Promise<ProfileResponse> =>
  post('/api/profile', { fullName, username })

export const checkUsername = (username: string): Promise<UsernameCheckResponse> =>
  get(`/api/username/${encodeURIComponent(username)}`)

/* ---------- invites ---------- */

export const referral = (): Promise<ReferralResponse> => get('/api/referral')

/** Link that opens sign-up with this invite code applied. */
export function inviteLink(code: string) {
  const url = new URL(BASE, window.location.origin)
  url.searchParams.set('ref', code)
  return url.toString()
}

/* ---------- public pay page ---------- */

export const payProfile = (fiberId: string): Promise<PayProfileResponse> =>
  get(`/api/pay/${encodeURIComponent(fiberId)}`)

export async function payInvoice(fiberId: string, amountUSD: number): Promise<PayInvoiceResponse> {
  const res = await fetch(`${API}/api/pay/${encodeURIComponent(fiberId)}/invoice`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amountUSD }),
  })
  return res.json() as Promise<PayInvoiceResponse>
}

/** Link anyone can open to pay a ztr_ identity. Optional amount and note make it a request. */
export function payLink(fiberId: string, request?: { amountUSD?: number; note?: string }) {
  const url = new URL(`pay/${encodeURIComponent(fiberId)}`, window.location.origin + BASE)
  if (request?.amountUSD && request.amountUSD > 0) url.searchParams.set('amount', request.amountUSD.toFixed(2))
  const note = request?.note?.trim().slice(0, 80)
  if (note) url.searchParams.set('note', note)
  return url.toString()
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/* ---------- vaults ---------- */

export const createVault = (name: string, unlockAt?: string): Promise<CreateVaultResponse> =>
  post('/api/vaults', { name, ...(unlockAt ? { unlockAt } : {}) })

export const depositVault = (vaultId: string, amountUSD: number): Promise<VaultMoveResponse> =>
  post('/api/vaults/deposit', { vaultId, amountUSD })

export const withdrawVault = (vaultId: string, amountUSD: number): Promise<VaultMoveResponse> =>
  post('/api/vaults/withdraw', { vaultId, amountUSD })

/* ---------- escrow ---------- */

export const createEscrow = (to: string, amountUSD: number, note?: string): Promise<EscrowResponse> =>
  post('/api/escrow', { to, amountUSD, ...(note ? { note } : {}) })

export const releaseEscrow = (escrowId: string): Promise<EscrowResponse> => post('/api/escrow/release', { escrowId })

export const refundEscrow = (escrowId: string): Promise<EscrowResponse> => post('/api/escrow/refund', { escrowId })
