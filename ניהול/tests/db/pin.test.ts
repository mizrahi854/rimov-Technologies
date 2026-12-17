import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

const ROOT = path.resolve(import.meta.dirname, '../..');
let db: PGlite;
let A: LocalAuth;
let B: LocalAuth;
const anon: LocalAuth = { role: 'anon' };
const rpc = <T>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args);
const L = (c: string) => c.repeat(64).slice(0, 64);

beforeAll(async () => {
  db = await openLocalDb(undefined, ROOT);
  const u = await db.query<{ id: string }>(`insert into auth.users (email) values ('a@pin.test'), ('b@pin.test') returning id`);
  A = { role: 'authenticated', userId: u.rows[0]!.id };
  B = { role: 'authenticated', userId: u.rows[1]!.id };
}, 60_000);

describe('sign-in code', () => {
  it('is off until set, then finds the account by lookup', async () => {
    expect((await rpc<{ status: string }>(anon, 'app_pin_attempt', { p_lookup: L('a') })).status).toBe('off');
    await rpc(A, 'app_pin_set', { p_lookup: L('a'), p_box: 'x'.repeat(40), p_email: 'A@pin.test' });
    expect((await rpc<{ enabled: boolean }>(A, 'app_pin_status')).enabled).toBe(true);
    const ok = await rpc<{ status: string; email: string; box: string }>(anon, 'app_pin_attempt', { p_lookup: L('a') });
    expect(ok).toMatchObject({ status: 'ok', email: 'a@pin.test' });
  });

  it('refuses a code another account already uses', async () => {
    const r = await rpc<{ ok: boolean; reason: string }>(B, 'app_pin_set', { p_lookup: L('a'), p_box: 'y'.repeat(40), p_email: 'b@pin.test' });
    expect(r).toMatchObject({ ok: false, reason: 'taken' });
  });

  it('locks after 5 wrong codes and turns everything off after 20', async () => {
    for (let i = 0; i < 4; i++) expect((await rpc<{ status: string }>(anon, 'app_pin_attempt', { p_lookup: L('f') })).status).toBe('wrong');
    expect((await rpc<{ status: string }>(anon, 'app_pin_attempt', { p_lookup: L('f') })).status).toBe('locked');
    // Even the right code waits while locked.
    expect((await rpc<{ status: string }>(anon, 'app_pin_attempt', { p_lookup: L('a') })).status).toBe('locked');
    await db.query(`update public.app_pin_guard set locked_until = null`);
    for (let i = 0; i < 14; i++) await rpc(anon, 'app_pin_attempt', { p_lookup: L('e') }).then(() => db.query(`update public.app_pin_guard set locked_until = null`));
    expect((await rpc<{ status: string }>(anon, 'app_pin_attempt', { p_lookup: L('e') })).status).toBe('off');
    expect((await rpc<{ enabled: boolean }>(A, 'app_pin_status')).enabled).toBe(false);
  });

  it('cannot be read or set without the server functions', async () => {
    await expect(rpc(anon, 'app_pin_set', { p_lookup: L('c'), p_box: 'z'.repeat(40), p_email: 'x' })).rejects.toThrow();
    await expect(db.transaction(async (tx) => { await tx.exec('set local role anon'); await tx.query('select * from public.app_pin_logins'); })).rejects.toThrow();
  });
});
