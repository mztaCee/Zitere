/** A Zitere user as stored by the backend and returned by the API. */
export interface User {
  email: string;
  balanceUSD: number;
  createdAt: string;
  /**
   * The user's Fiber identity, e.g. `ztr_k3j9x2qa`. Anyone can pay it: /pay/<fiberId> asks
   * Zitere's Fiber node for an invoice credited to this user. Created on first verification.
   */
  fiberId?: string;
  /** Full name, e.g. "Ada Obi". Asked once after the first sign-in, editable in Settings. */
  fullName?: string;
  /** Unique handle shown as @username: 3-20 lowercase letters, digits or underscores. */
  username?: string;
  /** Unique invite code for this user (e.g. "ada7x2"). */
  referralCode?: string;
  /** Referral code of the person who invited this user, if any. */
  referredBy?: string;
}

export type TxType =
  | 'add-money'
  | 'cash-out'
  | 'send'
  | 'receive'
  | 'vault-in'
  | 'vault-out'
  | 'escrow-lock'
  | 'escrow-release'
  | 'escrow-refund'
  | 'referral-bonus';
export type TxStatus = 'pending' | 'success' | 'failed';

/** One entry in a user's history. */
export interface Tx {
  id: string;
  type: TxType;
  amountUSD: number;
  status: TxStatus;
  createdAt: string;
  /** Who the money went to / came from: a ztr_ ID, "Fiber Network", "OPay". */
  counterparty?: string;
  /** Fiber payment hash, for payments that went over Fiber. */
  paymentHash?: string;
  /** True when the money moved on Fiber Network (not inside Zitere). */
  onFiber?: boolean;
  note?: string;
}

/**
 * A locked savings vault. Balance is separate from the spendable wallet balance.
 * Optional unlockAt enforces a time lock before withdraw.
 */
export interface Vault {
  id: string;
  name: string;
  balanceUSD: number;
  createdAt: string;
  /** ISO date when funds become withdrawable. Omit for open vaults. */
  unlockAt?: string;
}

export type EscrowStatus = 'funded' | 'released' | 'refunded';

/** An escrow as the signed-in user sees it. The other party's email is not included. */
export interface Escrow {
  id: string;
  amountUSD: number;
  status: EscrowStatus;
  createdAt: string;
  /** Whether this user funded it or is the one waiting to be paid. */
  role: 'payer' | 'payee';
  /** The other party's ztr_ ID. */
  counterparty: string;
  note?: string;
}
