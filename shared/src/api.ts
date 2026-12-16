import type { Escrow, Tx, User, Vault } from './user.js';

/* ---------- common ---------- */

/** Every failed POST endpoint returns this shape. */
export interface ApiError {
  success: false;
  message: string;
}

/** A successful payload `T` or an `ApiError`. Narrow on `success`. */
export type ApiResult<T> = ({ success: true } & T) | ApiError;

/* ---------- GET /api/health ---------- */

export interface HealthResponse {
  status: 'ok';
  message: string;
}

/* ---------- POST /api/send-otp ---------- */

export interface SendOtpRequest {
  email: string;
}

export type SendOtpResponse = ApiResult<{
  message: string;
  /** Normalised (trimmed, lower-case) email address. */
  email: string;
  codeLength: number;
  resendAfterSeconds: number;
}>;

/* ---------- POST /api/verify-otp ---------- */

export interface VerifyOtpRequest {
  email: string;
  otp: string;
  /** Invite code from the link. Only used when this sign-in creates the account. */
  referralCode?: string;
}

export type VerifyOtpResponse = ApiResult<{
  message: string;
  user: User;
  /** Session token: send as `Authorization: Bearer <token>` on every signed-in call. */
  token: string;
}>;

/* ---------- GET /api/me (signed in) ---------- */

export type MeResponse = ApiResult<{
  user: User;
  history: Tx[];
  asset: FiberAsset;
  /** Naira per 1 USD used for add-money / cash-out conversion. */
  ngnPerUsd: number;
  /** True only while no live feed was reachable and the fixed fallback rate is used. */
  rateIsDemo: boolean;
  /** Where the rate came from, e.g. "ExchangeRate-API". */
  rateSource?: string;
  /** When the source last published the rate (ISO), null on the fallback. */
  rateUpdatedAt?: string | null;
  /** Test-dollar faucet for this user; null when the faucet is off. */
  faucet: FaucetInfo | null;
  /** Locked savings vaults owned by this user. */
  vaults: Vault[];
  /** Escrows this user funded or is owed. */
  escrows: Escrow[];
}>;

/** The testnet asset Zitere uses as "dollars" on Fiber. 1 unit = $1 in this demo. */
export interface FiberAsset {
  name: string;
  network: 'testnet' | 'mainnet';
}

/* ---------- GET /api/referral (signed in) ---------- */

export type ReferralResponse = ApiResult<{
  referralCode: string;
  /** Everyone who joined with this code, including after the bonus limit. */
  invited: number;
  /** How many of them earned the bonus. */
  rewarded: number;
  /** Invites per user that pay a bonus. */
  maxRewarded: number;
  /** Paid to both the inviter and the new user. */
  bonusUSD: number;
}>;

/* ---------- POST /api/add-money ---------- */

export interface AddMoneyRequest {
  amountNGN: number;
}

export type AddMoneyResponse = ApiResult<{
  balanceUSD: number;
  addedUSD: number;
  amountNGN: number;
  ngnPerUsd: number;
  rateIsDemo: boolean;
  rateSource?: string;
  rateUpdatedAt?: string | null;
}>;

/* ---------- POST /api/cash-out ---------- */

export interface CashOutRequest {
  amountUSD: number;
}

export type CashOutResponse = ApiResult<{
  balanceUSD: number;
  removedUSD: number;
  amountNGN: number;
  ngnPerUsd: number;
  rateIsDemo: boolean;
  rateSource?: string;
  rateUpdatedAt?: string | null;
}>;

/* ---------- POST /api/receive (signed in) ---------- */

export interface ReceiveRequest {
  amountUSD: number;
}

/** A Fiber invoice for the signed-in user's ztr_ identity. */
export interface FiberInvoice {
  /** Encoded invoice ("fibt1..."): any Fiber wallet can pay it. */
  invoice: string;
  paymentHash: string;
  amountUSD: number;
  fiberId: string;
  expiresAt: string;
}

export type ReceiveResponse = ApiResult<{ invoice: FiberInvoice }>;

/* ---------- POST /api/send (signed in) ---------- */

export interface SendRequest {
  /** A Fiber invoice ("fibt1...") or another user's ztr_ ID. */
  to: string;
  /** Needed when `to` is a ztr_ ID; ignored for invoices (the invoice has the amount). */
  amountUSD?: number;
}

export type SendResponse = ApiResult<{ balanceUSD: number; tx: Tx }>;

/* ---------- POST /api/batch-send (signed in) ---------- */

/** One row in a payroll / batch payment. Only ztr_ recipients (not Fiber invoices). */
export interface BatchPayment {
  to: string;
  amountUSD: number;
}

export interface BatchSendRequest {
  payments: BatchPayment[];
}

export interface BatchPaymentResult {
  index: number;
  to: string;
  amountUSD: number;
  success: boolean;
  message: string;
  tx?: Tx;
}

export type BatchSendResponse = ApiResult<{
  balanceUSD: number;
  results: BatchPaymentResult[];
  sentCount: number;
  failedCount: number;
  totalSentUSD: number;
}>;

/* ---------- POST /api/faucet (signed in, testnet) ---------- */

/** Testnet test dollars, paid to the user's ztr_ identity over Fiber by a second Fiber node. */
export interface FaucetInfo {
  /** What the next claim pays (0 once the user's limit is used up). */
  amountUSD: number;
  /** What this user can still claim in total. */
  remainingUSD: number;
}

export type FaucetResponse = ApiResult<{
  balanceUSD: number;
  amountUSD: number;
  /** Fiber payment hash of the faucet payment. */
  paymentHash: string;
  faucet: FaucetInfo | null;
}>;

/* ---------- GET /api/invoice/:paymentHash ---------- */

export type InvoiceStatusResponse = ApiResult<{ status: 'open' | 'paid' | 'expired' }>;

/* ---------- public pay page: GET /api/pay/:fiberId, POST /api/pay/:fiberId/invoice ---------- */

export type PayProfileResponse = ApiResult<{
  fiberId: string;
  asset: FiberAsset;
  /** Who the payer is paying, when the user has set up their profile. */
  fullName?: string;
  username?: string;
}>;

/* ---------- POST /api/profile (signed in), GET /api/username/:username ---------- */

export interface ProfileRequest {
  fullName: string;
  username: string;
}

export type ProfileResponse = ApiResult<{ user: User }>;

/** Whether a username is free (true for the signed-in user's own username). */
export type UsernameCheckResponse = ApiResult<{ username: string; available: boolean; message?: string }>;

export interface PayInvoiceRequest {
  amountUSD: number;
}

export type PayInvoiceResponse = ApiResult<{ invoice: FiberInvoice }>;

/* ---------- Vaults ---------- */

export interface CreateVaultRequest {
  name: string;
  /** Optional ISO date; funds cannot be withdrawn before this time. */
  unlockAt?: string;
}

export type CreateVaultResponse = ApiResult<{ vault: Vault; vaults: Vault[] }>;

export interface VaultMoveRequest {
  amountUSD: number;
}

export type VaultMoveResponse = ApiResult<{
  balanceUSD: number;
  vault: Vault;
  vaults: Vault[];
  tx: Tx;
}>;

/* ---------- Escrow ---------- */

export interface CreateEscrowRequest {
  to: string;
  amountUSD: number;
  note?: string;
}

export interface EscrowActionRequest {
  escrowId: string;
}

export type EscrowResponse = ApiResult<{
  balanceUSD: number;
  escrow: Escrow;
  escrows: Escrow[];
}>;

/* ---------- route map ---------- */

/** Request/response pair for each POST endpoint, keyed by path. */
export interface ApiRoutes {
  '/api/send-otp': { req: SendOtpRequest; res: SendOtpResponse };
  '/api/verify-otp': { req: VerifyOtpRequest; res: VerifyOtpResponse };
  '/api/add-money': { req: AddMoneyRequest; res: AddMoneyResponse };
  '/api/cash-out': { req: CashOutRequest; res: CashOutResponse };
  '/api/receive': { req: ReceiveRequest; res: ReceiveResponse };
  '/api/send': { req: SendRequest; res: SendResponse };
  '/api/batch-send': { req: BatchSendRequest; res: BatchSendResponse };
  '/api/faucet': { req: Record<string, never>; res: FaucetResponse };
  '/api/logout': { req: Record<string, never>; res: ApiResult<object> };
  '/api/profile': { req: ProfileRequest; res: ProfileResponse };
  '/api/vaults': { req: CreateVaultRequest; res: CreateVaultResponse };
  '/api/vaults/deposit': { req: VaultMoveRequest & { vaultId: string }; res: VaultMoveResponse };
  '/api/vaults/withdraw': { req: VaultMoveRequest & { vaultId: string }; res: VaultMoveResponse };
  '/api/escrow': { req: CreateEscrowRequest; res: EscrowResponse };
  '/api/escrow/release': { req: EscrowActionRequest; res: EscrowResponse };
  '/api/escrow/refund': { req: EscrowActionRequest; res: EscrowResponse };
}

export type ApiPath = keyof ApiRoutes;

/* ---------- GET /api/fiber/status ---------- */

export interface FiberStatus {
  network: 'testnet' | 'mainnet';
  nodeName: string;
  pubkey: string;
  version: string;
  peers: number;
  channels: number;
  pendingChannels: number;
  /** Funds on the CKB chain, not yet inside channels. Whole units (CKB, RUSD). */
  onChain: { ckb: number; stablecoin: number; stablecoinName: string };
}

export type FiberStatusResponse = ApiResult<{ fiber: FiberStatus }>;
