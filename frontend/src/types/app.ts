/** Screens the single-card app can show. */
export type Screen =
  | 'loading'
  | 'offline'
  | 'email'
  | 'otp'
  | 'wallet'
  | 'transactions'
  | 'add-money'
  | 'cash-out'
  | 'receive'
  | 'send'
  | 'till'
  | 'setup'
  | 'settings'
  | 'vaults'
  | 'batch-pay'
  | 'escrow'
  | 'invite'

/** Sets the status line under the card. Pass '' to clear it. */
export type SetStatus = (message: string) => void

/** What the OTP screen needs after a code is sent. */
export interface OtpSession {
  /** Normalised (lower-case) email from the server. */
  email: string
  codeLength: number
  resendAfterSeconds: number
  /** Date.now() when the code was sent; drives the resend countdown. */
  sentAt: number
}
