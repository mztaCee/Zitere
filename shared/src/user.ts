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
}

/** A named pocket of dollars locked out of the spendable balance. */
export interface Vault {
  id: string;
  name: string;
  amountUSD: number;
  createdAt: string;
  /** ISO date; withdraw blocked until this day when set. */
  unlockAt?: string;
}

export type TxType = 'add-money' | 'cash-out' | 'send' | 'receive' | 'vault-in' | 'vault-out';
export type TxStatus = 'pending' | 'success' | 'failed';

/** One entry in a user's history. */
export interface Tx {
  id: string;
  type: TxType;
  amountUSD: number;
  status: TxStatus;
  createdAt: string;
  /** Who the money went to / came from: a ztr_ ID, "Fiber Network", "OPay", or a vault name. */
  counterparty?: string;
  /** Fiber payment hash, for payments that went over Fiber. */
  paymentHash?: string;
  /** True when the money moved on Fiber Network (not inside Zitere). */
  onFiber?: boolean;
  note?: string;
}
