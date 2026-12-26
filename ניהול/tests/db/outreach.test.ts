import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

let db: PGlite; let OWNER: LocalAuth; let OTHER: LocalAuth;
const rpc = <T = any>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args); // eslint-disable-line @typescript-eslint/no-explicit-any
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return (e as { code?: string }).code ?? 'err'; } };
const user = async (email: string): Promise<LocalAuth> => ({ role: 'authenticated',
  userId: (await db.query<{ id: string }>('insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id', [email])).rows[0]!.id });

beforeAll(async () => {
  db = await openLocalDb(undefined, path.resolve(import.meta.dirname, '../..'));
  OWNER = await user('owner@rimov.test'); OTHER = await user('other@rimov.test');
  await rpc(OWNER, 'site_me'); await rpc(OWNER, 'crm_me');
}, 120_000);

it('goes from a saved business to a sent message, a reply and one lead', async () => {
  const p = await rpc(OWNER, 'crm_prospect_save', { p_id: null, p_data: { name: 'מאפיית בדיקה', phone: '050-1234567', message: 'היי', issue: 'האתר לא נפתח' } });
  expect([p.status, p.kind, p.sentAt]).toEqual(['ready', 'business', null]);
  const edited = await rpc(OWNER, 'crm_prospect_save', { p_id: p.id, p_data: { message: 'היי, מה המצב?' } });
  expect([edited.message, edited.issue, edited.phone]).toEqual(['היי, מה המצב?', 'האתר לא נפתח', '050-1234567']);
  expect((await rpc(OWNER, 'crm_prospect_status', { p_id: p.id, p_status: 'sent' })).sentAt).toBeTruthy();
  expect((await rpc(OWNER, 'crm_prospect_status', { p_id: p.id, p_status: 'ready' })).sentAt).toBeNull();
  await rpc(OWNER, 'crm_prospect_save', { p_id: p.id, p_data: { reply: 'אשמח להצעה' } });
  const lead = (await rpc(OWNER, 'crm_prospect_lead', { p_id: p.id })).leadId;
  expect((await rpc(OWNER, 'crm_prospect_lead', { p_id: p.id })).leadId).toBe(lead);
  const leads = await rpc(OWNER, 'crm_leads');
  expect(leads).toHaveLength(1);
  expect([leads[0].message, leads[0].status]).toEqual(['אשמח להצעה', 'contacted']);
});

it('refuses the same number in another format, a bad number and other people', async () => {
  const add = (auth: LocalAuth, phone: string) => code(rpc(auth, 'crm_prospect_save', { p_id: null, p_data: { name: 'א', phone } }));
  expect(await add(OWNER, '+972 50 123 4567')).toBe('23505');
  expect(await add(OWNER, '12')).toBe('22023');
  expect(await add(OTHER, '0521111111')).toBe('42501');
  expect(await code(rpc(OTHER, 'crm_prospects'))).toBe('42501');
  expect(await code(rpc({ role: 'anon' }, 'crm_prospects'))).not.toBe('ok');
});

it('keeps the lead in the CRM and the business in marketing together', async () => {
  const add = (name: string, phone: string) => rpc(OWNER, 'crm_prospect_save', { p_id: null, p_data: { name, phone } });
  const get = async (id: string) => (await rpc(OWNER, 'crm_prospects')).find((x: { id: string }) => x.id === id);
  const a = await add('עסק א', '052-1112222');
  await rpc(OWNER, 'crm_prospect_status', { p_id: a.id, p_status: 'sent' });
  // They fill in the form on the site.
  const lead = await rpc(OWNER, 'site_lead_create', { p_data: { phone: '+972521112222', contactName: 'דנה' } });
  expect(await get(a.id)).toMatchObject({ status: 'replied', leadId: lead.id, leadStatus: 'new' });
  expect((await rpc(OWNER, 'crm_leads')).find((l: { id: string }) => l.id === lead.id).prospectId).toBe(a.id);
  await rpc(OWNER, 'site_lead_update', { p_id: lead.id, p_patch: { status: 'irrelevant' } });
  expect((await get(a.id)).status).toBe('no');
  expect(await rpc(OWNER, 'crm_prospect_status', { p_id: a.id, p_status: 'sent' })).toMatchObject({ status: 'sent', leadStatus: 'contacted' });
  expect(await rpc(OWNER, 'crm_prospect_status', { p_id: a.id, p_status: 'no' })).toMatchObject({ status: 'no', leadStatus: 'irrelevant' });
  // Someone who is already a lead is not written to as a stranger, and never gets a second lead.
  const before = await rpc(OWNER, 'site_lead_create', { p_data: { phone: '0533334444' } });
  const b = await add('עסק ב', '053-333-4444');
  expect(b).toMatchObject({ status: 'replied', leadId: before.id });
  // Answered without a lead: counted in the menu until one is opened.
  const c = await add('עסק ג', '0545556666');
  await rpc(OWNER, 'crm_prospect_status', { p_id: c.id, p_status: 'replied' });
  expect((await rpc(OWNER, 'crm_nav_counts')).replies).toBe(1);
  const l = (await rpc(OWNER, 'crm_prospect_lead', { p_id: c.id })).leadId;
  expect((await rpc(OWNER, 'crm_nav_counts')).replies).toBe(0);
  await rpc(OWNER, 'crm_lead_close', { p_lead: l });
  const won = await get(c.id);
  expect(won.leadStatus).toBe('won'); expect(won.clientId).toBeTruthy();
});

it('tells everything about one number, to the owner only', async () => {
  const none = await rpc(OWNER, 'crm_phone_lookup', { p_phone: '050-9999999' });
  expect(none).toEqual({ prospect: null, leads: [], clients: [] });
  const p = await rpc(OWNER, 'crm_prospect_save', { p_id: null, p_data: { name: 'עסק ד', phone: '0547778888', message: 'היי' } });
  const lead = (await rpc(OWNER, 'crm_prospect_lead', { p_id: p.id })).leadId;
  await rpc(OWNER, 'crm_lead_close', { p_lead: lead });
  const r = await rpc(OWNER, 'crm_phone_lookup', { p_phone: '+972 54-777-8888' });
  expect(r.prospect).toMatchObject({ id: p.id, message: 'היי' });
  expect(r.leads).toHaveLength(1); expect(r.clients).toHaveLength(1);
  expect(r.clients[0]).toMatchObject({ name: 'עסק ד', projects: [], sites: [] });
  expect(await code(rpc(OWNER, 'crm_phone_lookup', { p_phone: '12' }))).toBe('22023');
  expect(await code(rpc(OTHER, 'crm_phone_lookup', { p_phone: '0547778888' }))).toBe('42501');
  expect(await code(rpc(OWNER, 'crm_prospect_status', { p_id: p.id, p_status: 'call' }))).toBe('23514');
});
