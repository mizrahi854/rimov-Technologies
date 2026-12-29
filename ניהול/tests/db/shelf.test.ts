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
const mail = { vendor: 'Hostinger', subject: 'Payment successful', date: '2026-12-16', amountAgorot: 8583, currency: 'ILS', fileName: 'a.pdf', mime: 'application/pdf', base64: 'JVBERi0=' };

beforeAll(async () => {
  db = await openLocalDb(undefined, path.resolve(import.meta.dirname, '../..'));
  OWNER = await user('owner@rimov.test'); OTHER = await user('other@rimov.test');
  await rpc(OWNER, 'site_me'); await rpc(OWNER, 'crm_me');
}, 120_000);

it('keeps assets and docs apart, changes only what was sent, and archives', async () => {
  const a = await rpc(OWNER, 'crm_shelf_save', { p_id: null, p_data: { area: 'asset', category: 'דומיינים', title: 'rimov.test', url: 'https://rimov.test', renewsOn: '2028-12-16', amountAgorot: 8583, period: 'once' } });
  await rpc(OWNER, 'crm_shelf_save', { p_id: null, p_data: { area: 'doc', category: 'טקסטים', title: 'הערה', note: 'שלום' } });
  expect(await rpc(OWNER, 'crm_shelf_list', { p_area: 'asset' })).toHaveLength(1);
  expect(await rpc(OWNER, 'crm_shelf_save', { p_id: a.id, p_data: { pinned: true } })).toMatchObject({ pinned: true, title: 'rimov.test', renewsOn: '2028-12-16', amountAgorot: 8583 });
  await rpc(OWNER, 'crm_shelf_save', { p_id: a.id, p_data: { archived: true } });
  expect(await rpc(OWNER, 'crm_shelf_list', { p_area: 'asset' })).toHaveLength(0);
  await rpc(OWNER, 'crm_shelf_save', { p_id: a.id, p_data: { archived: false } });
  expect(await rpc(OWNER, 'crm_shelf_list', { p_area: 'asset' })).toHaveLength(1);
});

it('refuses a bad link, a missing name and anyone who is not the owner', async () => {
  const bad = (d: Record<string, unknown>, who = OWNER) => code(rpc(who, 'crm_shelf_save', { p_id: null, p_data: { area: 'doc', category: 'א', title: 'ב', ...d } }));
  expect(await bad({ url: 'javascript:alert(1)' })).not.toBe('ok');
  expect(await bad({ title: ' ' })).not.toBe('ok');
  expect(await bad({}, OTHER)).toBe('42501');
  expect(await code(rpc(OTHER, 'crm_shelf_list', { p_area: 'doc' }))).toBe('42501');
  expect(await code(rpc({ role: 'anon' }, 'crm_shelf_list', { p_area: 'doc' }))).not.toBe('ok');
});

it('shows one row for a mail with two files, and fills in a file that was missing', async () => {
  await rpc(OWNER, 'crm_expense_token_set', { p_token: TOKEN });
  const send = (d: Record<string, unknown>) => rpc({ role: 'anon' }, 'crm_expense_ingest', { p_token: TOKEN, p_data: { ...mail, ...d } });
  await send({ key: 'm1:0' }); await send({ key: 'm1:1', fileName: 'b.pdf' });
  await db.query("insert into crm_expenses (source_key, vendor, issued_on, status) values ('m2:mail', 'ידני', '2026-12-01', 'approved')");
  expect((await send({ key: 'm2:mail' })).status).toBe('exists');
  const { items } = await rpc(OWNER, 'crm_expenses');
  expect(items).toHaveLength(2);
  expect(items.find((x: { vendor: string }) => x.vendor === 'Hostinger')).toMatchObject({ category: 'domain', files: [{ name: 'a.pdf' }, { name: 'b.pdf' }] });
  expect(items.find((x: { vendor: string }) => x.vendor === 'ידני')).toMatchObject({ status: 'approved', amountAgorot: 8583, hasFile: true });
});

it('lets only the owner read an upload that is still being checked', async () => {
  const f = await rpc(OWNER, 'crm_file_begin', { p_data: { name: 'logo.png', mime: 'image/png', bytes: 10 } });
  expect(await rpc(OWNER, 'crm_storage_can_read', { p_name: f.objectKey })).toBe(true);
  expect(await rpc(OTHER, 'crm_storage_can_read', { p_name: f.objectKey })).toBe(false);
  await rpc(OWNER, 'crm_file_ready', { p_id: f.id, p_bytes: 10, p_sha256: null });
  expect(await rpc(OWNER, 'crm_storage_can_read', { p_name: f.objectKey })).toBe(true);
  expect(await rpc(OTHER, 'crm_storage_can_read', { p_name: f.objectKey })).toBe(false);
});
