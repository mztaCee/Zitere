import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import type {
  FiberStatusResponse,
  HealthResponse,
  InvoiceStatusResponse,
  MeResponse,
  PayInvoiceRequest,
  PayInvoiceResponse,
  PayProfileResponse,
  ReferralResponse,
  User,
  UsernameCheckResponse,
  Escrow,
} from '@zitere/shared';
import { bearer, createSession, deleteSession, requireAuth } from './auth.js';
import { OTP, fiberEnabled } from './config.js';
import { currentRate, type NgnRate } from './rate.js';
import { getFiberStatus } from './fiber/index.js';
import { asset, createUserInvoice, parseInvoice, payInvoice } from './fiber/payments.js';
import { claimTestDollars, faucetInfo } from './fiber/faucet.js';
import { fiberRpc } from './fiber/rpc.js';
import { otpProvider, normaliseEmail } from './otp/index.js';
import { addTx, findByFiberId, findByReferralCode, findByUsername, findTx, readData, writeData, vaultsFor } from './store.js';
import { cleanName, cleanUsername, nameError, usernameError } from './profile.js';
import type { ApiRequest, ApiResponse, AuthedResponse, Data, StoredEscrow } from './types/index.js';

/** Largest single amount in this demo, in dollars. */
const MAX_USD = 1000;

/** Referral bonus paid to both inviter and new user (demo dollars). */
const REFERRAL_BONUS_USD = 0.5;

/**
 * Invites per user that pay a bonus. Later sign-ups still count as invited but pay nobody, so one
 * code cannot be farmed with throwaway emails.
 */
const REFERRAL_MAX_REWARDED = 5;

const invitedWith = (data: { users: Record<string, User> }, code: string) =>
  Object.values(data.users).filter((u) => u.referredBy === code).length;

/** A dollar amount rounded to cents, or null if it is not a positive number within limits. */
function usd(value: unknown): number | null {
  const n = Math.round(Number(value) * 100) / 100;
  return Number.isFinite(n) && n > 0 && n <= MAX_USD ? n : null;
}

/** Short, readable Fiber identity: ztr_ + 8 characters (no look-alike letters). */
function newFiberId(data: { users: Record<string, User> }): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  for (;;) {
    const id = 'ztr_' + Array.from(crypto.randomBytes(8), (b) => alphabet[b % alphabet.length]).join('');
    if (!Object.values(data.users).some((u) => u.fiberId === id)) return id;
  }
}

/** Short invite code. */
function newReferralCode(data: { users: Record<string, User> }): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  for (;;) {
    const code = Array.from(crypto.randomBytes(6), (b) => alphabet[b % alphabet.length]).join('');
    if (!Object.values(data.users).some((u) => u.referralCode === code)) return code;
  }
}

const FIBER_ID = /^ztr_[a-z0-9-]{4,40}$/i;

/**
 * Who a payment is for: a ztr_ ID, an @username, either one without its prefix, or a pay link.
 * Null when the text is something else, such as a Fiber invoice (those are far longer).
 */
function recipientKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const text = raw.trim().toLowerCase();
  const key = /\/pay\/(ztr_[a-z0-9-]+)/.exec(text)?.[1] ?? text;
  return FIBER_ID.test(key) || /^@?[a-z0-9_-]{3,40}$/.test(key) ? key : null;
}

/**
 * Finds the user behind a recipientKey. A prefix is taken at its word: "ztr_x" is only ever an ID
 * and "@x" only a username. Without one, an ID wins over a username.
 */
function findRecipient(data: Data, key: string): User | undefined {
  if (key.startsWith('@')) return findByUsername(data, key.slice(1));
  if (key.startsWith('ztr_')) return findByFiberId(data, key);
  return findByFiberId(data, `ztr_${key}`) ?? findByUsername(data, key);
}

const noSuchUser = (key: string) => `No Zitere user found for ${key}. Check the ID or @username`;

export const api = Router();

api.get('/health', (_req, res: Response<HealthResponse>) => {
  res.json({ status: 'ok', message: 'Zitere is alive' });
});

/** Live state of Zitere's Fiber node (testnet). */
api.get('/fiber/status', async (_req, res: Response<FiberStatusResponse>) => {
  if (!fiberEnabled) {
    res.json({ success: false, message: 'Fiber node not configured' });
    return;
  }
  try {
    res.json({ success: true, fiber: await getFiberStatus() });
  } catch (err) {
    console.error('[Fiber] status failed', err);
    res.json({ success: false, message: 'Fiber node unreachable' });
  }
});

/** email → time of last send, for the resend cooldown. */
const lastSent = new Map<string, number>();

/** Rate fields every money response carries. */
function rateFields(rate: NgnRate = currentRate()) {
  return {
    ngnPerUsd: rate.ngnPerUsd,
    rateIsDemo: !rate.live,
    rateSource: rate.source,
    rateUpdatedAt: rate.updatedAt,
  };
}

const rateLabel = (rate: NgnRate) => (rate.live ? `${rate.source} rate` : 'fallback rate');

api.post('/send-otp', async (req: ApiRequest<'/api/send-otp'>, res: ApiResponse<'/api/send-otp'>) => {
  const email = typeof req.body.email === 'string' ? normaliseEmail(req.body.email) : null;
  if (!email) {
    res.json({ success: false, message: 'Enter a valid email address' });
    return;
  }

  const waitMs = (lastSent.get(email) ?? 0) + OTP.resendCooldownSeconds * 1000 - Date.now();
  if (waitMs > 0) {
    res.json({ success: false, message: `Wait ${Math.ceil(waitMs / 1000)}s before requesting another code` });
    return;
  }

  const result = await otpProvider.send(email);
  if (!result.ok) {
    res.json({ success: false, message: result.message });
    return;
  }

  lastSent.set(email, Date.now());
  res.json({
    success: true,
    message: 'Code sent',
    email,
    codeLength: OTP.length,
    resendAfterSeconds: OTP.resendCooldownSeconds,
  });
});

api.post('/verify-otp', async (req: ApiRequest<'/api/verify-otp'>, res: ApiResponse<'/api/verify-otp'>) => {
  const email = typeof req.body.email === 'string' ? normaliseEmail(req.body.email) : null;
  const otp = typeof req.body.otp === 'string' ? req.body.otp.trim() : '';
  const referralCode = typeof req.body.referralCode === 'string' ? req.body.referralCode.trim().toLowerCase() : '';

  if (!email || !/^\d+$/.test(otp) || otp.length !== OTP.length) {
    res.json({ success: false, message: `Enter the ${OTP.length}-digit code` });
    return;
  }

  const check = await otpProvider.verify(email, otp);
  if (!check.ok) {
    res.json({ success: false, message: check.message });
    return;
  }

  const data = readData();
  let user: User | undefined = data.users[email];
  const isNew = !user;

  if (!user) {
    user = { email, balanceUSD: 0, createdAt: new Date().toISOString() };
    data.users[email] = user;
    console.log('New user created:', email);
  }

  // Create the user's Fiber identity if it doesn't exist
  if (!user.fiberId) {
    user.fiberId = newFiberId(data);
    console.log('Fiber identity created:', user.fiberId);
  }

  // Ensure every user has a referral code
  if (!user.referralCode) {
    user.referralCode = newReferralCode(data);
  }

  // Only the sign-in that creates the account can use an invite code
  const inviter = isNew && referralCode ? findByReferralCode(data, referralCode) : undefined;
  if (inviter && inviter.email !== email) {
    const rewarded = invitedWith(data, referralCode) < REFERRAL_MAX_REWARDED;
    user.referredBy = referralCode;
    if (rewarded) {
      user.balanceUSD = Math.round((user.balanceUSD + REFERRAL_BONUS_USD) * 100) / 100;
      inviter.balanceUSD = Math.round((inviter.balanceUSD + REFERRAL_BONUS_USD) * 100) / 100;
      addTx(data, email, {
        type: 'referral-bonus',
        amountUSD: REFERRAL_BONUS_USD,
        status: 'success',
        note: `Welcome bonus for joining with invite code ${referralCode}`,
      });
      addTx(data, inviter.email, {
        type: 'referral-bonus',
        amountUSD: REFERRAL_BONUS_USD,
        status: 'success',
        note: 'Someone joined with your invite code',
      });
      console.log('Referral bonus credited:', inviter.email, '→', email);
    }
  }

  writeData(data);
  const token = createSession(email);
  res.json({ success: true, message: 'Verified', user, token });
});

/* ---------- signed-in endpoints: the user comes from the session, never the body ---------- */

api.get('/me', requireAuth, (_req, res: Response<MeResponse, { email: string }>) => {
  const data = readData();
  const user = data.users[res.locals.email];
  if (!user) {
    res.status(401).json({ success: false, message: 'Please sign in again' });
    return;
  }
  res.json({
    success: true,
    user,
    history: (data.history[user.email] ?? []).slice(0, 50),
    asset: asset(),
    ...rateFields(),
    faucet: faucetInfo(user.email),
    vaults: data.vaults[user.email] ?? [],
    escrows: escrowsFor(data.escrows ?? [], user.email),
  });
});

/** Invite link and simple referral stats for the signed-in user. */
api.get('/referral', requireAuth, (_req, res: Response<ReferralResponse, { email: string }>) => {
  const data = readData();
  const user = data.users[res.locals.email];
  if (!user) {
    res.status(401).json({ success: false, message: 'Please sign in again' });
    return;
  }
  if (!user.referralCode) {
    user.referralCode = newReferralCode(data);
    writeData(data);
  }
  const invited = invitedWith(data, user.referralCode);
  res.json({
    success: true,
    referralCode: user.referralCode,
    invited,
    rewarded: Math.min(invited, REFERRAL_MAX_REWARDED),
    maxRewarded: REFERRAL_MAX_REWARDED,
    bonusUSD: REFERRAL_BONUS_USD,
  });
});

/** Sets the full name and @username (first-time setup and Settings). */
api.post('/profile', requireAuth, (req: ApiRequest<'/api/profile'>, res: AuthedResponse<'/api/profile'>) => {
  const fullName = cleanName(req.body.fullName);
  const username = cleanUsername(req.body.username);
  const problem = nameError(fullName) ?? usernameError(username);
  if (problem) {
    res.json({ success: false, message: problem });
    return;
  }

  const data = readData();
  const user = data.users[res.locals.email];
  if (!user) {
    res.status(401).json({ success: false, message: 'Please sign in again' });
    return;
  }
  const owner = findByUsername(data, username);
  if (owner && owner.email !== user.email) {
    res.json({ success: false, message: `@${username} is taken` });
    return;
  }

  user.fullName = fullName;
  user.username = username;
  writeData(data);
  res.json({ success: true, user });
});

/** Live availability check while typing a username. */
api.get(
  '/username/:username',
  requireAuth,
  (req: Request<{ username: string }>, res: Response<UsernameCheckResponse, { email: string }>) => {
    const username = cleanUsername(req.params.username);
    const problem = usernameError(username);
    if (problem) {
      res.json({ success: true, username, available: false, message: problem });
      return;
    }
    const owner = findByUsername(readData(), username);
    const available = !owner || owner.email === res.locals.email;
    res.json({ success: true, username, available, ...(available ? {} : { message: `@${username} is taken` }) });
  },
);

api.post('/logout', (req: Request, res: ApiResponse<'/api/logout'>) => {
  const token = bearer(req);
  if (token) deleteSession(token);
  res.json({ success: true });
});

api.post('/add-money', requireAuth, (req: ApiRequest<'/api/add-money'>, res: AuthedResponse<'/api/add-money'>) => {
  const email = res.locals.email;
  const { amountNGN } = req.body;
  console.log('Add money:', email, amountNGN);

  const amount = Math.round(Number(amountNGN));
  if (!Number.isFinite(amount) || amount < 100) {
    res.json({ success: false, message: 'Enter at least NGN 100' });
    return;
  }

  const rate = currentRate();
  const addedUSD = Math.round((amount / rate.ngnPerUsd) * 100) / 100;
  if (addedUSD <= 0 || addedUSD > MAX_USD) {
    res.json({ success: false, message: `Amount must convert to at most $${MAX_USD}` });
    return;
  }

  const data = readData();
  const user = data.users[email];
  if (!user) {
    res.json({ success: false, message: 'User not found' });
    return;
  }

  user.balanceUSD = Math.round((user.balanceUSD + addedUSD) * 100) / 100;
  addTx(data, email, {
    type: 'add-money',
    amountUSD: addedUSD,
    status: 'success',
    counterparty: 'OPay',
    note: `NGN ${amount.toLocaleString('en-NG')} at NGN ${rate.ngnPerUsd.toLocaleString('en-NG')}/$ (${rateLabel(rate)}, simulated OPay)`,
  });
  writeData(data);

  res.json({
    success: true,
    balanceUSD: user.balanceUSD,
    addedUSD,
    amountNGN: amount,
    ...rateFields(rate),
  });
});

api.post('/cash-out', requireAuth, (req: ApiRequest<'/api/cash-out'>, res: AuthedResponse<'/api/cash-out'>) => {
  const email = res.locals.email;
  const { amountUSD } = req.body;
  console.log('Cash out:', email, amountUSD);

  const amount = usd(amountUSD);
  if (!amount) {
    res.json({ success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
    return;
  }

  const data = readData();
  const user = data.users[email];
  if (!user) {
    res.json({ success: false, message: 'User not found' });
    return;
  }
  if (amount > user.balanceUSD) {
    res.json({ success: false, message: 'Not enough balance' });
    return;
  }

  const rate = currentRate();
  const amountNGN = Math.round(amount * rate.ngnPerUsd);
  user.balanceUSD = Math.round((user.balanceUSD - amount) * 100) / 100;
  addTx(data, email, {
    type: 'cash-out',
    amountUSD: amount,
    status: 'success',
    counterparty: 'Bank / OPay',
    note: `NGN ${amountNGN.toLocaleString('en-NG')} at NGN ${rate.ngnPerUsd.toLocaleString('en-NG')}/$ (${rateLabel(rate)}, simulated payout)`,
  });
  writeData(data);

  res.json({
    success: true,
    balanceUSD: user.balanceUSD,
    removedUSD: amount,
    amountNGN,
    ...rateFields(rate),
  });
});

/* ---------- Fiber: receive to your ztr_ identity ---------- */

function fiberOff(res: Response): boolean {
  if (fiberEnabled) return false;
  res.json({ success: false, message: 'Fiber payments are not available right now' });
  return true;
}

/** Signed-in user asks for a Fiber invoice to their own ztr_ identity. */
api.post('/receive', requireAuth, async (req: ApiRequest<'/api/receive'>, res: AuthedResponse<'/api/receive'>) => {
  if (fiberOff(res)) return;
  const amountUSD = usd(req.body.amountUSD);
  const user = readData().users[res.locals.email];
  if (!amountUSD) {
    res.json({ success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
    return;
  }
  if (!user?.fiberId) {
    res.json({ success: false, message: 'User not found' });
    return;
  }
  try {
    res.json({ success: true, invoice: await createUserInvoice(user.email, user.fiberId, amountUSD) });
  } catch (err) {
    console.error('[Fiber] receive failed', err);
    res.json({ success: false, message: 'Could not create a Fiber invoice. Try again.' });
  }
});

/** Testnet: a second Fiber node pays test dollars to the signed-in user's ztr_ identity. */
api.post('/faucet', requireAuth, async (_req: ApiRequest<'/api/faucet'>, res: AuthedResponse<'/api/faucet'>) => {
  const email = res.locals.email;
  const user = readData().users[email];
  if (!user?.fiberId) {
    res.json({ success: false, message: 'User not found' });
    return;
  }
  const result = await claimTestDollars(email, user.fiberId);
  if (!result.ok) {
    res.json({ success: false, message: result.message });
    return;
  }
  res.json({
    success: true,
    balanceUSD: readData().users[email]?.balanceUSD ?? 0,
    amountUSD: result.amountUSD,
    paymentHash: result.paymentHash,
    faucet: faucetInfo(email),
  });
});

/** Status of a Zitere invoice. Public: the payment hash is unguessable and nothing private is returned. */
api.get('/invoice/:paymentHash', (req: Request<{ paymentHash: string }>, res: Response<InvoiceStatusResponse>) => {
  const inv = readData().invoices[req.params.paymentHash];
  if (!inv) {
    res.json({ success: false, message: 'Invoice not found' });
    return;
  }
  const expired = inv.status === 'open' && Date.parse(inv.expiresAt) < Date.now();
  res.json({ success: true, status: expired ? 'expired' : inv.status });
});

/* ---------- Fiber: public pay page for a ztr_ identity ---------- */

api.get('/pay/:fiberId', (req: Request<{ fiberId: string }>, res: Response<PayProfileResponse>) => {
  const key = recipientKey(req.params.fiberId);
  const user = key ? findRecipient(readData(), key) : undefined;
  if (!user?.fiberId) {
    res.json({ success: false, message: 'No Zitere user with that ID' });
    return;
  }
  res.json({
    success: true,
    fiberId: user.fiberId,
    asset: asset(),
    ...(user.fullName ? { fullName: user.fullName } : {}),
    ...(user.username ? { username: user.username } : {}),
  });
});

/** Anyone can request an invoice to pay a ztr_ identity; it is credited to that user when paid. */
api.post(
  '/pay/:fiberId/invoice',
  async (req: Request<{ fiberId: string }, PayInvoiceResponse, Partial<PayInvoiceRequest>>, res: Response<PayInvoiceResponse>) => {
    if (fiberOff(res)) return;
    const amountUSD = usd(req.body.amountUSD);
    const key = recipientKey(req.params.fiberId);
    const user = key ? findRecipient(readData(), key) : undefined;
    if (!user?.fiberId) {
      res.json({ success: false, message: 'No Zitere user with that ID' });
      return;
    }
    if (!amountUSD) {
      res.json({ success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
      return;
    }
    try {
      res.json({ success: true, invoice: await createUserInvoice(user.email, user.fiberId, amountUSD) });
    } catch (err) {
      console.error('[Fiber] pay invoice failed', err);
      res.json({ success: false, message: 'Could not create a Fiber invoice. Try again.' });
    }
  },
);

/* ---------- Fiber: send ---------- */

/**
 * Send dollars to a ztr_ ID (inside Zitere, instant) or pay any Fiber invoice
 * (over Fiber Network from Zitere's node; invoices from another Zitere user settle inside Zitere).
 */
api.post('/send', requireAuth, async (req: ApiRequest<'/api/send'>, res: AuthedResponse<'/api/send'>) => {
  const email = res.locals.email;
  const to = typeof req.body.to === 'string' ? req.body.to.trim() : '';
  if (!to) {
    res.json({ success: false, message: 'Enter an @username or ztr_ ID, or paste a Fiber invoice' });
    return;
  }

  // 1. ztr_ ID or @username: move dollars between two Zitere users.
  const key = recipientKey(to);
  if (key) {
    const amountUSD = usd(req.body.amountUSD);
    if (!amountUSD) {
      res.json({ success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
      return;
    }
    const data = readData();
    const from = data.users[email];
    const recipient = findRecipient(data, key);
    if (!from || !recipient) {
      res.json({ success: false, message: noSuchUser(key) });
      return;
    }
    if (recipient.email === email) {
      res.json({ success: false, message: 'That is your own ID' });
      return;
    }
    if (amountUSD > from.balanceUSD) {
      res.json({ success: false, message: 'Not enough balance' });
      return;
    }
    from.balanceUSD -= amountUSD;
    recipient.balanceUSD += amountUSD;
    const tx = addTx(data, email, { type: 'send', amountUSD, status: 'success', counterparty: recipient.fiberId });
    addTx(data, recipient.email, { type: 'receive', amountUSD, status: 'success', counterparty: from.fiberId });
    writeData(data);
    res.json({ success: true, balanceUSD: from.balanceUSD, tx });
    return;
  }

  // 2. Fiber invoice.
  if (fiberOff(res)) return;
  let parsed;
  try {
    parsed = await parseInvoice(to);
  } catch {
    res.json({ success: false, message: 'That is not a valid Fiber invoice or ztr_ ID' });
    return;
  }
  if (!parsed.rightAsset) {
    res.json({ success: false, message: `Zitere can only pay invoices in ${asset().name}` });
    return;
  }
  if (parsed.expired) {
    res.json({ success: false, message: 'That invoice has expired' });
    return;
  }
  if (!usd(parsed.amountUSD)) {
    res.json({ success: false, message: `Invoice amount must be between $0.01 and $${MAX_USD}` });
    return;
  }
  const amountUSD = parsed.amountUSD;

  // 2a. Issued by Zitere's own node: another Zitere user's invoice, settle inside Zitere.
  if (parsed.ours) {
    const data = readData();
    const from = data.users[email];
    const inv = data.invoices[parsed.paymentHash];
    const recipient = inv ? data.users[inv.email] : undefined;
    if (!from || !inv || !recipient || inv.status !== 'open') {
      res.json({ success: false, message: 'That invoice is already paid or no longer valid' });
      return;
    }
    if (recipient.email === email) {
      res.json({ success: false, message: 'That is your own invoice' });
      return;
    }
    if (amountUSD > from.balanceUSD) {
      res.json({ success: false, message: 'Not enough balance' });
      return;
    }
    from.balanceUSD -= amountUSD;
    recipient.balanceUSD += amountUSD;
    inv.status = 'paid';
    const tx = addTx(data, email, { type: 'send', amountUSD, status: 'success', counterparty: recipient.fiberId });
    inv.txId = addTx(data, recipient.email, {
      type: 'receive',
      amountUSD,
      status: 'success',
      counterparty: from.fiberId,
    }).id;
    writeData(data);
    // Stop the invoice being paid a second time from outside Zitere.
    fiberRpc('cancel_invoice', [{ payment_hash: parsed.paymentHash }]).catch(() => {});
    res.json({ success: true, balanceUSD: from.balanceUSD, tx });
    return;
  }

  // 2b. External invoice: hold the amount, pay over Fiber, refund if it fails.
  let txId: string;
  {
    const data = readData();
    const from = data.users[email];
    if (!from || amountUSD > from.balanceUSD) {
      res.json({ success: false, message: 'Not enough balance' });
      return;
    }
    from.balanceUSD -= amountUSD;
    txId = addTx(data, email, {
      type: 'send',
      amountUSD,
      status: 'pending',
      counterparty: 'Fiber Network',
      paymentHash: parsed.paymentHash,
      onFiber: true,
    }).id;
    writeData(data);
  }

  let ok = false;
  let failure = '';
  try {
    const result = await payInvoice(to);
    ok = result.status === 'Success';
    failure = result.failed_error ?? result.status;
  } catch (err) {
    failure = err instanceof Error ? err.message : String(err);
  }

  const data = readData();
  const from = data.users[email];
  const tx = findTx(data, email, txId);
  if (!from || !tx) {
    res.json({ success: false, message: 'User not found' });
    return;
  }
  if (ok) {
    tx.status = 'success';
    console.log(`[Fiber] paid $${amountUSD} for ${from.fiberId} (${parsed.paymentHash})`);
  } else {
    tx.status = 'failed';
    tx.note = 'Refunded';
    from.balanceUSD += amountUSD;
    console.warn('[Fiber] payment failed, refunded', parsed.paymentHash, failure);
  }
  writeData(data);
  if (ok) res.json({ success: true, balanceUSD: from.balanceUSD, tx });
  else res.json({ success: false, message: 'The Fiber payment did not go through. Your money was returned.' });
});


/* ---------- batch pay (ztr_ only) ---------- */

const MAX_BATCH = 20;

/**
 * Pay several Zitere users in one request. Only ztr_ IDs (internal settlement).
 * Processes in order; stops spending when balance runs out but still reports each row.
 */
api.post('/batch-send', requireAuth, (req: ApiRequest<'/api/batch-send'>, res: AuthedResponse<'/api/batch-send'>) => {
  const email = res.locals.email;
  const raw = Array.isArray(req.body.payments) ? req.body.payments : null;
  if (!raw || raw.length === 0) {
    res.json({ success: false, message: 'Add at least one payment' });
    return;
  }
  if (raw.length > MAX_BATCH) {
    res.json({ success: false, message: `At most ${MAX_BATCH} payments per batch` });
    return;
  }

  const data = readData();
  const from = data.users[email];
  if (!from) {
    res.status(401).json({ success: false, message: 'Please sign in again' });
    return;
  }

  const results: {
    index: number;
    to: string;
    amountUSD: number;
    success: boolean;
    message: string;
    tx?: ReturnType<typeof addTx>;
  }[] = [];
  let sentCount = 0;
  let failedCount = 0;
  let totalSentUSD = 0;

  raw.forEach((item, index) => {
    const to = recipientKey(item?.to);
    const amountUSD = usd(item?.amountUSD);
    if (!to) {
      failedCount += 1;
      results.push({ index, to: String(item?.to ?? ''), amountUSD: amountUSD ?? 0, success: false, message: 'Need an @username or ztr_ ID' });
      return;
    }
    if (!amountUSD) {
      failedCount += 1;
      results.push({ index, to, amountUSD: 0, success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
      return;
    }
    const recipient = findRecipient(data, to);
    if (!recipient) {
      failedCount += 1;
      results.push({ index, to, amountUSD, success: false, message: noSuchUser(to) });
      return;
    }
    if (recipient.email === email) {
      failedCount += 1;
      results.push({ index, to, amountUSD, success: false, message: 'That is your own ID' });
      return;
    }
    if (amountUSD > from.balanceUSD) {
      failedCount += 1;
      results.push({ index, to, amountUSD, success: false, message: 'Not enough balance' });
      return;
    }
    from.balanceUSD = Math.round((from.balanceUSD - amountUSD) * 100) / 100;
    recipient.balanceUSD = Math.round((recipient.balanceUSD + amountUSD) * 100) / 100;
    const tx = addTx(data, email, {
      type: 'send',
      amountUSD,
      status: 'success',
      counterparty: recipient.fiberId,
      note: 'Batch pay',
    });
    addTx(data, recipient.email, {
      type: 'receive',
      amountUSD,
      status: 'success',
      counterparty: from.fiberId,
      note: 'Batch pay',
    });
    sentCount += 1;
    totalSentUSD = Math.round((totalSentUSD + amountUSD) * 100) / 100;
    results.push({ index, to, amountUSD, success: true, message: 'Sent', tx });
  });

  writeData(data);
  res.json({
    success: true,
    balanceUSD: from.balanceUSD,
    results,
    sentCount,
    failedCount,
    totalSentUSD,
  });
});

/* ---------- savings vaults ---------- */

const MAX_VAULTS = 20;

function cleanVaultName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim().slice(0, 40);
  return name.length >= 1 ? name : null;
}

/** Unlock time as ISO, undefined when none was given, null when it is invalid or not in the future. */
function parseUnlock(raw: unknown): string | null | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const d = typeof raw === 'string' ? Date.parse(raw) : NaN;
  if (!Number.isFinite(d) || d <= Date.now()) return null;
  return new Date(d).toISOString();
}

api.post('/vaults', requireAuth, (req: ApiRequest<'/api/vaults'>, res: AuthedResponse<'/api/vaults'>) => {
  const name = cleanVaultName(req.body.name);
  if (!name) {
    res.json({ success: false, message: 'Give the vault a name' });
    return;
  }
  const unlockAt = parseUnlock(req.body.unlockAt);
  if (unlockAt === null) {
    res.json({ success: false, message: 'Pick an unlock date in the future' });
    return;
  }
  const data = readData();
  const email = res.locals.email;
  if (!data.users[email]) {
    res.status(401).json({ success: false, message: 'Please sign in again' });
    return;
  }
  const list = vaultsFor(data, email);
  if (list.length >= MAX_VAULTS) {
    res.json({ success: false, message: `At most ${MAX_VAULTS} vaults per user` });
    return;
  }
  const vault = {
    id: crypto.randomUUID(),
    name,
    balanceUSD: 0,
    createdAt: new Date().toISOString(),
    ...(unlockAt ? { unlockAt } : {}),
  };
  list.push(vault);
  writeData(data);
  res.json({ success: true, vault, vaults: list });
});

api.post('/vaults/deposit', requireAuth, (req: ApiRequest<'/api/vaults/deposit'>, res: AuthedResponse<'/api/vaults/deposit'>) => {
  const amount = usd(req.body.amountUSD);
  const vaultId = typeof req.body.vaultId === 'string' ? req.body.vaultId : '';
  if (!amount) {
    res.json({ success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
    return;
  }
  const data = readData();
  const email = res.locals.email;
  const user = data.users[email];
  const vault = vaultsFor(data, email).find((v) => v.id === vaultId);
  if (!user || !vault) {
    res.json({ success: false, message: 'Vault not found' });
    return;
  }
  if (amount > user.balanceUSD) {
    res.json({ success: false, message: 'Not enough balance' });
    return;
  }
  user.balanceUSD = Math.round((user.balanceUSD - amount) * 100) / 100;
  vault.balanceUSD = Math.round((vault.balanceUSD + amount) * 100) / 100;
  const tx = addTx(data, email, {
    type: 'vault-in',
    amountUSD: amount,
    status: 'success',
    counterparty: vault.name,
    note: `Moved into vault “${vault.name}”`,
  });
  writeData(data);
  res.json({ success: true, balanceUSD: user.balanceUSD, vault, vaults: data.vaults[email], tx });
});

api.post('/vaults/withdraw', requireAuth, (req: ApiRequest<'/api/vaults/withdraw'>, res: AuthedResponse<'/api/vaults/withdraw'>) => {
  const amount = usd(req.body.amountUSD);
  const vaultId = typeof req.body.vaultId === 'string' ? req.body.vaultId : '';
  if (!amount) {
    res.json({ success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
    return;
  }
  const data = readData();
  const email = res.locals.email;
  const user = data.users[email];
  const vault = vaultsFor(data, email).find((v) => v.id === vaultId);
  if (!user || !vault) {
    res.json({ success: false, message: 'Vault not found' });
    return;
  }
  if (vault.unlockAt && Date.parse(vault.unlockAt) > Date.now()) {
    res.json({ success: false, message: `Locked until ${new Date(vault.unlockAt).toLocaleString()}` });
    return;
  }
  if (amount > vault.balanceUSD) {
    res.json({ success: false, message: 'Not enough in this vault' });
    return;
  }
  vault.balanceUSD = Math.round((vault.balanceUSD - amount) * 100) / 100;
  user.balanceUSD = Math.round((user.balanceUSD + amount) * 100) / 100;
  const tx = addTx(data, email, {
    type: 'vault-out',
    amountUSD: amount,
    status: 'success',
    counterparty: vault.name,
    note: `Withdrew from vault “${vault.name}”`,
  });
  writeData(data);
  res.json({ success: true, balanceUSD: user.balanceUSD, vault, vaults: data.vaults[email], tx });
});

/* ---------- escrow ---------- */

function cleanNote(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const note = raw.trim().slice(0, 80);
  return note.length ? note : undefined;
}

function escrowsFor(list: StoredEscrow[], email: string): Escrow[] {
  return list
    .filter((e) => e.payerEmail === email || e.payeeEmail === email)
    .map((e) => {
      const payer = e.payerEmail === email;
      return {
        id: e.id,
        amountUSD: e.amountUSD,
        status: e.status,
        createdAt: e.createdAt,
        role: payer ? 'payer' : 'payee',
        counterparty: payer ? e.payeeFiberId : e.payerFiberId,
        ...(e.note ? { note: e.note } : {}),
      };
    });
}

api.post('/escrow', requireAuth, (req: ApiRequest<'/api/escrow'>, res: AuthedResponse<'/api/escrow'>) => {
  const email = res.locals.email;
  const to = recipientKey(req.body.to);
  const amountUSD = usd(req.body.amountUSD);
  const note = cleanNote(req.body.note);
  if (!to) {
    res.json({ success: false, message: "Enter the seller's @username or ztr_ ID" });
    return;
  }
  if (!amountUSD) {
    res.json({ success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
    return;
  }
  const data = readData();
  const from = data.users[email];
  if (!from) {
    res.status(401).json({ success: false, message: 'Please sign in again' });
    return;
  }
  const recipient = findRecipient(data, to);
  if (!recipient?.fiberId) {
    res.json({ success: false, message: noSuchUser(to) });
    return;
  }
  if (recipient.email === email) {
    res.json({ success: false, message: 'That is your own ID' });
    return;
  }
  if (amountUSD > from.balanceUSD) {
    res.json({ success: false, message: 'Not enough balance' });
    return;
  }
  from.balanceUSD = Math.round((from.balanceUSD - amountUSD) * 100) / 100;
  const escrow: StoredEscrow = {
    id: crypto.randomUUID(),
    amountUSD,
    status: 'funded',
    createdAt: new Date().toISOString(),
    payerEmail: email,
    payeeEmail: recipient.email,
    payerFiberId: from.fiberId ?? '',
    payeeFiberId: recipient.fiberId,
    ...(note ? { note } : {}),
  };
  data.escrows ??= [];
  data.escrows.unshift(escrow);
  addTx(data, email, {
    type: 'escrow-lock',
    amountUSD,
    status: 'success',
    counterparty: recipient.fiberId,
    note: note ? `Escrow · ${note}` : 'Locked in escrow',
  });
  writeData(data);
  const escrows = escrowsFor(data.escrows, email);
  res.json({ success: true, balanceUSD: from.balanceUSD, escrow: escrows[0], escrows });
});

function settleEscrow(
  email: string,
  escrowId: string,
  action: 'release' | 'refund',
): { ok: true; balanceUSD: number; escrow: Escrow; escrows: Escrow[] } | { ok: false; message: string } {
  const data = readData();
  const user = data.users[email];
  const escrow = (data.escrows ?? []).find((e) => e.id === escrowId);
  if (!user || !escrow) return { ok: false, message: 'Escrow not found' };
  if (escrow.payerEmail !== email) return { ok: false, message: 'Only the payer can do that' };
  if (escrow.status !== 'funded') return { ok: false, message: 'This escrow is already closed' };
  if (action === 'release') {
    const payee = data.users[escrow.payeeEmail];
    if (!payee) return { ok: false, message: 'The other user is gone' };
    payee.balanceUSD = Math.round((payee.balanceUSD + escrow.amountUSD) * 100) / 100;
    escrow.status = 'released';
    addTx(data, email, {
      type: 'escrow-release',
      amountUSD: 0,
      status: 'success',
      counterparty: escrow.payeeFiberId,
      note: 'Released escrow',
    });
    addTx(data, payee.email, {
      type: 'escrow-release',
      amountUSD: escrow.amountUSD,
      status: 'success',
      counterparty: escrow.payerFiberId,
      note: escrow.note ? `Escrow released · ${escrow.note}` : 'Escrow released',
    });
  } else {
    user.balanceUSD = Math.round((user.balanceUSD + escrow.amountUSD) * 100) / 100;
    escrow.status = 'refunded';
    addTx(data, email, {
      type: 'escrow-refund',
      amountUSD: escrow.amountUSD,
      status: 'success',
      counterparty: escrow.payeeFiberId,
      note: 'Escrow refunded',
    });
  }
  writeData(data);
  const escrows = escrowsFor(data.escrows ?? [], email);
  const view = escrows.find((e) => e.id === escrow.id);
  if (!view) return { ok: false, message: 'Escrow not found' };
  return { ok: true, balanceUSD: user.balanceUSD, escrow: view, escrows };
}

api.post('/escrow/release', requireAuth, (req: ApiRequest<'/api/escrow/release'>, res: AuthedResponse<'/api/escrow/release'>) => {
  const escrowId = typeof req.body.escrowId === 'string' ? req.body.escrowId : '';
  const result = settleEscrow(res.locals.email, escrowId, 'release');
  if (!result.ok) {
    res.json({ success: false, message: result.message });
    return;
  }
  res.json({ success: true, balanceUSD: result.balanceUSD, escrow: result.escrow, escrows: result.escrows });
});

api.post('/escrow/refund', requireAuth, (req: ApiRequest<'/api/escrow/refund'>, res: AuthedResponse<'/api/escrow/refund'>) => {
  const escrowId = typeof req.body.escrowId === 'string' ? req.body.escrowId : '';
  const result = settleEscrow(res.locals.email, escrowId, 'refund');
  if (!result.ok) {
    res.json({ success: false, message: result.message });
    return;
  }
  res.json({ success: true, balanceUSD: result.balanceUSD, escrow: result.escrow, escrows: result.escrows });
});
