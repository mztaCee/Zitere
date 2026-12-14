import fs from 'node:fs';
import path from 'node:path';
import type { Tx, User, Vault } from '@zitere/shared';
import type { Data, StoredInvoice } from './types/index.js';

const DATA_FILE = process.env.DATA_FILE ?? path.join(process.cwd(), 'data.json');

const empty = (): Data => ({
  users: {},
  sessions: {},
  invoices: {},
  history: {},
  vaults: {},
});

function load(): Data {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<Data>;
      return {
        users: parsed.users ?? {},
        sessions: parsed.sessions ?? {},
        invoices: parsed.invoices ?? {},
        history: parsed.history ?? {},
        vaults: parsed.vaults ?? {},
      };
    }
  } catch (err) {
    console.error('[store] failed to load', err);
  }
  return empty();
}

let cache: Data = load();

export function readData(): Data {
  return cache;
}

export function writeData(data: Data): void {
  cache = data;
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('[store] failed to persist', err);
  }
}

export function findByFiberId(data: Data, fiberId: string): User | undefined {
  return Object.values(data.users).find((u) => u.fiberId?.toLowerCase() === fiberId.toLowerCase());
}

export function findByUsername(data: Data, username: string): User | undefined {
  return Object.values(data.users).find((u) => u.username === username);
}

export function findTx(data: Data, email: string, id: string): Tx | undefined {
  return data.history[email]?.find((tx) => tx.id === id);
}

export function addTx(
  data: Data,
  email: string,
  partial: Omit<Tx, 'id' | 'createdAt'> & { id?: string; createdAt?: string },
): Tx {
  const tx: Tx = {
    id: partial.id ?? crypto.randomUUID(),
    type: partial.type,
    amountUSD: partial.amountUSD,
    status: partial.status,
    createdAt: partial.createdAt ?? new Date().toISOString(),
    counterparty: partial.counterparty,
    paymentHash: partial.paymentHash,
    onFiber: partial.onFiber,
    note: partial.note,
  };
  if (!data.history[email]) data.history[email] = [];
  data.history[email].unshift(tx);
  return tx;
}

/** Ensure the vaults array for an email exists. */
export function vaultsFor(data: Data, email: string): Vault[] {
  if (!data.vaults[email]) data.vaults[email] = [];
  return data.vaults[email];
}
