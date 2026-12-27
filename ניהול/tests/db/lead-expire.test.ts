import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

let db: PGlite; let OWNER: LocalAuth;
const rpc = <T = any>(fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, OWNER, fn, args); // eslint-disable-line @typescript-eslint/no-explicit-any
const expire = async () => (await db.query<{ n: number }>('select public.crm_leads_expire() n')).rows[0]!.n;
/** Everything about the lead happened `days` ago. */
const age = async (id: string, days: number) => {
  await db.query(`update public.site_lead_events set at = now() - make_interval(days => $2) where lead_id = $1`, [id, days]);
  await db.query(`update public.site_leads set created_at = now() - make_interval(days => $2), updated_at = now() - make_interval(days => $2) where id = $1`, [id, days]);
  await db.query(`update public.crm_prospects set sent_at = now() - make_interval(days => $2) where lead_id = $1`, [id, days]);
};
const names = async () => (await rpc('crm_leads')).map((l: { businessName: string }) => l.businessName).sort();
const wrote = async (name: string, phone: string) => {
  const p = await rpc('crm_prospect_save', { p_id: null, p_data: { name, phone, message: 'היי' } });
  return (await rpc('crm_prospect_status', { p_id: p.id, p_status: 'sent' })) as { id: string; leadId: string };
};

beforeAll(async () => {
  db = await openLocalDb(undefined, path.resolve(import.meta.dirname, '../..'));
  const { rows } = await db.query<{ id: string }>("insert into auth.users (email, email_confirmed_at) values ('owner@rimov.test', now()) returning id");
  OWNER = { role: 'authenticated', userId: rows[0]!.id };
  await rpc('site_me'); await rpc('crm_me');
}, 120_000);

it('removes only who never answered for 45 days, and brings one back as it was', async () => {
  const silent = await wrote('שותק', '0501000001');
  const fresh = await wrote('טרי', '0501000002');
  const answered = await wrote('ענה', '0501000003');
  const later = await wrote('עם תזכורת', '0501000004');
  const talked = await wrote('דיברנו', '0501000005');
  const priced = await wrote('עם הצעה', '0501000006');
  const inbound = await rpc('site_lead_create', { p_data: { businessName: 'חדש', phone: '0501000007' } });
  await rpc('crm_prospect_status', { p_id: answered.id, p_status: 'replied' });
  await rpc('site_lead_update', { p_id: later.leadId, p_patch: { nextActionAt: new Date(Date.now() + 864e5).toISOString() } });
  await db.query(`insert into public.crm_quotes (lead_id, data) values ($1, '{}')`, [priced.leadId]);
  await age(fresh.leadId, 44);
  for (const id of [silent.leadId, answered.leadId, later.leadId, talked.leadId, priced.leadId, inbound.id]) await age(id, 46);
  await rpc('site_lead_note', { p_id: talked.leadId, p_kind: 'contact', p_text: 'שיחה' });

  expect(await expire()).toBe(1);
  expect(await names()).toEqual(['דיברנו', 'חדש', 'טרי', 'ענה', 'עם הצעה', 'עם תזכורת'].sort());
  // the business stays in marketing as one that already got a message
  const biz = async () => (await rpc('crm_prospects')).find((p: { id: string }) => p.id === silent.id);
  expect([(await biz()).status, (await biz()).leadId]).toEqual(['sent', null]);

  const [gone] = await rpc('crm_leads_removed_list');
  expect(gone.name).toBe('שותק');
  await rpc('crm_lead_restore', { p_id: gone.id });
  expect(await rpc('crm_leads_removed_list')).toEqual([]);
  expect([(await biz()).status, (await biz()).leadId]).toEqual(['sent', silent.leadId]);
  const events = await db.query('select 1 from public.site_lead_events where lead_id = $1', [silent.leadId]);
  expect(events.rows.length).toBeGreaterThanOrEqual(2);
  expect(await expire()).toBe(0);
});

it('does nothing while it is switched off', async () => {
  const x = await wrote('כבוי', '0501000009');
  await age(x.leadId, 80);
  await rpc('crm_automation_set', { p_key: 'lead_expire', p_enabled: false, p_days: 45 });
  expect(await expire()).toBe(0);
});
