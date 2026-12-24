import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';

/**
 * Local Postgres (PGlite, WASM) that runs the same Supabase migrations with a
 * small auth shim. Used for `RIMOV_LOCAL_DB=1` development and for DB tests.
 * Every call runs as the `authenticated` / `anon` role with JWT claims set, so
 * RLS and the SQL functions behave as they do on Supabase.
 */
export type RpcArgs = Record<string, unknown>;
export type LocalAuth = { role: 'authenticated'; userId: string } | { role: 'anon' };

function toParam(v: unknown): unknown {
  if (v === undefined) return null;
  // Arrays of objects are jsonb payloads; arrays of primitives are Postgres arrays (uuid[]).
  if (Array.isArray(v) && v.some((x) => x !== null && typeof x === 'object')) return JSON.stringify(v);
  if (Array.isArray(v)) return `{${v.map((x) => `"${String(x).replace(/["\\]/g, '')}"`).join(',')}}`;
  if (v !== null && typeof v === 'object') return JSON.stringify(v);
  return v;
}

export async function migrate(db: PGlite, rootDir = process.cwd()) {
  await db.exec(readFileSync(path.join(rootDir, 'supabase/local/00_supabase_shim.sql'), 'utf8'));
  await db.exec(
    'create table if not exists public._local_migrations (name text primary key, applied_at timestamptz default now())',
  );
  const dir = path.join(rootDir, 'supabase/migrations');
  const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    const done = await db.query('select 1 from public._local_migrations where name = $1', [f]);
    if (done.rows.length) continue;
    const sql = readFileSync(path.join(dir, f), 'utf8');
    await db.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query('insert into public._local_migrations (name) values ($1)', [f]);
    });
  }
  await db.exec('revoke all on public._local_migrations from anon, authenticated');
}

export async function openLocalDb(dataDir?: string, rootDir = process.cwd()): Promise<PGlite> {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = dataDir ? new PGlite(dataDir) : new PGlite();
  await db.waitReady;
  await migrate(db, rootDir);
  return db;
}

export async function localRpc<T>(db: PGlite, auth: LocalAuth, fn: string, args: RpcArgs = {}): Promise<T> {
  if (!/^(ref|site|crm|app|agreement|analytics|push)_[a-z0-9_]+$/.test(fn)) throw new Error('invalid function');
  const keys = Object.keys(args);
  for (const k of keys) if (!/^p_[a-z0-9_]+$/.test(k)) throw new Error('invalid argument');
  const sql = `select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`;
  const claims = auth.role === 'authenticated' ? { sub: auth.userId, role: 'authenticated' } : { role: 'anon' };
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    await tx.exec(`set local role ${auth.role}`);
    const res = await tx.query<{ r: T }>(sql, keys.map((k) => toParam(args[k])));
    return res.rows[0]!.r;
  });
}
