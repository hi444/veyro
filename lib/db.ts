import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import path from "node:path";

/* All database access goes through this file.
   - With DATABASE_URL set (production on Vercel, e.g. Neon Postgres), it uses that database.
   - Without it (on your computer), it uses PGlite: a real Postgres that keeps its data in ./data/pglite.
   Queries are written with ? placeholders; they are turned into $1, $2 … here. */

const SCHEMA = `
CREATE TABLE IF NOT EXISTS businesses (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  industry TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#3b16ff',
  logo TEXT,
  stamps_required INTEGER NOT NULL DEFAULT 10,
  reward TEXT NOT NULL,
  join_bonus INTEGER NOT NULL DEFAULT 1,
  ask_birthday INTEGER NOT NULL DEFAULT 1,
  headline TEXT,
  onboarded INTEGER NOT NULL DEFAULT 0,
  trial_ends_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL
);
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS subscription_status TEXT;
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS current_period_end BIGINT;
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS login_codes (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  payload TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS login_codes_email ON login_codes(email);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  code TEXT UNIQUE NOT NULL,
  first_name TEXT NOT NULL,
  birthday TEXT,
  stamps INTEGER NOT NULL DEFAULT 0,
  total_visits INTEGER NOT NULL DEFAULT 0,
  rewards_redeemed INTEGER NOT NULL DEFAULT 0,
  last_visit_at BIGINT,
  last_stamp_at BIGINT,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS customers_business ON customers(business_id);
CREATE TABLE IF NOT EXISTS events (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_business_time ON events(business_id, created_at);
`;

type Param = string | number | null;
type Row = Record<string, unknown>;
type Exec = (sql: string, params: Param[]) => Promise<Row[]>;
type Driver = { exec: Exec; transaction<T>(fn: (e: Exec) => Promise<T>): Promise<T> };

const g = globalThis as unknown as { __veyroDriver?: Promise<Driver> };
const txStore = new AsyncLocalStorage<Exec>();

async function connectPostgres(url: string): Promise<Driver> {
  const postgres = (await import("postgres")).default;
  const sql = postgres(url, {
    max: 5,
    prepare: false, // works with connection poolers such as Neon's
    onnotice: () => {}, // hide "column already exists, skipping" notices from the startup schema
    types: {
      bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
    },
  });
  await sql.unsafe(SCHEMA);
  const wrap = (s: typeof sql): Exec => async (q, p) => (await s.unsafe(q, p as never[])) as unknown as Row[];
  return {
    exec: wrap(sql),
    transaction: (fn) => sql.begin((t) => fn(wrap(t as unknown as typeof sql))) as unknown as Promise<never>,
  };
}

async function connectLocal(): Promise<Driver> {
  const { PGlite, types } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR || path.join(process.cwd(), "data", "pglite");
  const db = await PGlite.create(dir, { parsers: { [types.INT8]: (v: string) => Number(v) } });
  await db.exec(SCHEMA);
  type Q = { query: (q: string, p: Param[]) => Promise<{ rows: unknown[] }> };
  const wrap = (s: Q): Exec => async (q, p) => (await s.query(q, p)).rows as Row[];
  return {
    exec: wrap(db as unknown as Q),
    transaction: (fn) => db.transaction((t) => fn(wrap(t as unknown as Q))),
  };
}

function driver() {
  if (!g.__veyroDriver) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url && process.env.VERCEL) throw new Error("DATABASE_URL is not set. Add a Postgres database in Vercel → Storage.");
    g.__veyroDriver = url ? connectPostgres(url) : connectLocal();
    g.__veyroDriver.catch(() => (g.__veyroDriver = undefined));
  }
  return g.__veyroDriver;
}

function toPg(sql: string) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

async function exec(sql: string, params: Param[]) {
  const inTx = txStore.getStore();
  if (inTx) return inTx(toPg(sql), params);
  return (await driver()).exec(toPg(sql), params);
}

export async function one<T>(sql: string, ...params: Param[]): Promise<T | undefined> {
  return (await exec(sql, params))[0] as T | undefined;
}

export async function all<T>(sql: string, ...params: Param[]): Promise<T[]> {
  return (await exec(sql, params)) as T[];
}

/* For INSERT … RETURNING id, UPDATE and DELETE. Returns any rows the statement gives back. */
export async function run(sql: string, ...params: Param[]): Promise<Row[]> {
  return exec(sql, params);
}

/* Runs fn as one transaction: every query inside it commits together or not at all. */
export async function tx<T>(fn: () => Promise<T>): Promise<T> {
  if (txStore.getStore()) return fn();
  return (await driver()).transaction((e) => txStore.run(e, fn));
}

export type Business = {
  id: number;
  slug: string;
  name: string;
  industry: string;
  color: string;
  logo: string | null;
  stamps_required: number;
  reward: string;
  join_bonus: number;
  ask_birthday: number;
  headline: string | null;
  onboarded: number;
  trial_ends_at: number;
  created_at: number;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
  current_period_end: number | null;
};

export type Customer = {
  id: number;
  business_id: number;
  code: string;
  first_name: string;
  birthday: string | null;
  stamps: number;
  total_visits: number;
  rewards_redeemed: number;
  last_visit_at: number | null;
  last_stamp_at: number | null;
  created_at: number;
};
