import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { Tx } from '@zitere/shared';
import { DATA_FILE } from './config.js';
import type { Data, StoredInvoice } from './types/index.js';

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
`);

// Databases created before profiles (full name + username).
const userColumns = db.prepare('PRAGMA table_info(users)').all() as unknown as { name: string }[];
if (!userColumns.some((c) => c.name === 'full_name')) db.exec('ALTER TABLE users ADD COLUMN full_name TEXT');
if (!userColumns.some((c) => c.name === 'username')) db.exec('ALTER TABLE users ADD COLUMN username TEXT');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS users_username ON users(username) WHERE username IS NOT NULL');

// Databases created before invoices had a label column.
const invoiceColumns = db.prepare('PRAGMA table_info(invoices)').all() as unknown as { name: string }[];
if (!invoiceColumns.some((c) => c.name === 'label')) db.exec('ALTER TABLE invoices ADD COLUMN label TEXT');

const insertUser = db.prepare(
  'INSERT INTO users (email, balance_cents, created_at, fiber_id, full_name, username) VALUES (?, ?, ?, ?, ?, ?)',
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
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

function dollars(amountCents: number): number {
  return amountCents / 100;
}

interface UserRow {
  email: string;
  balance_cents: number;
  created_at: string;
  fiber_id: string | null;
  full_name: string | null;
  username: string | null;
}
interface SessionRow {
  token_hash: string;
  email: string;
  expires_at: number;
}
interface InvoiceRow {
  payment_hash: string;
  email: string;
  fiber_id: string;
  amount_cents: number;
  invoice: string;
  created_at: string;
  expires_at: string;
  status: StoredInvoice['status'];
  tx_id: string | null;
  label: string | null;
}
interface HistoryRow {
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
}

function str(value: string | undefined): string | null {
  return value ?? null;
}

function rows<T>(sql: string): T[] {
  return db.prepare(sql).all() as unknown as T[];
}

function readUsers(): Data['users'] {
  const users: Data['users'] = {};
  for (const row of rows<UserRow>('SELECT email, balance_cents, created_at, fiber_id, full_name, username FROM users')) {
    users[row.email] = {
      email: row.email,
      balanceUSD: dollars(row.balance_cents),
      createdAt: row.created_at,
      ...(row.fiber_id ? { fiberId: row.fiber_id } : {}),
      ...(row.full_name ? { fullName: row.full_name } : {}),
      ...(row.username ? { username: row.username } : {}),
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

export function readData(): Data {
  return {
    users: readUsers(),
    sessions: readSessions(),
    invoices: readInvoices(),
    history: readHistory(),
  };
}

export function writeData(data: Data): void {
  for (const user of Object.values(data.users)) user.balanceUSD = dollars(cents(user.balanceUSD));
  for (const inv of Object.values(data.invoices)) inv.amountUSD = dollars(cents(inv.amountUSD));
  for (const txs of Object.values(data.history)) for (const tx of txs) tx.amountUSD = dollars(cents(tx.amountUSD));

  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('DELETE FROM history');
    db.exec('DELETE FROM invoices');
    db.exec('DELETE FROM sessions');
    db.exec('DELETE FROM users');

    for (const [email, user] of Object.entries(data.users)) {
      insertUser.run(email, cents(user.balanceUSD), user.createdAt, str(user.fiberId), str(user.fullName), str(user.username));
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
      };
      const hasRows =
        Object.keys(data.users).length +
          Object.keys(data.sessions).length +
          Object.keys(data.invoices).length +
          Object.keys(data.history).length >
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
