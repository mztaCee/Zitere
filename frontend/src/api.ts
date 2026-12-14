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
  ReceiveResponse,
  VaultMoveResponse,
  SendOtpResponse,
  SendResponse,
  BatchSendResponse,
  BatchPayment,
  UsernameCheckResponse,
  VerifyOtpResponse,
} from './types'

/** API origin: empty when the backend serves the app; set VITE_API_URL for GitHub Pages. */
const API = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

/** The app's base path ("/" locally, "/Zitere/" on GitHub Pages). */
export const BASE = import.meta.env.BASE_URL

/* ---------- session token (kept in this browser) ---------- */

const TOKEN_KEY = 'zitere_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

function headers(json = true): HeadersInit {
  const h: Record<string, string> = {}
  if (json) h['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) h.Authorization = `Bearer ${token}`
  return h
}

async function request<P extends ApiPath>(
  path: P,
  init?: RequestInit & { body?: unknown },
): Promise<ApiRoutes[P]['res']> {
  const url = `${API}${path}`
  const res = await fetch(url, {
    ...init,
    headers: { ...headers(init?.body !== undefined), ...(init?.headers ?? {}) },
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  })
  return res.json() as Promise<ApiRoutes[P]['res']>
}

function post<P extends ApiPath>(path: P, body: ApiRoutes[P]['req']): Promise<ApiRoutes[P]['res']> {
  return request(path, { method: 'POST', body })
}

function get<P extends ApiPath>(path: P): Promise<ApiRoutes[P]['res']> {
  return request(path, { method: 'GET' })
}

export const sendOtp = (email: string): Promise<SendOtpResponse> => post('/api/send-otp', { email })

export const verifyOtp = (email: string, code: string): Promise<VerifyOtpResponse> =>
  post('/api/verify-otp', { email, code }).then((res) => {
    if (res.success && 'token' in res) setToken(res.token)
    return res
  })

export const me = (): Promise<MeResponse> => get('/api/me')

export const logout = async (): Promise<void> => {
  try {
    await post('/api/logout', {})
  } finally {
    setToken(null)
  }
}

export const addMoney = (amountNGN: number): Promise<AddMoneyResponse> => post('/api/add-money', { amountNGN })

export const cashOut = (amountUSD: number): Promise<CashOutResponse> => post('/api/cash-out', { amountUSD })

export const claimFaucet = (): Promise<FaucetResponse> => post('/api/faucet', {})

export const receive = (amountUSD: number): Promise<ReceiveResponse> => post('/api/receive', { amountUSD })

export const send = (to: string, amountUSD?: number): Promise<SendResponse> => post('/api/send', { to, amountUSD })

export const batchSend = (payments: BatchPayment[]): Promise<BatchSendResponse> =>
  post('/api/batch-send', { payments })

export const invoiceStatus = (paymentHash: string): Promise<InvoiceStatusResponse> =>
  get(`/api/invoice/${encodeURIComponent(paymentHash)}` as ApiPath)

export const payProfile = (fiberId: string): Promise<PayProfileResponse> =>
  get(`/api/pay/${encodeURIComponent(fiberId)}` as ApiPath)

export const payInvoice = (fiberId: string, amountUSD: number): Promise<PayInvoiceResponse> =>
  post(`/api/pay/${encodeURIComponent(fiberId)}/invoice` as ApiPath, { amountUSD })

export const updateProfile = (fullName: string, username: string): Promise<ProfileResponse> =>
  post('/api/profile', { fullName, username })

export const checkUsername = (username: string): Promise<UsernameCheckResponse> =>
  get(`/api/username/${encodeURIComponent(username)}` as ApiPath)

export const createVault = (name: string, unlockAt?: string): Promise<CreateVaultResponse> =>
  post('/api/vaults', { name, ...(unlockAt ? { unlockAt } : {}) })

export const depositVault = (vaultId: string, amountUSD: number): Promise<VaultMoveResponse> =>
  post('/api/vaults/deposit', { vaultId, amountUSD })

export const withdrawVault = (vaultId: string, amountUSD: number): Promise<VaultMoveResponse> =>
  post('/api/vaults/withdraw', { vaultId, amountUSD })

export function payLink(fiberId: string, amount?: number, note?: string): string {
  const u = new URL(`${BASE}pay/${fiberId}`, window.location.origin)
  if (amount != null && amount > 0) u.searchParams.set('amount', amount.toFixed(2))
  if (note) u.searchParams.set('note', note)
  return u.toString()
}
