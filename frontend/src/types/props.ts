import type {
  FaucetInfo,
  FiberAsset,
  FiberInvoice,
  SetStatus,
  Tx,
  User,
  Vault,
} from './index'

/* ---------- screens ---------- */

export interface EmailScreenProps {
  onSent: (email: string, codeLength: number, resendAfterSeconds: number) => void
  setStatus: SetStatus
}

export interface OtpScreenProps {
  email: string
  codeLength: number
  resendAfterSeconds: number
  sentAt: number
  onVerified: () => void
  onBack: () => void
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
  incoming?: Tx
  ngnPerUsd?: number
  rateIsDemo?: boolean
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
  ngnPerUsd: number
  rateIsDemo: boolean
  onDone: (balanceUSD: number) => void
  onBack: () => void
  setStatus: SetStatus
}
