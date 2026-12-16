import type { ButtonHTMLAttributes, InputHTMLAttributes } from 'react'
import type { FaucetInfo, FiberAsset, FiberInvoice, Tx, User, Vault, Escrow } from '@zitere/shared'
import type { OtpSession, SetStatus } from './app'

/* ---------- ui ---------- */

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary'
}

export type InputProps = InputHTMLAttributes<HTMLInputElement>

/* ---------- screens ---------- */

export interface EmailScreenProps {
  onSent: (session: OtpSession) => void
  setStatus: SetStatus
}

export interface OtpScreenProps {
  session: OtpSession
  onResent: (session: OtpSession) => void
  onChangeEmail: () => void
  onVerified: (user: User) => void
  setStatus: SetStatus
}

export interface WalletScreenProps {
  balanceUSD: number
  fiberId: string
  history: Tx[]
  asset: FiberAsset | null
  ngnPerUsd: number
  rateIsDemo: boolean
  faucet: FaucetInfo | null
  claiming: boolean
  onGetTestDollars: () => void
  onAddMoney: () => void
  onCashOut: () => void
  onReceive: () => void
  onSend: () => void
  onTill?: () => void
  onVaults?: () => void
  onBatchPay?: () => void
  onEscrow?: () => void
  vaultedUSD?: number
  onViewAll?: () => void
  onSignOut?: () => void
  setStatus: SetStatus
}

export interface AddMoneyScreenProps {
  ngnPerUsd: number
  rateIsDemo: boolean
  onDone: (balanceUSD: number) => void
  onBack: () => void
  setStatus: SetStatus
}

export interface CashOutScreenProps {
  balanceUSD: number
  ngnPerUsd: number
  rateIsDemo: boolean
  onDone: (balanceUSD: number) => void
  onBack: () => void
  setStatus: SetStatus
}

export interface ReceiveScreenProps {
  fiberId: string
  /** Newest incoming payment seen by the app; a new one flips the card to show it. */
  incoming?: Tx | null
  ngnPerUsd: number
  rateIsDemo: boolean
  onPaid: () => void
  onBack: () => void
  setStatus: SetStatus
}

export interface SendScreenProps {
  balanceUSD: number
  /** The sender's own ztr_ ID, to stop self-sends and draw the preview. */
  fiberId?: string
  /** Used for the recent-recipient chips. */
  history?: Tx[]
  ngnPerUsd?: number
  rateIsDemo?: boolean
  onDone: (balanceUSD: number) => void
  onBack: () => void
  setStatus: SetStatus
}

export interface TillScreenProps {
  fiberId: string
  onPaid: () => void
  onBack: () => void
  setStatus: SetStatus
}

export interface InvoiceBoxProps {
  invoice: FiberInvoice
  onPaid?: () => void
}

export interface PayPageProps {
  fiberId: string
}

export interface VaultsScreenProps {
  balanceUSD: number
  vaults: Vault[]
  ngnPerUsd: number
  onChanged: (balanceUSD: number, vaults: Vault[]) => void
  onBack: () => void
  setStatus: SetStatus
}

export interface BatchPayScreenProps {
  balanceUSD: number
  fiberId?: string
  ngnPerUsd: number
  rateIsDemo?: boolean
  /** Called after a batch, with the new balance, or null when the outcome is unknown. */
  onDone: (balanceUSD: number | null) => void
  onBack: () => void
  setStatus: SetStatus
}

export interface EscrowScreenProps {
  balanceUSD: number
  fiberId?: string
  escrows: Escrow[]
  ngnPerUsd: number
  rateIsDemo?: boolean
  onChanged: (balanceUSD: number, escrows: Escrow[]) => void
  onBack: () => void
  setStatus: SetStatus
}
