import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { openLocalDb } from './db/pglite';

/**
 * Development-only backend (RIMOV_LOCAL_DB=1): PGlite stored in .local-db/,
 * users from RIMOV_LOCAL_USERS ("email:password,email:password").
 * backendMode() never returns 'local' in a production build.
 */
const DIR = path.join(process.cwd(), '.local-db');
const g = globalThis as unknown as { __rimovLocalDb?: Promise<PGlite> };

export function localDb(): Promise<PGlite> {
  if (!g.__rimovLocalDb) {
    mkdirSync(DIR, { recursive: true });
    g.__rimovLocalDb = openLocalDb(path.join(DIR, 'pg'));
  }
  return g.__rimovLocalDb;
}

function secret(): string {
  if (process.env.RIMOV_LOCAL_SECRET) return process.env.RIMOV_LOCAL_SECRET;
  const file = path.join(DIR, 'session-secret');
  mkdirSync(DIR, { recursive: true });
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600 });
  return readFileSync(file, 'utf8').trim();
}

export function localUsers(): { email: string; password: string }[] {
  return (process.env.RIMOV_LOCAL_USERS ?? '')
    .split(',')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const i = pair.indexOf(':');
      return { email: pair.slice(0, i).trim().toLowerCase(), password: pair.slice(i + 1) };
    })
    .filter((u) => u.email && u.password);
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function localSignIn(email: string, password: string): Promise<{ id: string; email: string } | null> {
  const e = email.trim().toLowerCase();
  const user = localUsers().find((u) => u.email === e);
  if (!user || !safeEqual(user.password, password)) return null;
  const db = await localDb();
  const res = await db.query<{ id: string }>(
    `insert into auth.users (email) values ($1) on conflict (email) do update set email = excluded.email returning id`,
    [e],
  );
  // Local dev only: the first local user becomes the studio owner, so owner-only screens can be tried.
  await db.query(
    `insert into public.crm_internal_members (auth_user_id, email, role)
     select $1::uuid, $2, 'owner' where not exists (select 1 from public.crm_internal_members where role = 'owner' and enabled)
     on conflict do nothing`,
    [res.rows[0]!.id, e],
  );
  return { id: res.rows[0]!.id, email: e };
}

export const LOCAL_COOKIE = 'rimov_local_session';
export const LOCAL_PORTAL_COOKIE = 'rimov_local_portal';

/** Signs any small payload with the local dev secret (used by the local portal session). */
export function signLocal(payload: object) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${createHmac('sha256', secret()).update(body).digest('base64url')}`;
}

export function verifyLocal<T>(value: string | undefined): T | null {
  if (!value) return null;
  const [body, sig] = value.split('.');
  if (!body || !sig) return null;
  if (!safeEqual(sig, createHmac('sha256', secret()).update(body).digest('base64url'))) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString()) as T;
  } catch {
    return null;
  }
}
const MAX_AGE_S = 60 * 60 * 24 * 30;

export function signLocalSession(user: { id: string; email: string }) {
  const body = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + MAX_AGE_S * 1000 })).toString('base64url');
  const sig = createHmac('sha256', secret()).update(body).digest('base64url');
  return { value: `${body}.${sig}`, maxAge: MAX_AGE_S };
}

export function verifyLocalSession(value: string | undefined): { id: string; email: string } | null {
  if (!value) return null;
  const [body, sig] = value.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', secret()).update(body).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString()) as { id: string; email: string; exp: number };
    if (data.exp < Date.now()) return null;
    if (!localUsers().some((u) => u.email === data.email)) return null;
    return { id: data.id, email: data.email };
  } catch {
    return null;
  }
}
