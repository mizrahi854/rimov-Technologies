import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

let db: PGlite;
let OWNER: LocalAuth;
let OTHER: LocalAuth;
const anon: LocalAuth = { role: 'anon' };
const rpc = <T = any>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args); // eslint-disable-line @typescript-eslint/no-explicit-any
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return (e as { code?: string }).code ?? 'err'; } };
const user = async (email: string): Promise<LocalAuth> => {
  const r = await db.query<{ id: string }>('insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id', [email]);
  return { role: 'authenticated', userId: r.rows[0]!.id };
};

beforeAll(async () => {
  db = await openLocalDb(undefined, path.resolve(import.meta.dirname, '../..'));
  OWNER = await user('owner@rimov.test');
  OTHER = await user('other@rimov.test');
  await rpc(OWNER, 'site_me');
  await rpc(OWNER, 'crm_me');
}, 120_000);

describe('analytics counts a device once', () => {
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
  const range = { p_from: day, p_to: day, p_f: {} };
  it('ignores repeat entries and excluded devices, and can undo', async () => {
    await db.exec(`insert into public.analytics_sessions (session_id, visitor_id, started_at, last_at, device, channel, pages) values
      ('s-aaaaaaa1', 'device-aaaa', now(), now(), 'mobile', 'direct', 2), ('s-aaaaaaa2', 'device-aaaa', now(), now(), 'mobile', 'direct', 3),
      ('s-bbbbbbb1', 'device-bbbb', now(), now(), 'desktop', 'direct', 1)`);
    let d = await rpc(OWNER, 'analytics_devices', range);
    expect([d.devices, d.fresh, d.allTime]).toEqual([2, 2, 2]);
    expect(d.series.at(-1).n).toBe(2);
    expect(d.rows.find((r: { id: string }) => r.id === 'device-aaaa').entries).toBe(2);
    await rpc(OWNER, 'analytics_device_mark', { p_visitor: 'device-aaaa', p_excluded: true, p_label: 'שלי', p_auto: true });
    d = await rpc(OWNER, 'analytics_devices', range);
    expect([d.devices, d.excluded]).toEqual([1, 1]);
    expect((await rpc(OWNER, 'analytics_overview', range)).cur.sessions).toBe(1);
    await rpc(OWNER, 'analytics_device_mark', { p_visitor: 'device-aaaa', p_excluded: false });
    await rpc(OWNER, 'analytics_device_mark', { p_visitor: 'device-aaaa', p_excluded: true, p_auto: true });
    expect((await rpc(OWNER, 'analytics_devices', range)).devices).toBe(2); // the owner's choice wins over the automatic mark
    expect(await code(rpc(OTHER, 'analytics_devices', range))).toBe('42501');
  });
});

describe('lead to recommendation', () => {
  let lead: string; let client: string; let project: string;
  it('moves a lead through the new statuses and opens a client file on close', async () => {
    const l = await rpc(OWNER, 'site_lead_create', { p_data: { contactName: 'דנה כהן', phone: '0501234567' } });
    lead = l.id;
    expect((await rpc(OWNER, 'crm_nav_counts')).newLeads).toBe(1);
    for (const s of ['thinking', 'waiting']) expect((await rpc(OWNER, 'site_lead_update', { p_id: lead, p_patch: { status: s } })).status).toBe(s);
    expect((await rpc(OWNER, 'site_lead_temp', { p_id: lead, p_temp: 'hot' })).temp).toBe('hot');
    expect(await code(rpc(OWNER, 'site_lead_temp', { p_id: lead, p_temp: 'boiling' }))).toBe('23514');
    const r = await rpc(OWNER, 'crm_lead_close', { p_lead: lead });
    expect(r.created).toBe(true);
    client = r.clientId;
    expect((await rpc(OWNER, 'crm_lead_close', { p_lead: lead })).clientId).toBe(client);
    const c = await rpc(OWNER, 'crm_client_get', { p_id: client });
    expect(c.name).toBe('דנה כהן');
    expect(c.contacts[0].phone).toBe('+972501234567');
    expect((await rpc(OWNER, 'crm_leads'))[0].clientId).toBe(client);
    expect(await code(rpc(OTHER, 'crm_leads'))).toBe('42501');
  });
  it('sends a questionnaire and takes the answers without a login', async () => {
    project = (await rpc(OWNER, 'crm_project_create', { p_client: client, p_kind: 'brand', p_title: 'אתר לדנה' })).id;
    const kit = await rpc(OWNER, 'crm_brief_save', { p_project: project, p_questions: [{ id: 'q1', label: 'מה העסק עושה?' }] });
    await rpc(OWNER, 'crm_brief_sent', { p_project: project });
    const token = kit.brief.token;
    expect((await rpc(anon, 'crm_brief_public_get', { p_token: token })).project).toBe('אתר לדנה');
    expect(await rpc(anon, 'crm_brief_public_get', { p_token: '0'.repeat(32) })).toBeNull();
    expect(await code(rpc(anon, 'crm_kit_get', { p_project: project }))).not.toBe('ok');
    await rpc(anon, 'crm_brief_public_submit', { p_token: token, p_answers: { q1: 'קייטרינג', hack: 'x' } });
    expect((await rpc(OWNER, 'crm_kit_get', { p_project: project })).brief.answers).toEqual({ q1: 'קייטרינג' });
  });
  it('reminds to ask for a recommendation when the project ends; the text waits as a draft', async () => {
    await db.query(`update public.crm_projects set status = 'done' where id = $1`, [project]);
    const open = await db.query<{ label: string }>(`select label from public.crm_reminders where project_id = $1 and state = 'open'`, [project]);
    expect(open.rows.map((r) => r.label)).toContain('לבקש המלצה על אתר לדנה');
    const token = (await rpc(OWNER, 'crm_review_ask', { p_project: project, p_sent: true })).review.token;
    expect(await code(rpc(anon, 'crm_review_public_submit', { p_token: token, p_name: 'ד', p_role: '', p_quote: 'x', p_consent: true }))).toBe('22023');
    await rpc(anon, 'crm_review_public_submit', { p_token: token, p_name: 'דנה', p_role: 'בעלים', p_quote: 'עבודה מדויקת ונעימה', p_consent: true });
    const item = (await rpc(OWNER, 'site_items_list', { p_type: 'testimonial' }))[0];
    expect(item.draft.quote).toBe('עבודה מדויקת ונעימה');
    expect(item.published).toBeNull();
    expect((await rpc(anon, 'crm_review_public_submit', { p_token: token, p_name: 'דנה', p_role: '', p_quote: 'שוב שוב', p_consent: true })).already).toBe(true);
  });
  it('lets an automation be switched off', async () => {
    const list = await rpc(OWNER, 'crm_automation_set', { p_key: 'review_on_done', p_enabled: false, p_days: 2 });
    expect(list.find((a: { key: string }) => a.key === 'review_on_done')).toMatchObject({ enabled: false, days: 2 });
  });
});

describe('finishing a project', () => {
  it('completes the last stage and closes the project', async () => {
    const c = await rpc(OWNER, 'crm_client_save', { p_id: null, p_revision: null, p_data: { name: 'לקוח סיום' } });
    let p = await rpc(OWNER, 'crm_project_create', { p_client: c.id, p_kind: 'other', p_title: 'פרויקט סיום' });
    expect(await code(rpc(OWNER, 'crm_project_finish', { p_id: p.id, p_revision: p.revision }))).toBe('22023');
    const last = p.stages.at(-1);
    await db.query(`update public.crm_project_stages set status = 'done' where project_id = $1 and position < $2`, [p.id, last.position]);
    await db.query(`update public.crm_project_stages set status = 'in_progress', needs_approval = true where id = $1`, [last.id]);
    expect(await code(rpc(OWNER, 'crm_project_finish', { p_id: p.id, p_revision: p.revision }))).toBe('22023');
    expect(await code(rpc(OTHER, 'crm_stage_approve_offline', { p_stage: last.id }))).not.toBe('ok');
    await rpc(OWNER, 'crm_stage_approve_offline', { p_stage: last.id });
    p = await rpc(OWNER, 'crm_project_finish', { p_id: p.id, p_revision: p.revision });
    expect([p.status, p.stages.at(-1).status]).toEqual(['done', 'done']);
    expect(await code(rpc(OTHER, 'crm_project_finish', { p_id: p.id, p_revision: p.revision }))).not.toBe('ok');
  });
});
