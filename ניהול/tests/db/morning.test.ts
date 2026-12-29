import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import { REEL_IDEAS, ideaFor } from '@/lib/crm/morning';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

let db: PGlite; let OWNER: LocalAuth; let OTHER: LocalAuth;
const rpc = <T = any>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args); // eslint-disable-line @typescript-eslint/no-explicit-any
const user = async (email: string): Promise<LocalAuth> => ({ role: 'authenticated',
  userId: (await db.query<{ id: string }>('insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id', [email])).rows[0]!.id });
const ring = async (at: string) => (await db.query<{ r: boolean }>('select public.push_daily($1::timestamptz) as r', [at])).rows[0]!.r;

beforeAll(async () => {
  db = await openLocalDb(undefined, path.resolve(import.meta.dirname, '../..'));
  OWNER = await user('owner@rimov.test'); OTHER = await user('other@rimov.test');
  await rpc(OWNER, 'site_me'); await rpc(OWNER, 'crm_me');
}, 120_000);

it('rings once a day at the chosen hour in Israel, summer and winter', async () => {
  expect(await rpc(OWNER, 'crm_morning_get')).toMatchObject({ at: '10:00', enabled: true, story: false, reel: false });
  expect(await ring('2027-01-10T07:59:00Z')).toBe(false);
  expect(await ring('2027-01-10T08:00:00Z')).toBe(true);
  expect(await ring('2027-01-10T08:01:00Z')).toBe(false);
  expect(await ring('2027-07-10T07:00:00Z')).toBe(true);
  expect(await ring('2027-07-11T09:30:00Z')).toBe(false); // hours late: waits for tomorrow
  await db.query("update public.crm_morning set at = '08:30', sent_on = null");
  expect(await ring('2027-01-12T06:29:00Z')).toBe(false);
  expect(await ring('2027-01-12T06:30:00Z')).toBe(true);
  await rpc(OWNER, 'crm_morning_set', { p_data: { enabled: false } });
  expect(await ring('2027-01-13T06:30:00Z')).toBe(false);
});

it('saves the hour and what was done today, for the owner only', async () => {
  expect(await rpc(OWNER, 'crm_morning_set', { p_data: { at: '09:15', enabled: true } })).toMatchObject({ at: '09:15', enabled: true });
  await expect(rpc(OWNER, 'crm_morning_set', { p_data: { at: '25:00' } })).rejects.toThrow();
  await rpc(OWNER, 'crm_morning_set', { p_data: { story: true } });
  expect(await rpc(OWNER, 'crm_morning_set', { p_data: { reel: true } })).toMatchObject({ story: true, reel: true });
  await db.query("update public.crm_morning set day = day - 1");
  expect(await rpc(OWNER, 'crm_morning_get')).toMatchObject({ story: false, reel: false });
  expect(await rpc(OWNER, 'crm_morning_set', { p_data: { reel: true } })).toMatchObject({ story: false, reel: true });
  await expect(rpc(OTHER, 'crm_morning_get')).rejects.toThrow();
  await expect(rpc(OTHER, 'crm_morning_set', { p_data: { at: '09:00' } })).rejects.toThrow();
});

it('gives another reel idea every day and on request', () => {
  const week = Array.from({ length: REEL_IDEAS.length }, (_, i) => ideaFor(`2027-01-${String(i + 1).padStart(2, '0')}`, 0).hook);
  expect(new Set(week).size).toBe(REEL_IDEAS.length);
  expect(ideaFor('2027-01-01', 1)).not.toEqual(ideaFor('2027-01-01', 0));
});
