import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

let db: PGlite; let OWNER: LocalAuth; let OTHER: LocalAuth;
const rpc = <T = any>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args); // eslint-disable-line @typescript-eslint/no-explicit-any
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return (e as { code?: string }).code ?? 'err'; } };
const user = async (email: string): Promise<LocalAuth> => ({ role: 'authenticated',
  userId: (await db.query<{ id: string }>('insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id', [email])).rows[0]!.id });
const TOKEN = 't'.repeat(40);
const mail = { key: 'm1:0', vendor: 'Hostinger', subject: 'חשבונית', date: '2026-12-01', amountAgorot: 11700, currency: 'ILS', fileName: 'a.pdf', mime: 'application/pdf', base64: 'JVBERi0=' };

beforeAll(async () => {
  db = await openLocalDb(undefined, path.resolve(import.meta.dirname, '../..'));
  OWNER = await user('owner@rimov.test'); OTHER = await user('other@rimov.test');
  await rpc(OWNER, 'site_me'); await rpc(OWNER, 'crm_me');
}, 120_000);

it('takes an invoice once, only with the current token, and counts it', async () => {
  const send = (token: string, key = 'm1:0') => rpc({ role: 'anon' }, 'crm_expense_ingest', { p_token: token, p_data: { ...mail, key } });
  expect((await send(TOKEN)).status).toBe('unauthorized');
  await rpc(OWNER, 'crm_expense_token_set', { p_token: TOKEN });
  expect((await send(TOKEN)).status).toBe('created');
  expect((await send(TOKEN)).status).toBe('exists');
  const [x] = (await rpc(OWNER, 'crm_expenses')).items;
  expect(x).toMatchObject({ vendor: 'Hostinger', status: 'approved', amountAgorot: 11700, hasFile: true });
  expect((await rpc(OWNER, 'crm_expense_file', { p_id: x.id })).base64).toBe('JVBERi0=');
  expect((await rpc(OWNER, 'crm_expense_save', { p_id: x.id, p_data: { status: 'approved', amountAgorot: 12000 } })).amountAgorot).toBe(12000);
  await rpc(OWNER, 'crm_expense_save', { p_id: x.id, p_data: { status: 'ignored' } });
  expect((await rpc(OWNER, 'crm_expenses')).items).toHaveLength(0);
  expect((await send(TOKEN)).status).toBe('exists');
  await rpc(OWNER, 'crm_expense_token_set', { p_token: 'n'.repeat(40) });
  expect((await send(TOKEN, 'm2:0')).status).toBe('unauthorized');
});

it('keeps everyone else out', async () => {
  expect(await code(rpc(OTHER, 'crm_expenses'))).toBe('42501');
  expect(await code(rpc(OTHER, 'crm_expense_token_set', { p_token: TOKEN }))).toBe('42501');
  expect(await code(rpc({ role: 'anon' }, 'crm_expenses'))).not.toBe('ok');
});

it('adds an expense by hand, already approved, for the owner only', async () => {
  const data = { vendor: 'ידני', issuedOn: '2026-12-02', amountAgorot: 6900, currency: 'ILS' };
  expect(await rpc(OWNER, 'crm_expense_add', { p_data: data })).toMatchObject({ vendor: 'ידני', status: 'approved', hasFile: false });
  expect(await code(rpc(OTHER, 'crm_expense_add', { p_data: data }))).toBe('42501');
});

it('lets only a priced business receipt count', async () => {
  await rpc(OWNER, 'crm_expense_token_set', { p_token: TOKEN });
  const send = (d: Record<string, unknown>) => rpc({ role: 'anon' }, 'crm_expense_ingest', { p_token: TOKEN, p_data: { ...mail, ...d } });
  await send({ key: 'b1:0', vendor: 'AliExpress', subject: 'Your order is closed' });
  await send({ key: 'b2:0', vendor: 'Vercel', amountAgorot: null });
  await send({ key: 'b3:0', vendor: 'Vercel', subject: 'refund' });
  await send({ key: 'b4:0', vendor: 'Supabase', amountAgorot: null });
  await send({ key: 'b4:1', vendor: 'Supabase', amountAgorot: 900 });
  const items = (await rpc(OWNER, 'crm_expenses')).items.filter((x: { vendor: string }) => x.vendor !== 'Hostinger' && x.vendor !== 'ידני');
  expect(items.map((x: { vendor: string; amountAgorot: number }) => [x.vendor, x.amountAgorot])).toEqual([['Supabase', 900]]);
});
