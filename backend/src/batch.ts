import type { Router } from 'express';
import type { ApiRequest, AuthedResponse } from './types/index.js';
import { addTx, findByFiberId, readData, writeData } from './store.js';

// These constants mirror routes.ts — keep in sync.
const MAX_USD = 1000;
const FIBER_ID = /^ztr_[a-z0-9-]{4,40}$/i;
const BATCH_MAX = 20;

function usd(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 && n <= MAX_USD ? Math.round(n * 100) / 100 : null;
}

function normaliseRecipient(raw: string): string {
  const to = raw.trim();
  return FIBER_ID.test(to) ? to.toLowerCase() : to;
}

type RequireAuth = (req: any, res: any, next: any) => void;

/**
 * Pay several ztr_ IDs in one request (payroll / batch). Fiber invoices are not
 * supported here — use /api/send for those.
 */
export function registerBatchRoutes(api: Router, requireAuth: RequireAuth): void {
  api.post('/batch-send', requireAuth, (req: ApiRequest<'/api/batch-send'>, res: AuthedResponse<'/api/batch-send'>) => {
    const email = res.locals.email;
    const raw = Array.isArray(req.body.payments) ? req.body.payments : [];
    if (raw.length === 0) {
      res.json({ success: false, message: 'Add at least one payment' });
      return;
    }
    if (raw.length > BATCH_MAX) {
      res.json({ success: false, message: `At most ${BATCH_MAX} payments per batch` });
      return;
    }

    type Row = { index: number; to: string; amountUSD: number };
    const rows: Row[] = [];
    for (let i = 0; i < raw.length; i++) {
      const item = raw[i] as { to?: unknown; amountUSD?: unknown };
      const to = normaliseRecipient(typeof item.to === 'string' ? item.to : '');
      const amountUSD = usd(item.amountUSD);
      if (!to || !FIBER_ID.test(to)) {
        res.json({ success: false, message: `Row ${i + 1}: paste a ztr_ ID (invoices are not supported in batch)` });
        return;
      }
      if (!amountUSD) {
        res.json({ success: false, message: `Row ${i + 1}: amount must be between $0.01 and $${MAX_USD}` });
        return;
      }
      rows.push({ index: i, to, amountUSD });
    }

    const data = readData();
    const from = data.users[email];
    if (!from) {
      res.json({ success: false, message: 'User not found' });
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

    for (const row of rows) {
      if (row.to === from.fiberId) {
        results.push({ index: row.index, to: row.to, amountUSD: row.amountUSD, success: false, message: 'That is your own ID' });
        failedCount += 1;
        continue;
      }
      const recipient = findByFiberId(data, row.to);
      if (!recipient) {
        results.push({ index: row.index, to: row.to, amountUSD: row.amountUSD, success: false, message: `No Zitere user with ${row.to}` });
        failedCount += 1;
        continue;
      }
      if (row.amountUSD > from.balanceUSD) {
        results.push({ index: row.index, to: row.to, amountUSD: row.amountUSD, success: false, message: 'Not enough balance' });
        failedCount += 1;
        continue;
      }
      from.balanceUSD = Math.round((from.balanceUSD - row.amountUSD) * 100) / 100;
      recipient.balanceUSD = Math.round((recipient.balanceUSD + row.amountUSD) * 100) / 100;
      const tx = addTx(data, email, {
        type: 'send',
        amountUSD: row.amountUSD,
        status: 'success',
        counterparty: recipient.fiberId,
        note: 'Batch pay',
      });
      addTx(data, recipient.email, {
        type: 'receive',
        amountUSD: row.amountUSD,
        status: 'success',
        counterparty: from.fiberId,
        note: 'Batch pay',
      });
      results.push({ index: row.index, to: row.to, amountUSD: row.amountUSD, success: true, message: 'Sent', tx });
      sentCount += 1;
      totalSentUSD = Math.round((totalSentUSD + row.amountUSD) * 100) / 100;
    }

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
}
