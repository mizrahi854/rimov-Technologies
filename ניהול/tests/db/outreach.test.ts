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
