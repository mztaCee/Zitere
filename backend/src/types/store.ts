import type { EscrowStatus, Tx, User, Vault } from '@zitere/shared';

/** A signed-in session. Stored under the SHA-256 of its token, never the token itself. */
export interface Session {
  email: string;
  expiresAt: number;
}

/** A Fiber invoice Zitere's node issued for a user's ztr_ identity. */
export interface StoredInvoice {
  email: string;
  fiberId: string;
  amountUSD: number;
  invoice: string;
  createdAt: string;
  expiresAt: string;
  status: 'open' | 'paid' | 'expired';
  /** History entry created when it is paid. */
  txId?: string;
  /** Who paid, shown in history when it is paid (default "Fiber Network"). */
  label?: string;
}

/** In-memory snapshot of the SQLite store (users, sessions, invoices, history, vaults). */
export interface Data {
  users: Record<string, User>;
  sessions: Record<string, Session>;
  /** Keyed by Fiber payment hash. */
  invoices: Record<string, StoredInvoice>;
  /** Keyed by email, newest first. */
  history: Record<string, Tx[]>;
  /** Keyed by email. */
  vaults: Record<string, Vault[]>;
  /** All escrows. Both parties see a filtered view. */
  escrows: StoredEscrow[];
}

/** Funds locked by a payer until they release to the payee or refund themselves. */
export interface StoredEscrow {
  id: string;
  amountUSD: number;
  status: EscrowStatus;
  createdAt: string;
  payerEmail: string;
  payeeEmail: string;
  payerFiberId: string;
  payeeFiberId: string;
  note?: string;
}
