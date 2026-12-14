import type { RequestHandler } from 'express';
import { addTx, findByFiberId, readData, writeData } from './store.js';

const MAX_USD = 1000;
const MAX_BATCH = 20;
const FIBER_ID = /^ztr_[a-z0-9-]{4,40}$/i;

function usd(value: unknown): number | null {
  const n = Math.round(Number(value) * 100) / 100;
  return Number.isFinite(n) && n > 0 && n <= MAX_USD ? n : null;
}

function normaliseRecipient(raw: string): string {
  const to = raw.trim();
  if (/^[a-z0-9-]{4,40}$/i.test(to)) return `ztr_${to.toLowerCase()}`;
  return FIBER_ID.test(to) ? to.toLowerCase() : to;
}

/** POST /api/batch-send — pay several ztr_ IDs in one request (internal settlement only). */
export const batchSendHandler: RequestHandler = (req, res) => {
  const email = (res.locals as { email: string }).email;
  const raw = Array.isArray((req.body as { payments?: unknown }).payments)
    ? (req.body as { payments: { to?: string; amountUSD?: number }[] }).payments
    : null;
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
    const to = normaliseRecipient(typeof item?.to === 'string' ? item.to : '');
    const amountUSD = usd(item?.amountUSD);
    if (!to || !FIBER_ID.test(to)) {
      failedCount += 1;
      results.push({ index, to: String(item?.to ?? ''), amountUSD: amountUSD ?? 0, success: false, message: 'Need a ztr_ ID' });
      return;
    }
    if (!amountUSD) {
      failedCount += 1;
      results.push({ index, to, amountUSD: 0, success: false, message: `Enter an amount between $0.01 and $${MAX_USD}` });
      return;
    }
    if (to.toLowerCase() === (from.fiberId ?? '').toLowerCase()) {
      failedCount += 1;
      results.push({ index, to, amountUSD, success: false, message: 'That is your own ID' });
      return;
    }
    const recipient = findByFiberId(data, to);
    if (!recipient) {
      failedCount += 1;
      results.push({ index, to, amountUSD, success: false, message: `No Zitere user with the ID ${to}` });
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
};
