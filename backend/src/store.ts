import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { Tx, Vault } from '@zitere/shared';
import { DATA_FILE } from './config.js';
import type { Data, StoredEscrow, StoredInvoice } from './types/index.js';

/**
 * SQLite storage with the same snapshot API as the old JSON file:
 * `readData()` → change the object → `writeData()`.
 *
 * `writeData()` commits the whole snapshot in one transaction, so a crash cannot
 * leave a half-written file. Callers must still not `await` between read and write:
 * a later `writeData()` replaces the snapshot and would drop updates that landed
 * in between. Balances are stored as integer cents.
 *
 * `DATA_FILE` ending in `.json` (the default) is stored as the sibling `.sqlite`
 * file. A leftover `data.json` is imported once when the database is created.
 */

const dbFile = sqlitePath(DATA_FILE);
fs.mkdirSync(path.dirname(dbFile), { recursive: true });

const db = new DatabaseSync(dbFile);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA busy_timeout = 5000');

// Sign-in moved from phone to email: databases created before that key users by a `phone`
// column. Rename it so old rows still load (they can no longer sign in: a phone number is
// not an email address).
const hasPhoneColumn = (table: string) =>
  (db.prepare(`PRAGMA table_info(${table})`).all() as unknown as { name: string }[]).some((c) => c.name === 'phone');
for (const table of ['users', 'sessions', 'invoices', 'history']) {
  if (hasPhoneColumn(table)) db.exec(`ALTER TABLE ${table} RENAME COLUMN phone TO email`);
}
db.exec('DROP INDEX IF EXISTS history_phone_seq');
db.exec(`
  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS users (
    email TEXT PRIMARY KEY,
    balance_cents INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    fiber_id TEXT
  );
  CREATE UNIQUE INDEX IF NOT EXISTS users_fiber_id ON users(fiber_id) WHERE fiber_id IS NOT NULL;
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS invoices (
    payment_hash TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    fiber_id TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    invoice TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    status TEXT NOT NULL,
    tx_id TEXT,
    label TEXT
  );
  CREATE TABLE IF NOT EXISTS history (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    seq INTEGER NOT NULL,
    type TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    counterparty TEXT,
    payment_hash TEXT,
    on_fiber INTEGER,
    note TEXT
  );
  CREATE INDEX IF NOT EXISTS history_email_seq ON history(email, seq DESC);
  CREATE TABLE IF NOT EXISTS vaults (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    name TEXT NOT NULL,
    balance_cents INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    unlock_at TEXT
  );
  CREATE INDEX IF NOT EXISTS vaults_email ON vaults(email);
  CREATE TABLE IF NOT EXISTS escrows (
    id TEXT PRIMARY KEY,
    payer_email TEXT NOT NULL,
    payee_email TEXT NOT NULL,
    payer_fiber_id TEXT NOT NULL,
    payee_fiber_id TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    status TEXT NOT NULL,
    note TEXT,
    created_at TEXT NOT NULL
  );
`);

// Databases created before profiles (full name + username).
const userColumns = db.prepare('PRAGMA table_info(users)').all() as unknown as { name: string }[];
if (!userColumns.some((c) => c.name === 'full_name')) db.exec('ALTER TABLE users ADD COLUMN full_name TEXT');
if (!userColumns.some((c) => c.name === 'username')) db.exec('ALTER TABLE users ADD COLUMN username TEXT');
if (!userColumns.some((c) => c.name === 'referral_code')) db.exec('ALTER TABLE users ADD COLUMN referral_code TEXT');
if (!userColumns.some((c) => c.name === 'referred_by')) db.exec('ALTER TABLE users ADD COLUMN referred_by TEXT');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_username ON users(username) WHERE username IS NOT NULL');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_referral_code ON users(referral_code) WHERE referral_code IS NOT NULL');

// Databases created before invoices had a label column.
const invoiceColumns = db.prepare('PRAGMA table_info(invoices)').all() as unknown as { name: string }[];
if (!invoiceColumns.some((c) => c.name === 'label')) db.exec('ALTER TABLE invoices ADD COLUMN label TEXT');

const insertUser = db.prepare(
  'INSERT INTO users (email, balance_cents, created_at, fiber_id, full_name, username, referral_code, referred_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
);
const insertSession = db.prepare('INSERT INTO sessions (token_hash, email, expires_at) VALUES (?, ?, ?)');
const insertInvoice = db.prepare(
  `INSERT INTO invoices (payment_hash, email, fiber_id, amount_cents, invoice, created_at, expires_at, status, tx_id, label)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
);
const insertTx = db.prepare(
  `INSERT INTO history (id, email, seq, type, amount_cents, status, created_at, counterparty, payment_hash, on_fiber, note)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
);
const insertVault = db.prepare(
  `INSERT INTO vaults (id, email, name, balance_cents, created_at, unlock_at)
   VALUES (?, ?, ?, ?, ?, ?)`,
);
const insertEscrow = db.prepare(
  `INSERT INTO escrows (id, payer_email, payee_email, payer_fiber_id, payee_fiber_id, amount_cents, status, note, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
);
const markImported = db.prepare(`INSERT INTO meta (key, value) VALUES ('json_import', 'done')`);

importLegacyJson();

function sqlitePath(file: string): string {
  if (file.endsWith('.sqlite') || file.endsWith('.db')) return file;
  if (file.endsWith('.json')) return `${file.slice(0, -'.json'.length)}.sqlite`;
  return `${file}.sqlite`;
}

function legacyJsonPath(file: string): string | null {
  if (file.endsWith('.json')) return file;
  if (file.endsWith('.sqlite')) return `${file.slice(0, -'.sqlite'.length)}.json`;
  return null;
}

function cents(amount: number): number {
  return Math.round(amount * 100);
}

function dollars(centsValue: number): number {
  return centsValue / 100;
}

function str(value: string | undefined | null): string | null {
  return value == null || value === '' ? null : value;
}

function rows<T>(sql: string): T[] {
  return db.prepare(sql).all() as unknown as T[];
}

type UserRow = {
  email: string;
  balance_cents: number;
  created_at: string;
  fiber_id: string | null;
  full_name: string | null;
  username: string | null;
  referral_code: string | null;
  referred_by: string | null;
};

type SessionRow = { token_hash: string; email: string; expires_at: number };

type InvoiceRow = {
  payment_hash: string;
  email: string;
  fiber_id: string;
  amount_cents: number;
  invoice: string;
  created_at: string;
  expires_at: string;
  status: 'open' | 'paid' | 'expired';
  tx_id: string | null;
  label: string | null;
};

type HistoryRow = {
  id: string;
  email: string;
  seq: number;
  type: Tx['type'];
  amount_cents: number;
  status: Tx['status'];
  created_at: string;
  counterparty: string | null;
  payment_hash: string | null;
  on_fiber: number | null;
  note: string | null;
};

function readUsers(): Data['users'] {
  const users: Data['users'] = {};
  for (const row of rows<UserRow>(
    'SELECT email, balance_cents, created_at, fiber_id, full_name, username, referral_code, referred_by FROM users',
  )) {
    users[row.email] = {
      email: row.email,
      balanceUSD: dollars(row.balance_cents),
      createdAt: row.created_at,
      ...(row.fiber_id ? { fiberId: row.fiber_id } : {}),
      ...(row.full_name ? { fullName: row.full_name } : {}),
      ...(row.username ? { username: row.username } : {}),
      ...(row.referral_code ? { referralCode: row.referral_code } : {}),
      ...(row.referred_by ? { referredBy: row.referred_by } : {}),
    };
  }
  return users;
}

function readSessions(): Data['sessions'] {
  const sessions: Data['sessions'] = {};
  for (const row of rows<SessionRow>('SELECT token_hash, email, expires_at FROM sessions')) {
    sessions[row.token_hash] = { email: row.email, expiresAt: row.expires_at };
  }
  return sessions;
}

function readInvoices(): Data['invoices'] {
  const invoices: Data['invoices'] = {};
  for (const row of rows<InvoiceRow>(
    'SELECT payment_hash, email, fiber_id, amount_cents, invoice, created_at, expires_at, status, tx_id, label FROM invoices',
  )) {
    invoices[row.payment_hash] = {
      email: row.email,
      fiberId: row.fiber_id,
      amountUSD: dollars(row.amount_cents),
      invoice: row.invoice,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      status: row.status,
      ...(row.tx_id ? { txId: row.tx_id } : {}),
      ...(row.label ? { label: row.label } : {}),
    };
  }
  return invoices;
}

function readHistory(): Data['history'] {
  const history: Data['history'] = {};
  for (const row of rows<HistoryRow>(
    `SELECT id, email, seq, type, amount_cents, status, created_at, counterparty, payment_hash, on_fiber, note
       FROM history ORDER BY email, seq DESC`,
  )) {
    const tx: Tx = {
      id: row.id,
      type: row.type,
      amountUSD: dollars(row.amount_cents),
      status: row.status,
      createdAt: row.created_at,
      ...(row.counterparty ? { counterparty: row.counterparty } : {}),
      ...(row.payment_hash ? { paymentHash: row.payment_hash } : {}),
      ...(row.on_fiber ? { onFiber: true } : {}),
      ...(row.note ? { note: row.note } : {}),
    };
    const transactions = history[row.email] ??= [];
    transactions.push(tx);
  }
  return history;
}

type VaultRow = {
  id: string;
  email: string;
  name: string;
  balance_cents: number;
  created_at: string;
  unlock_at: string | null;
};

function readVaults(): Data['vaults'] {
  const vaults: Data['vaults'] = {};
  for (const row of rows<VaultRow>(
    'SELECT id, email, name, balance_cents, created_at, unlock_at FROM vaults ORDER BY email, created_at',
  )) {
    const list = vaults[row.email] ??= [];
    list.push({
      id: row.id,
      name: row.name,
      balanceUSD: dollars(row.balance_cents),
      createdAt: row.created_at,
      ...(row.unlock_at ? { unlockAt: row.unlock_at } : {}),
    });
  }
  return vaults;
}

function readEscrows(): StoredEscrow[] {
  return rows<{
    id: string;
    payer_email: string;
    payee_email: string;
    payer_fiber_id: string;
    payee_fiber_id: string;
    amount_cents: number;
    status: StoredEscrow['status'];
    note: string | null;
    created_at: string;
  }>(
    'SELECT id, payer_email, payee_email, payer_fiber_id, payee_fiber_id, amount_cents, status, note, created_at FROM escrows ORDER BY created_at DESC',
  ).map((row) => ({
    id: row.id,
    payerEmail: row.payer_email,
    payeeEmail: row.payee_email,
    payerFiberId: row.payer_fiber_id,
    payeeFiberId: row.payee_fiber_id,
    amountUSD: dollars(row.amount_cents),
    status: row.status,
    createdAt: row.created_at,
    ...(row.note ? { note: row.note } : {}),
  }));
}

export function readData(): Data {
  return {
    users: readUsers(),
    sessions: readSessions(),
    invoices: readInvoices(),
    history: readHistory(),
    vaults: readVaults(),
    escrows: readEscrows(),
  };
}

export function writeData(data: Data): void {
  for (const user of Object.values(data.users)) user.balanceUSD = dollars(cents(user.balanceUSD));
  for (const inv of Object.values(data.invoices)) inv.amountUSD = dollars(cents(inv.amountUSD));
  for (const txs of Object.values(data.history)) for (const tx of txs) tx.amountUSD = dollars(cents(tx.amountUSD));
  for (const list of Object.values(data.vaults ?? {})) for (const v of list) v.balanceUSD = dollars(cents(v.balanceUSD));
  for (const escrow of data.escrows ?? []) escrow.amountUSD = dollars(cents(escrow.amountUSD));

  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('DELETE FROM history');
    db.exec('DELETE FROM vaults');
    db.exec('DELETE FROM escrows');
    db.exec('DELETE FROM invoices');
    db.exec('DELETE FROM sessions');
    db.exec('DELETE FROM users');

    for (const [email, user] of Object.entries(data.users)) {
      insertUser.run(
        email,
        cents(user.balanceUSD),
        user.createdAt,
        str(user.fiberId),
        str(user.fullName),
        str(user.username),
        str(user.referralCode),
        str(user.referredBy),
      );
    }
    for (const [tokenHash, session] of Object.entries(data.sessions)) {
      insertSession.run(tokenHash, session.email, session.expiresAt);
    }
    for (const [paymentHash, inv] of Object.entries(data.invoices)) {
      insertInvoice.run(
        paymentHash,
        inv.email,
        inv.fiberId,
        cents(inv.amountUSD),
        inv.invoice,
        inv.createdAt,
        inv.expiresAt,
        inv.status,
        str(inv.txId),
        str(inv.label),
      );
    }
    for (const [email, txs] of Object.entries(data.history)) {
      txs.forEach((tx, index) => {
        insertTx.run(
          tx.id,
          email,
          txs.length - index,
          tx.type,
          cents(tx.amountUSD),
          tx.status,
          tx.createdAt,
          str(tx.counterparty),
          str(tx.paymentHash),
          tx.onFiber ? 1 : null,
          str(tx.note),
        );
      });
    }
    for (const [email, list] of Object.entries(data.vaults ?? {})) {
      for (const vault of list) {
        insertVault.run(
          vault.id,
          email,
          vault.name,
          cents(vault.balanceUSD),
          vault.createdAt,
          vault.unlockAt ?? null,
        );
      }
    }
    for (const escrow of data.escrows ?? []) {
      insertEscrow.run(
        escrow.id,
        escrow.payerEmail,
        escrow.payeeEmail,
        escrow.payerFiberId,
        escrow.payeeFiberId,
        cents(escrow.amountUSD),
        escrow.status,
        escrow.note ?? null,
        escrow.createdAt,
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

/** Adds a history entry for a user (newest first) and returns it. */
export function addTx(data: Data, email: string, tx: Omit<Tx, 'id' | 'createdAt'>): Tx {
  const entry: Tx = { id: randomUUID(), createdAt: new Date().toISOString(), ...tx };
  const history = data.history[email] ??= [];
  history.unshift(entry);
  return entry;
}

export function findTx(data: Data, email: string, id: string): Tx | undefined {
  return data.history[email]?.find((t) => t.id === id);
}

/** Finds the user with a username (stored lower-case). */
export function findByUsername(data: Data, username: string) {
  const name = username.toLowerCase();
  return Object.values(data.users).find((u) => u.username === name);
}

/** Finds the user that owns a ztr_ identity. */
export function findByFiberId(data: Data, fiberId: string) {
  return Object.values(data.users).find((u) => u.fiberId === fiberId);
}

/** Finds the user that owns a referral code. */
export function findByReferralCode(data: Data, code: string) {
  const c = code.toLowerCase();
  return Object.values(data.users).find((u) => u.referralCode === c);
}

/** Ensure the vaults array for an email exists. */
export function vaultsFor(data: Data, email: string): Vault[] {
  if (!data.vaults) data.vaults = {};
  if (!data.vaults[email]) data.vaults[email] = [];
  return data.vaults[email];
}

function importLegacyJson(): void {
  const done = db.prepare(`SELECT value FROM meta WHERE key = 'json_import'`).get() as unknown as
    | { value: string }
    | undefined;
  if (done) return;

  const jsonFile = legacyJsonPath(DATA_FILE);
  if (jsonFile && fs.existsSync(jsonFile)) {
    try {
      const raw = JSON.parse(fs.readFileSync(jsonFile, 'utf8')) as Partial<Data>;
      const data: Data = {
        users: raw.users ?? {},
        // Legacy files key users by phone; old sessions are dropped (phone sign-in is gone).
        sessions: {},
        invoices: Object.fromEntries(
          Object.entries(raw.invoices ?? {}).map(([k, inv]) => {
            const legacy = inv as StoredInvoice & { phone?: string };
            return [k, { ...legacy, email: legacy.email ?? legacy.phone ?? '' }];
          }),
        ),
        history: raw.history ?? {},
        vaults: raw.vaults ?? {},
        escrows: raw.escrows ?? [],
      };
      const hasRows =
        Object.keys(data.users).length +
          Object.keys(data.sessions).length +
          Object.keys(data.invoices).length +
          Object.keys(data.history).length +
          Object.keys(data.vaults).length +
          data.escrows.length >
        0;
      if (hasRows) {
        writeData(data);
        console.log(`[store] imported ${jsonFile} into ${dbFile}`);
      }
    } catch (err) {
      console.warn('[store] could not import data.json; will retry next start', err);
      return;
    }
  }

  markImported.run();
}
