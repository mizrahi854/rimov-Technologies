import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

let db: PGlite; let OWNER: LocalAuth; let OTHER: LocalAuth;
const ANON: LocalAuth = { role: 'anon' };
const rpc = <T = any>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args as never); // eslint-disable-line @typescript-eslint/no-explicit-any
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return (e as { code?: string }).code ?? 'err'; } };
const user = async (email: string): Promise<LocalAuth> => ({ role: 'authenticated',
  userId: (await db.query<{ id: string }>('insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id', [email])).rows[0]!.id });

beforeAll(async () => {
  db = await openLocalDb(undefined, path.resolve(import.meta.dirname, '../..'));
  OWNER = await user('owner@rimov.test'); OTHER = await user('other@rimov.test');
  await rpc(OWNER, 'site_me'); await rpc(OWNER, 'crm_me');
}, 120_000);

it('goes from a draft to a sent quote that the customer opened', async () => {
  const lead = (await rpc(OWNER, 'site_lead_create', { p_data: { phone: '0541234567', businessName: 'א' } })).id;
  const of = async () => (await rpc(OWNER, 'crm_leads')).find((l: { id: string }) => l.id === lead);
  const draft = await rpc(OWNER, 'crm_quote_save', { p_lead: lead, p_data: { title: 'אתר', price: null }, p_new: true });
  expect(await of()).toMatchObject({ status: 'quoting', quote: { token: draft.token, sentAt: null } });
  // Preparing again never overwrites; a quote without a price does not go out.
  expect((await rpc(OWNER, 'crm_quote_save', { p_lead: lead, p_data: { title: 'אחר' }, p_new: true })).data.title).toBe('אתר');
  expect(await code(rpc(OWNER, 'crm_quote_send', { p_lead: lead, p_sent: false }))).toBe('22023');
  await rpc(OWNER, 'crm_quote_save', { p_lead: lead, p_data: { title: 'אתר', price: 450000 }, p_new: false });
  expect(await rpc(ANON, 'crm_quote_public_get', { p_token: draft.token })).toBeNull();
  await rpc(OWNER, 'crm_quote_send', { p_lead: lead, p_sent: false });
  expect((await rpc(ANON, 'crm_quote_public_get', { p_token: draft.token })).data.price).toBe(450000);
  expect((await of()).status).toBe('quoting');
  await rpc(OWNER, 'crm_quote_send', { p_lead: lead, p_sent: true });
  expect(await of()).toMatchObject({ status: 'proposal', lastNote: null, quote: { firstSeenAt: null } });
  expect((await rpc(OWNER, 'site_lead_get', { p_id: lead })).events.some((e: { body: { text?: string } }) => e.body.text === 'נשלחה הצעת מחיר: ₪4,500')).toBe(true);
  await rpc(ANON, 'crm_quote_public_seen', { p_token: draft.token });
  expect((await of()).quote.lastSeenAt).toBeTruthy();
  for (const [fn, args] of [['crm_quote_get', { p_lead: lead }], ['crm_quote_save', { p_lead: lead, p_data: {}, p_new: false }], ['crm_quote_send', { p_lead: lead, p_sent: true }]] as const) {
    expect(await code(rpc(OTHER, fn, args))).toBe('42501'); expect(await code(rpc(ANON, fn, args))).not.toBe('ok');
  }
  await rpc(OWNER, 'crm_leads_delete', { p_ids: [lead] });
  expect(await rpc(ANON, 'crm_quote_public_get', { p_token: draft.token })).toBeNull();
});

it('sends a quote that has only a monthly plan', async () => {
  const lead = (await rpc(OWNER, 'site_lead_create', { p_data: { phone: '0541234999', businessName: 'ב' } })).id;
  const pack = { key: 'advanced', type: 'site', price: 40000, monthly: true };
  await rpc(OWNER, 'crm_quote_save', { p_lead: lead, p_data: { title: 'אתר', price: null, packs: [pack] }, p_new: true });
  await rpc(OWNER, 'crm_quote_send', { p_lead: lead, p_sent: true });
  expect((await rpc(OWNER, 'site_lead_get', { p_id: lead })).events.some((e: { body: { text?: string } }) => e.body.text === 'נשלחה הצעת מחיר: ₪400 בחודש')).toBe(true);
});

it('sends two tracks to choose from only when both have a price', async () => {
  const lead = (await rpc(OWNER, 'site_lead_create', { p_data: { phone: '0541234888', businessName: 'ג' } })).id;
  const data = (b: number | null) => ({ title: 'אתר', price: null, choice: true, packs: [{ price: 500000, monthly: false }, { price: b, monthly: true }] });
  await rpc(OWNER, 'crm_quote_save', { p_lead: lead, p_data: data(null), p_new: true });
  expect(await code(rpc(OWNER, 'crm_quote_send', { p_lead: lead, p_sent: true }))).toBe('22023');
  await rpc(OWNER, 'crm_quote_save', { p_lead: lead, p_data: data(60000), p_new: false });
  await rpc(OWNER, 'crm_quote_send', { p_lead: lead, p_sent: true });
  expect((await rpc(OWNER, 'site_lead_get', { p_id: lead })).events.some((e: { body: { text?: string } }) => e.body.text === 'נשלחה הצעת מחיר: ₪5,000 או ₪600 בחודש')).toBe(true);
});
