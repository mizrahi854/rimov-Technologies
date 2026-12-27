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

describe('phone notification for a new lead', () => {
  const sub = { p_endpoint: 'https://web.push.apple.com/test-device', p_p256dh: 'B'.repeat(87), p_auth: 'a'.repeat(22), p_label: 'אייפון' };
  const waiting = async () => (await db.query<{ token: string }>("select token from public.push_outbox where kind = 'lead' and claimed_at is null")).rows;
  it('queues website leads only, and only when a device is connected', async () => {
    await rpc(anon, 'site_public_lead', { p_data: { source: 'contact', contactName: 'לפני חיבור', phone: '0500000001' } });
    expect(await waiting()).toHaveLength(0);
    expect(await code(rpc(OTHER, 'push_save', sub))).toBe('42501');
    expect(await code(rpc(OWNER, 'push_save', { ...sub, p_endpoint: 'https://127.0.0.1/x' }))).toBe('23514');
    await rpc(OWNER, 'push_save', sub);
    await rpc(OWNER, 'site_lead_create', { p_data: { contactName: 'ידני', phone: '0500000002' } });
    expect(await waiting()).toHaveLength(0);
    await rpc(anon, 'site_public_lead', { p_data: { source: 'contact', contactName: 'נועה', phone: '0500000003', message: 'צריכה אתר' } });
    expect(await waiting()).toHaveLength(1);
  });
  it('hands out a token once and forgets devices that disconnected', async () => {
    const [{ token }] = await waiting() as [{ token: string }];
    expect(await rpc(anon, 'push_claim', { p_token: 'f'.repeat(32) })).toBeNull();
    const c = await rpc(anon, 'push_claim', { p_token: token });
    expect([c.name, c.message, c.subs.length]).toEqual(['נועה', 'צריכה אתר', 1]);
    expect(await rpc(anon, 'push_claim', { p_token: token })).toBeNull();
    await rpc(anon, 'push_finish', { p_token: token, p_sent: 0, p_dead: [sub.p_endpoint] });
    expect(await rpc(OWNER, 'push_known', { p_endpoint: sub.p_endpoint })).toBe(false);
    for (const fn of ['push_retry', 'push_test']) expect(await code(rpc(anon, fn))).not.toBe('ok');
  });
});

describe('a reminder rings the phone at its time', () => {
  const sub = { p_endpoint: 'https://web.push.apple.com/reminder-device', p_p256dh: 'B'.repeat(87), p_auth: 'a'.repeat(22), p_label: 'אייפון' };
  const ring = async () => { await db.exec('select public.push_reminders()'); return (await db.query<{ token: string }>("select token from public.push_outbox where kind = 'reminder' and claimed_at is null")).rows; };
  it('once, only when due, and again after a snooze', async () => {
    await rpc(OWNER, 'push_save', sub);
    const r = await rpc(OWNER, 'crm_reminder_save', { p_data: { label: 'לשלוח הצעה', dueAt: new Date(Date.now() + 3_600_000).toISOString() } });
    expect(await ring()).toHaveLength(0);
    await db.query(`update public.crm_reminders set due_at = now() - interval '1 minute' where id = $1`, [r.id]);
    const [{ token }] = await ring() as [{ token: string }];
    const c = await rpc(anon, 'push_claim', { p_token: token });
    expect([c.kind, c.name, c.reminderId]).toEqual(['reminder', 'לשלוח הצעה', r.id]);
    expect(await ring()).toHaveLength(0);
    await db.query(`update public.crm_reminders set notified_at = now() - interval '1 hour', due_at = now() - interval '1 second' where id = $1`, [r.id]);
    expect(await ring()).toHaveLength(1);
    expect(await code(rpc(anon, 'push_reminders'))).not.toBe('ok');
  });
});

describe('two notifications a day', () => {
  const sent = async () => (await db.query<{ title: string; body: string; path: string }>("select title, body, path from public.push_outbox where kind = 'portal' and title in ('בוקר טוב, זה מה שפתוח היום', 'סטורי ופוסט להיום') order by created_at, title")).rows;
  it('what is open at 9, story and post at 10, nothing at other hours', async () => {
    await rpc(OWNER, 'push_save', { p_endpoint: 'https://web.push.apple.com/daily-device', p_p256dh: 'B'.repeat(87), p_auth: 'a'.repeat(22), p_label: 'אייפון' });
    await rpc(OWNER, 'crm_task_save', { p_id: null, p_revision: null, p_data: { title: 'לעצב', dueAt: new Date(Date.now() - 3 * 864e5).toISOString() } });
    await db.exec('select public.push_daily(8); select public.push_daily(11)');
    expect(await sent()).toHaveLength(0);
    await db.exec('select public.push_daily(9)');
    const [morning] = await sent();
    expect(morning!.path).toBe('/crm');
    expect(morning!.body).toContain('(1 באיחור)');
    await db.exec('select public.push_daily(10)');
    expect((await sent()).map((x) => x.path)).toContain('/marketing/story');
    expect(await code(rpc(anon, 'push_daily'))).not.toBe('ok');
  });
});
