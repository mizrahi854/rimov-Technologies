import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

let db: PGlite; let OWNER: LocalAuth; let OTHER: LocalAuth; let today: string; let client: string; let project: string;
const anon: LocalAuth = { role: 'anon' };
const rpc = <T = any>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args); // eslint-disable-line @typescript-eslint/no-explicit-any
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return (e as { code?: string }).code ?? 'err'; } };
const user = async (email: string): Promise<LocalAuth> => ({ role: 'authenticated',
  userId: (await db.query<{ id: string }>('insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id', [email])).rows[0]!.id });
const plus = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const at = (day: string, h = '10:00') => `${day}T${h}:00+02:00`;
const notes = async () => (await rpc(OWNER, 'crm_notifications_list', { p_all: true })).items as { id: string; title: string; body: string; kind: string; readAt: string | null }[];

beforeAll(async () => {
  db = await openLocalDb(undefined, path.resolve(import.meta.dirname, '../..'));
  OWNER = await user('owner@rimov.test'); OTHER = await user('other@rimov.test');
  await rpc(OWNER, 'site_me'); await rpc(OWNER, 'crm_me');
  await db.query(`update crm_settings set value = value || '{"from": 0, "to": 24}' where key = 'notify'`);
  today = (await rpc(OWNER, 'crm_ledger')).today;
  client = (await rpc(OWNER, 'crm_client_save', { p_id: null, p_revision: null, p_data: { name: 'לקוח' } })).id;
  const p = await rpc(OWNER, 'crm_project_create', { p_client: client, p_kind: 'brand', p_title: 'אתר', p_due_on: plus(today, 2) });
  project = (p.project ?? p).id;
}, 120_000);

it('a new project brings its tasks, checklist, calendar day and reminder', async () => {
  const cal = await rpc(OWNER, 'crm_calendar', { p_from: today, p_to: plus(today, 30) });
  expect(cal.items.filter((i: { source: string }) => i.source === 'task')).toHaveLength(7);
  expect(cal.items.find((i: { source: string }) => i.source === 'project')).toMatchObject({ day: plus(today, 2), category: 'delivery', clientName: 'לקוח' });
  const p = (await rpc(OWNER, 'crm_projects_list', { p_status: 'all' }))[0];
  expect(p).toMatchObject({ startsOn: today, tasksTotal: 7, tasksDone: 0 }); expect(p.handover).toHaveLength(7);
  await db.query('select crm_notify_scan()'); await db.query('select crm_notify_scan()');
  const list = (await notes()).filter((n) => n.title.startsWith('מסירה'));
  expect(list).toHaveLength(1); expect(list[0]!.body).toContain('בעוד יומיים');
  await rpc(OWNER, 'crm_calendar_move', { p_source: 'project', p_id: project, p_from: plus(today, 2), p_to: plus(today, 20) });
  expect((await rpc(OWNER, 'crm_projects_list', { p_status: 'all' }))[0].dueOn).toBe(plus(today, 20));
  for (const k of ['shop', 'landing', 'crm', 'automation']) expect(await code(rpc(OWNER, 'crm_project_create', { p_client: client, p_kind: k, p_title: k }))).toBe('ok');
});

it('repeats events, skips one day, moves one day, and keeps the hour', async () => {
  const from = '2027-03-20', to = '2027-04-30'; // the clock changes inside this range
  const e = await rpc(OWNER, 'crm_event_save', { p_id: null, p_data: { title: 'פגישה', startsAt: '2027-03-21T10:00:00+02:00', repeat: 'weekly', repeatUntil: '2027-04-20', remind: [60] } });
  const days = async () => (await rpc(OWNER, 'crm_calendar', { p_from: from, p_to: to })).items.filter((i: { source: string }) => i.source === 'event');
  expect((await days()).map((d: { day: string; time: string }) => `${d.day} ${d.time}`)).toEqual(['2027-03-21 10:00', '2027-03-28 10:00', '2027-04-04 10:00', '2027-04-11 10:00', '2027-04-18 10:00']);
  await rpc(OWNER, 'crm_event_delete', { p_id: e.id, p_day: '2027-04-04' });
  await rpc(OWNER, 'crm_calendar_move', { p_source: 'event', p_id: e.id, p_from: '2027-04-11', p_to: '2027-04-13' });
  expect((await days()).map((d: { day: string; time: string }) => `${d.day} ${d.time}`)).toEqual(['2027-03-21 10:00', '2027-03-28 10:00', '2027-04-13 10:00', '2027-04-18 10:00']);
  const m = await rpc(OWNER, 'crm_event_save', { p_id: null, p_data: { title: 'סוף חודש', startsAt: '2027-01-31T10:00:00+02:00', repeat: 'monthly' } });
  const far = (await rpc(OWNER, 'crm_calendar', { p_from: '2028-02-01', p_to: '2028-03-31' })).items.filter((i: { id: string }) => i.id === m.id);
  expect(far.map((d: { day: string }) => d.day)).toEqual(['2028-02-29', '2028-03-31']);
  await rpc(OWNER, 'crm_event_delete', { p_id: m.id });
  const long = await rpc(OWNER, 'crm_event_save', { p_id: null, p_data: { title: 'חופשה', startsAt: '2027-05-30T10:00:00+03:00', endsAt: '2027-06-03T10:00:00+03:00' } });
  expect((await rpc(OWNER, 'crm_calendar', { p_from: '2027-06-01', p_to: '2027-06-30' })).items[0]).toMatchObject({ id: long.id, day: '2027-05-30', endDay: '2027-06-03' });
});

it('sends one event reminder at a time, and lets it be read, snoozed and opened again', async () => {
  await rpc(OWNER, 'crm_event_save', { p_id: null, p_data: { title: 'שיחה עם לקוח', startsAt: new Date(Date.now() + 30 * 6e4).toISOString(), remind: [10080, 1440, 60] } });
  await db.query('select crm_notify_scan()');
  const mine = (await notes()).filter((n) => n.title === 'שיחה עם לקוח');
  expect(mine).toHaveLength(1);
  const id = mine[0]!.id, open = async () => (await rpc(OWNER, 'crm_nav_counts')).notices as number;
  const n = await open();
  await rpc(OWNER, 'crm_notification_act', { p_id: id, p_act: 'snooze', p_until: new Date(Date.now() + 36e5).toISOString() });
  expect(await open()).toBe(n - 1);
  await db.query(`update crm_notifications set snoozed_until = now() - interval '1 second' where id = $1`, [id]); await db.query('select crm_notify_scan()');
  expect(await open()).toBe(n);
  await rpc(OWNER, 'crm_notification_act', { p_id: null, p_act: 'read' });
  expect(await open()).toBe(0);
});

it('feeds another calendar only with the right address, and never with sums', async () => {
  expect(await rpc(anon, 'crm_calendar_feed', { p_token: 'a'.repeat(64) })).toBeNull();
  const { feed } = await rpc(OWNER, 'crm_calendar_feed_set', { p_on: true });
  await rpc(OWNER, 'crm_charge_save', { p_data: { clientId: client, projectId: project, title: 'מקדמה', amountAgorot: 50000, dueOn: today } });
  const items = await rpc(anon, 'crm_calendar_feed', { p_token: feed });
  expect(items.length).toBeGreaterThan(3); expect(JSON.stringify(items)).not.toContain('amountAgorot');
  await rpc(OWNER, 'crm_calendar_feed_set', { p_on: false });
  expect(await rpc(anon, 'crm_calendar_feed', { p_token: feed })).toBeNull();
});

const good = { name: 'דנה כהן', stars: 2, text: 'היה בסדר, אבל לקח זמן', consent: true };
it('takes a review from a client link whatever the stars, and holds a stranger for approval', async () => {
  const q = await rpc(OWNER, 'crm_review_request', { p_client: client, p_project: project });
  expect((await rpc(OWNER, 'crm_review_request', { p_client: client, p_project: project })).id).toBe(q.id);
  await rpc(OWNER, 'crm_review_request', { p_client: client, p_project: project, p_id: q.id });
  expect(await rpc(anon, 'crm_review_visit', { p_token: q.token, p_event: 'open' })).toMatchObject({ done: false });
  expect(await rpc(anon, 'crm_review_submit', { p_data: good, p_token: q.token, p_bucket: 'a' })).toMatchObject({ ok: true, live: true });
  expect(await rpc(anon, 'crm_review_submit', { p_data: good, p_token: q.token, p_bucket: 'a' })).toMatchObject({ already: true });
  expect(await rpc(anon, 'crm_review_submit', { p_data: { ...good, name: 'זר', stars: 5 }, p_bucket: 'b' })).toMatchObject({ live: false });
  const pub = await rpc(anon, 'crm_reviews_public');
  expect(pub).toMatchObject({ total: 1, rating: 2 }); expect(pub.reviews[0]).toMatchObject({ source: 'direct', stars: 2 });
  for (const bad of [{ ...good, stars: 0 }, { ...good, consent: false }, { ...good, photo: 'data:text/html;base64,AAAA' }, { ...good, name: 'x' }]) expect(await code(rpc(anon, 'crm_review_submit', { p_data: bad, p_bucket: 'c' }))).toBe('22023');
  const all = await rpc(OWNER, 'crm_reviews_all');
  expect(all.requests[0]).toMatchObject({ clientName: 'לקוח' }); expect(all.requests[0].receivedAt).toBeTruthy();
  const stranger = all.reviews.find((r: { name: string }) => r.name === 'זר');
  expect(await code(rpc(OWNER, 'crm_review_set', { p_id: stranger.id, p_data: { state: 'hidden' } }))).toBe('22023');
  await rpc(OWNER, 'crm_review_set', { p_id: stranger.id, p_data: { state: 'published' } });
  expect(await rpc(anon, 'crm_reviews_public')).toMatchObject({ total: 2, rating: 3.5 });
});

it('imports without doubles, inside a source and between sources', async () => {
  const list = [{ source: 'google', externalId: 'g1', name: 'יוסי', stars: 5, text: 'מעולה', day: '2026-10-01' }, { source: 'b144', name: 'יוסי', stars: 5, text: 'מעולה', day: '2026-10-02' }];
  expect(await rpc(OWNER, 'crm_reviews_import', { p_list: list, p_publish: true, p_stats: { rating: 4.5, total: 12 } })).toEqual({ added: 2, known: 0 });
  expect(await rpc(OWNER, 'crm_reviews_import', { p_list: list, p_publish: true })).toEqual({ added: 0, known: 2 });
  const pub = await rpc(anon, 'crm_reviews_public');
  expect(pub.reviews.filter((r: { name: string }) => r.name === 'יוסי')).toHaveLength(1); expect(pub.google.total).toBe(12);
  expect(await rpc(OWNER, 'crm_review_rules', { p_rules: { auto: 'none', show: 4, b144Url: 'https://www.b144.co.il/x' } })).toMatchObject({ show: 4 });
  expect(await code(rpc(OWNER, 'crm_review_rules', { p_rules: { auto: 'none', show: 4, b144Url: 'https://evil.test/b144.co.il' } }))).toBe('22023');
});

it('measures time once and sets it against the money of the project', async () => {
  await rpc(OWNER, 'crm_time_start', { p_project: project });
  await rpc(OWNER, 'crm_time_start', { p_project: project });
  expect((await db.query(`select 1 from crm_time_entries where ended_at is null`)).rows).toHaveLength(1);
  await rpc(OWNER, 'crm_time_stop', {});
  await rpc(OWNER, 'crm_time_save', { p_id: null, p_data: { projectId: project, day: today, minutes: 120 } });
  expect(await code(rpc(OWNER, 'crm_time_save', { p_id: null, p_data: { projectId: project, day: plus(today, 1), minutes: 10 } }))).toBe('22023');
  const ch = (await rpc(OWNER, 'crm_finance', { p_year: null })).charges[0];
  await rpc(OWNER, 'crm_payment_record', { p_charge: ch.id, p_amount_agorot: 20000, p_happened_at: new Date().toISOString(), p_method: 'bit', p_reference: null, p_note: null, p_operation_key: randomUUID() });
  await rpc(OWNER, 'crm_expense_add', { p_data: { vendor: 'תמונות', issuedOn: today, amountAgorot: 5000, currency: 'ILS', clientId: client, projectId: project } });
  const p = (await rpc(OWNER, 'crm_time_get')).projects.find((x: { id: string }) => x.id === project);
  expect(p).toMatchObject({ minutes: 120, receivedAgorot: 20000, waitingAgorot: 30000, expensesAgorot: 5000 });
});

it('counts goals from the system and by hand, and says when one is reached', async () => {
  const y = today.slice(0, 4);
  const auto = await rpc(OWNER, 'crm_goal_save', { p_id: null, p_data: { title: 'הכנסות', period: 'year', startsOn: `${y}-01-01`, endsOn: `${y}-12-31`, metric: 'income', unit: 'ils', target: 20000 } });
  const hand = await rpc(OWNER, 'crm_goal_save', { p_id: null, p_data: { title: 'ספרים', scope: 'personal', period: 'year', startsOn: `${y}-01-01`, endsOn: `${y}-12-31`, target: 12 } });
  await rpc(OWNER, 'crm_goal_mark', { p_id: hand.id, p_day: today, p_value: 3 });
  expect(await code(rpc(OWNER, 'crm_goal_mark', { p_id: auto.id, p_day: today, p_value: 3 }))).toBe('P0002');
  await rpc(OWNER, 'crm_metric_set', { p_metric: 'instagram_followers', p_day: today, p_value: 500 });
  const g = await rpc(OWNER, 'crm_goals_get');
  expect(g.goals.map((x: { value: number }) => x.value)).toEqual([20000, 3]); expect(g.income.reduce((a: number, b: number) => a + b, 0)).toBe(20000);
  await db.query('select crm_goals_check()');
  expect((await notes()).some((n) => n.title === 'היעד הושג: הכנסות')).toBe(true);
});

it('lists who to call, with the deal and why it was lost', async () => {
  const l = await rpc(OWNER, 'site_lead_create', { p_data: { contactName: 'רון', phone: '0501234567' } }).catch(() => null);
  const id = l?.id ?? (await db.query<{ id: string }>(`insert into site_leads (source, contact_name, phone) values ('contact', 'רון', '0501234567') returning id`)).rows[0]!.id;
  await rpc(OWNER, 'crm_lead_deal', { p_id: id, p_data: { dealAgorot: 400000, chance: 60 } });
  const f = await rpc(OWNER, 'crm_followups');
  expect(f.rows.find((r: { id: string }) => r.id === id)).toMatchObject({ kind: 'new', amountAgorot: 400000, chance: 60 });
  expect((await rpc(OWNER, 'crm_leads'))[0]).toMatchObject({ dealAgorot: 400000, lostReason: null });
  expect(Array.isArray(await rpc(OWNER, 'crm_lead_history', { p_id: id }))).toBe(true);
});

it('checks client sites with a one-time ticket', async () => {
  const s = await rpc(OWNER, 'crm_site_save', { p_id: null, p_revision: null, p_data: { clientId: client, projectId: project, name: 'אתר', url: 'https://example.com', lifecycle: 'live', monitorEnabled: true } });
  const site = (s.site ?? s).id, token = (await db.query<{ token: string }>('insert into crm_jobs default values returning token')).rows[0]!.token;
  expect(await rpc(anon, 'crm_monitor_claim', { p_token: 'x' })).toBeNull();
  expect(await rpc(anon, 'crm_monitor_claim', { p_token: token })).toHaveLength(1);
  expect(await rpc(anon, 'crm_monitor_claim', { p_token: token })).toBeNull();
  await rpc(anon, 'crm_monitor_report', { p_token: token, p_site: site, p_category: 'ok', p_status: 200, p_ms: 300, p_detail: null, p_ssl: '2027-09-01' });
  expect(await code(rpc(anon, 'crm_monitor_report', { p_token: 'x', p_site: site, p_category: 'ok', p_status: 200, p_ms: 1, p_detail: null }))).toBe('42501');
  await rpc(OWNER, 'crm_site_backup', { p_site: site, p_day: today, p_note: 'מלא' });
  expect(await rpc(OWNER, 'crm_site_idea', { p_site: site, p_id: null, p_data: { kind: 'ux', body: 'כפתור גדול יותר' } })).toHaveLength(1);
  expect((await rpc(OWNER, 'crm_sites_list'))[0]).toMatchObject({ health: 'up', sslExpiresOn: '2027-09-01', backupOn: today, avgMs: 300, uptime: 100, ideas: 1 });
});

it('plans content and builds the report from the same numbers, once per period', async () => {
  const k = await rpc(OWNER, 'crm_campaign_save', { p_id: null, p_data: { name: 'השקה' } });
  const c = await rpc(OWNER, 'crm_content_save', { p_id: null, p_data: { title: 'ריל', kind: 'reel', publishAt: at(today), campaignId: k.id } });
  await rpc(OWNER, 'crm_content_save', { p_id: c.id, p_data: { state: 'published', reach: 900 } });
  expect((await rpc(OWNER, 'crm_content_list')).campaigns[0]).toMatchObject({ posts: 1, reach: 900 });
  expect(await rpc(OWNER, 'crm_growth_get', { p_from: plus(today, -30), p_to: today })).toMatchObject({ published: 1, reach: 900 });
  const a = await rpc(OWNER, 'crm_report_make', { p_period: 'month', p_from: today }), b = await rpc(OWNER, 'crm_report_make', { p_period: 'month', p_from: today });
  expect(a.id).toBe(b.id);
  const r = await rpc(OWNER, 'crm_report_get', { p_id: a.id });
  expect(r.data).toMatchObject({ income: 20000, expenses: 5000, careClients: 0 }); expect(r.data.before.income).toBe(0);
  await db.query('select crm_reports_tick()');
  expect((await rpc(OWNER, 'crm_reports_list')).items.length).toBeGreaterThan(0);
});

it('keeps everyone else out of every new function', async () => {
  const fns: [string, Record<string, unknown>][] = [
    ['crm_calendar', { p_from: today, p_to: today }], ['crm_event_save', { p_id: null, p_data: {} }], ['crm_event_delete', { p_id: randomUUID() }], ['crm_calendar_move', { p_source: 'event', p_id: randomUUID(), p_from: today, p_to: today }],
    ['crm_calendar_feed_set', { p_on: true }], ['crm_notifications_list', {}], ['crm_notification_act', { p_id: null, p_act: 'read' }], ['crm_notify_rules', { p_rules: {} }], ['crm_reviews_all', {}], ['crm_reviews_import', { p_list: [] }],
    ['crm_review_set', { p_id: randomUUID(), p_data: {} }], ['crm_review_rules', { p_rules: {} }], ['crm_review_request', { p_client: client }], ['crm_time_get', {}], ['crm_time_start', { p_project: project }], ['crm_time_stop', {}],
    ['crm_time_save', { p_id: null, p_data: {} }], ['crm_time_delete', { p_id: randomUUID() }], ['crm_lead_deal', { p_id: randomUUID(), p_data: {} }], ['crm_lead_history', { p_id: randomUUID() }], ['crm_followups', {}], ['crm_goals_get', {}],
    ['crm_goal_save', { p_id: null, p_data: {} }], ['crm_goal_mark', { p_id: randomUUID(), p_day: today, p_value: 1 }], ['crm_metric_set', { p_metric: 'instagram_followers', p_day: today, p_value: 1 }], ['crm_project_extra', { p_id: project, p_data: {} }],
    ['crm_project_template_run', { p_id: project }], ['crm_work_templates_list', {}], ['crm_work_template_save', { p_kind: 'brand', p_data: {} }], ['crm_site_ideas_list', { p_site: randomUUID() }], ['crm_site_idea', { p_site: randomUUID(), p_id: null, p_data: {} }],
    ['crm_site_backup', { p_site: randomUUID(), p_day: today }], ['crm_content_list', {}], ['crm_content_save', { p_id: null, p_data: {} }], ['crm_campaign_save', { p_id: null, p_data: {} }], ['crm_growth_get', { p_from: today, p_to: today }],
    ['crm_reports_list', {}], ['crm_report_get', { p_id: randomUUID() }], ['crm_report_make', { p_period: 'week', p_from: today }]];
  for (const [fn, args] of fns) { expect([fn, await code(rpc(OTHER, fn, args))]).toEqual([fn, '42501']); expect([fn, await code(rpc(anon, fn, args))]).not.toEqual([fn, 'ok']); }
  for (const fn of ['crm_calendar_items', 'crm_notify_scan', 'crm_metric', 'crm_report_data', 'crm_reviews_live']) expect(await code(rpc(OTHER, fn, {}))).not.toBe('ok');
  const open = await db.query(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'crm_%' and (not c.relrowsecurity or has_table_privilege('anon', c.oid, 'select') or has_table_privilege('authenticated', c.oid, 'select'))`);
  expect(open.rows).toEqual([]);
});
