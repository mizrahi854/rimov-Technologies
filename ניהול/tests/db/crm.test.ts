import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

const ROOT = path.resolve(import.meta.dirname, '../..');
let db: PGlite;
let OWNER: LocalAuth;
let OUTSIDER: LocalAuth;
const anon: LocalAuth = { role: 'anon' };
const rpc = <T = any>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args); // eslint-disable-line @typescript-eslint/no-explicit-any
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

async function user(email: string, confirmed = true): Promise<LocalAuth> {
  const r = await db.query<{ id: string }>(
    `insert into auth.users (email, email_confirmed_at) values ($1, ${confirmed ? 'now()' : 'null'}) returning id`, [email]);
  return { role: 'authenticated', userId: r.rows[0]!.id };
}
const code = async (p: Promise<unknown>) => {
  try { await p; return 'ok'; } catch (e) { return (e as { code?: string }).code ?? 'err'; }
};

let A: { client: string; contact: string; contact2: string; project: string };
let B: { client: string; contact: string; project: string };
let PA: LocalAuth; let PA2: LocalAuth; let PB: LocalAuth;

beforeAll(async () => {
  db = await openLocalDb(undefined, ROOT);
  OWNER = await user('owner@rimov.test');
  OUTSIDER = await user('outsider@rimov.test');
}, 120_000);

describe('owner and internal access', () => {
  it('bootstraps the first site admin as CRM owner and keeps others out', async () => {
    expect((await rpc(OWNER, 'site_me')).role).toBe('admin');
    expect((await rpc(OWNER, 'crm_me')).role).toBe('owner');
    expect(await rpc(OUTSIDER, 'crm_me')).toBeNull();
    expect(await code(rpc(OUTSIDER, 'crm_clients_list'))).toBe('42501');
    expect(await code(rpc(anon, 'crm_clients_list'))).not.toBe('ok');
    // internal helpers are not callable directly
    expect(await code(rpc(OWNER, 'crm_log', { p_action: 'x', p_target_type: 'y', p_target_id: 'z' }))).not.toBe('ok');
    expect((await rpc(OWNER, 'crm_whoami')).kind).toBe('owner');
  });
});

describe('clients, projects, tasks', () => {
  it('creates clients with contacts and a timeline', async () => {
    const c = await rpc(OWNER, 'crm_client_save', { p_id: null, p_revision: null, p_data: { name: 'מאפיית השדה', tags: ['אוכל', 'אוכל'] } });
    expect(c.tags).toEqual(['אוכל']);
    const t = await rpc(OWNER, 'crm_contact_save', { p_client: c.id, p_id: null, p_data: { name: 'דנה', email: 'Dana@Bakery.test', phone: '050-123-4567' } });
    expect(t.phone).toBe('+972501234567');
    expect(t.primary).toBe(true);
    const t2 = await rpc(OWNER, 'crm_contact_save', { p_client: c.id, p_id: null, p_data: { name: 'יוסי', email: 'yossi@bakery.test' } });
    expect(await code(rpc(OWNER, 'crm_contact_save', { p_client: c.id, p_id: null, p_data: { name: 'x', phone: '12' } }))).toBe('22023');
    const p = await rpc(OWNER, 'crm_project_create', { p_client: c.id, p_kind: 'brand', p_title: 'אתר תדמית', p_price_agorot: 800000, p_due_on: '2026-12-31' });
    expect(p.stages).toHaveLength(8);
    expect(p.currentStage.key).toBe('spec');
    A = { client: c.id, contact: t.id, contact2: t2.id, project: p.id };
    await rpc(OWNER, 'crm_timeline_add', { p_client: c.id, p_kind: 'call', p_note: 'סיכמנו על עיצוב נקי' });
    const full = await rpc(OWNER, 'crm_client_get', { p_id: c.id });
    expect(full.timeline.some((e: { kind: string }) => e.kind === 'call')).toBe(true);
    expect(full.projects).toHaveLength(1);

    const cb = await rpc(OWNER, 'crm_client_save', { p_id: null, p_revision: null, p_data: { name: 'סטודיו כחול' } });
    const tb = await rpc(OWNER, 'crm_contact_save', { p_client: cb.id, p_id: null, p_data: { name: 'רון', email: 'ron@blue.test' } });
    const pb = await rpc(OWNER, 'crm_project_create', { p_client: cb.id, p_kind: 'landing', p_title: 'דף נחיתה' });
    B = { client: cb.id, contact: tb.id, project: pb.id };
  });

  it('rejects stale revisions with a conflict', async () => {
    const c = await rpc(OWNER, 'crm_client_get', { p_id: A.client });
    await rpc(OWNER, 'crm_client_save', { p_id: A.client, p_revision: c.revision, p_data: { industry: 'מזון' } });
    expect(await code(rpc(OWNER, 'crm_client_save', { p_id: A.client, p_revision: c.revision, p_data: { industry: 'אחר' } }))).toBe('CF409');
  });

  it('moves stages, gates approval stages and requires a wait reason', async () => {
    let p = await rpc(OWNER, 'crm_project_get', { p_id: A.project });
    p = await rpc(OWNER, 'crm_project_move', { p_id: A.project, p_revision: p.revision, p_key: 'design' });
    expect(p.currentStage.key).toBe('design');
    // Cannot pass the approval stage before the design is approved.
    expect(await code(rpc(OWNER, 'crm_project_move', { p_id: A.project, p_revision: p.revision, p_key: 'dev' }))).toBe('22023');
    expect(await code(rpc(OWNER, 'crm_project_update', { p_id: A.project, p_revision: p.revision, p_patch: { status: 'waiting_client' } }))).toBe('22023');
    p = await rpc(OWNER, 'crm_project_update', { p_id: A.project, p_revision: p.revision, p_patch: { status: 'waiting_client', waitReason: 'מחכים ללוגו' } });
    expect(p.flags.map((f: { code: string }) => f.code)).toContain('waiting');
    expect(p.currentStage.status).toBe('waiting_client');
    p = await rpc(OWNER, 'crm_project_update', { p_id: A.project, p_revision: p.revision, p_patch: { status: 'active' } });
    expect(await code(rpc(OWNER, 'crm_project_update', { p_id: A.project, p_revision: p.revision, p_patch: { status: 'done' } }))).toBe('22023');
  });

  it('blocks completing a task while required checklist items are open', async () => {
    const t = await rpc(OWNER, 'crm_task_save', { p_id: null, p_revision: null, p_data: {
      title: 'לשלוח לוגו', projectId: A.project, assigneeContactId: A.contact, dueAt: new Date(Date.now() - 86400000).toISOString(),
      checklist: [{ label: 'קובץ וקטורי', required: true }, { label: 'צבעים', required: false }] } });
    expect(t.publishedAt).not.toBeNull();
    expect(t.overdue).toBe(true);
    expect(await code(rpc(OWNER, 'crm_task_status', { p_id: t.id, p_status: 'done' }))).toBe('22023');
    // contact of another client cannot be assigned
    expect(await code(rpc(OWNER, 'crm_task_save', { p_id: null, p_revision: null, p_data: { title: 'x', projectId: A.project, assigneeContactId: B.contact } }))).toBe('22023');
    const d = await rpc(OWNER, 'crm_dashboard');
    expect(d.overdue.some((x: { id: string }) => x.id === t.id)).toBe(true);
    expect(d.stuck.some((x: { id: string }) => x.id === A.project)).toBe(false);
  });

  it('finds clients, contacts and projects in search', async () => {
    const r = await rpc(OWNER, 'crm_search', { p_q: 'מאפי' });
    expect(r[0].type).toBe('client');
    const byMail = await rpc(OWNER, 'crm_search', { p_q: 'ron@blue' });
    expect(byMail.some((x: { id: string }) => x.id === B.client)).toBe(true);
    expect(await rpc(OWNER, 'crm_search', { p_q: 'x' })).toEqual([]);
  });
});

describe('lead conversion', () => {
  it('converts a won lead once, even when called twice', async () => {
    const lead = await rpc<{ lead: string }>(anon, 'site_public_lead', { p_data: { source: 'contact', businessName: 'גן ירוק', contactName: 'מיכל', phone: '0521112233', message: 'צריך אתר' } });
    expect(await code(rpc(OWNER, 'crm_lead_convert', { p_lead: lead.lead }))).toBe('22023'); // not won
    await rpc(OWNER, 'site_lead_update', { p_id: lead.lead, p_patch: { status: 'won' } });
    const [a, b] = await Promise.all([
      rpc(OWNER, 'crm_lead_convert', { p_lead: lead.lead }),
      rpc(OWNER, 'crm_lead_convert', { p_lead: lead.lead }),
    ]);
    expect(a.clientId).toBe(b.clientId);
    const c = await rpc(OWNER, 'crm_client_get', { p_id: a.clientId });
    expect(c.contacts[0].phone).toBe('+972521112233');
    expect(c.timeline.some((e: { source: string }) => e.source === 'lead')).toBe(true);
    expect((await rpc(OWNER, 'crm_lead_link', { p_lead: lead.lead })).clientId).toBe(a.clientId);
  });

  it('asks to choose when a similar client exists, and asks for a name when missing', async () => {
    const l1 = await rpc<{ lead: string }>(anon, 'site_public_lead', { p_data: { source: 'contact', contactName: 'דנה', email: 'dana@bakery.test' } });
    await rpc(OWNER, 'site_lead_update', { p_id: l1.lead, p_patch: { status: 'won' } });
    const r = await rpc(OWNER, 'crm_lead_convert', { p_lead: l1.lead });
    expect(r.needs).toBe('choice');
    expect(r.candidates[0].id).toBe(A.client);
    const linked = await rpc(OWNER, 'crm_lead_convert', { p_lead: l1.lead, p_client: A.client });
    expect(linked.clientId).toBe(A.client);
    const l2 = await rpc<{ lead: string }>(anon, 'site_public_lead', { p_data: { source: 'contact', contactName: 'אבי', email: 'avi@new.test' } });
    await rpc(OWNER, 'site_lead_update', { p_id: l2.lead, p_patch: { status: 'won' } });
    expect((await rpc(OWNER, 'crm_lead_convert', { p_lead: l2.lead })).needs).toBe('name');
    expect((await rpc(OWNER, 'crm_lead_convert', { p_lead: l2.lead, p_business_name: 'אבי שיפוצים' })).created).toBe(true);
  });
});

describe('portal accounts and isolation', () => {
  it('registers, verifies, waits and gets linked by the owner only', async () => {
    PA = await user('dana@bakery.test', false);
    expect((await rpc(PA, 'crm_portal_enroll', { p_display_name: 'דנה' })).state).toBe('unverified');
    expect((await rpc(PA, 'crm_whoami')).kind).toBe('portal');
    // A portal login is never made site admin or CRM owner.
    expect(await rpc(PA, 'site_me')).toBeNull();
    expect(await rpc(PA, 'crm_me')).toBeNull();
    expect(await code(rpc(PA, 'crm_portal_home', { p_client: A.client }))).toBe('42501');
    const acc = (await rpc(OWNER, 'crm_portal_accounts_list')).find((a: { email: string }) => a.email === 'dana@bakery.test');
    expect(await code(rpc(OWNER, 'crm_portal_link', { p_account: acc.id, p_contact: A.contact }))).toBe('22023'); // not verified
    await db.query(`update auth.users set email_confirmed_at = now() where id = $1`, [(PA as { userId: string }).userId]);
    expect((await rpc(PA, 'crm_portal_enroll')).state).toBe('pending');
    // same email domain / name never links automatically
    expect(await code(rpc(PA, 'crm_portal_home', { p_client: A.client }))).toBe('42501');
    const list = await rpc(OWNER, 'crm_portal_link', { p_account: acc.id, p_contact: A.contact, p_finance: true, p_approve: true, p_sign: true });
    expect(list.find((a: { id: string }) => a.id === acc.id).state).toBe('active');

    PA2 = await user('yossi@bakery.test');
    await rpc(PA2, 'crm_portal_enroll', { p_display_name: 'יוסי' });
    const acc2 = (await rpc(OWNER, 'crm_portal_accounts_list')).find((a: { email: string }) => a.email === 'yossi@bakery.test');
    await rpc(OWNER, 'crm_portal_link', { p_account: acc2.id, p_contact: A.contact2 });
    PB = await user('ron@blue.test');
    await rpc(PB, 'crm_portal_enroll', { p_display_name: 'רון' });
    const accB = (await rpc(OWNER, 'crm_portal_accounts_list')).find((a: { email: string }) => a.email === 'ron@blue.test');
    await rpc(OWNER, 'crm_portal_link', { p_account: accB.id, p_contact: B.contact });
  });

  it('shows only published work, only to the right client and contact', async () => {
    let home = await rpc(PA, 'crm_portal_home', { p_client: A.client });
    expect(home.projects).toHaveLength(0); // not published yet
    const p = await rpc(OWNER, 'crm_project_get', { p_id: A.project });
    await rpc(OWNER, 'crm_project_update', { p_id: A.project, p_revision: p.revision, p_patch: { published: true } });
    home = await rpc(PA, 'crm_portal_home', { p_client: A.client });
    expect(home.projects).toHaveLength(1);
    expect(home.waiting.tasks).toHaveLength(1);
    // the second contact of the same business does not see Dana's task
    expect((await rpc(PA2, 'crm_portal_home', { p_client: A.client })).waiting.tasks).toHaveLength(0);
    // client B cannot open client A by id, and vice versa
    expect(await code(rpc(PB, 'crm_portal_home', { p_client: A.client }))).toBe('P0002');
    expect(await code(rpc(PB, 'crm_portal_project', { p_client: B.client, p_id: A.project }))).toBe('P0002');
    expect(await code(rpc(PB, 'crm_clients_list'))).toBe('42501');
    expect(await code(rpc(PA, 'crm_portal_finance', { p_client: A.client }))).toBe('ok');
    expect(await code(rpc(PA2, 'crm_portal_finance', { p_client: A.client }))).toBe('P0002');
  });

  it('lets the assigned contact complete a task after the required checklist', async () => {
    const task = (await rpc(PA, 'crm_portal_tasks', { p_client: A.client }))[0];
    expect(await code(rpc(PA, 'crm_portal_task_complete', { p_client: A.client, p_task: task.id }))).toBe('22023');
    await rpc(PA, 'crm_portal_task_check', { p_client: A.client, p_task: task.id, p_item: task.checklist[0].id, p_checked: true });
    expect(await code(rpc(PA2, 'crm_portal_task_check', { p_client: A.client, p_task: task.id, p_item: task.checklist[0].id, p_checked: false }))).toBe('P0002');
    const done = await rpc(PA, 'crm_portal_task_complete', { p_client: A.client, p_task: task.id });
    expect(done.status).toBe('done');
    const d = await rpc(OWNER, 'crm_dashboard');
    expect(d.clientUpdates.length).toBeGreaterThan(0);
  });

  it('approves only the latest design version, once', async () => {
    const p = await rpc(OWNER, 'crm_project_get', { p_id: A.project });
    const stage = p.stages.find((s: { key: string }) => s.key === 'design_approval');
    const f1 = await rpc(OWNER, 'crm_file_begin', { p_data: { clientId: A.client, projectId: A.project, name: 'עיצוב-1.pdf', mime: 'application/pdf', bytes: 1000 } });
    await rpc(OWNER, 'crm_file_ready', { p_id: f1.id, p_bytes: 1000, p_sha256: sha('v1') });
    const v1 = await rpc(OWNER, 'crm_approval_create', { p_stage: stage.id, p_file: f1.id });
    const f2 = await rpc(OWNER, 'crm_file_begin', { p_data: { clientId: A.client, projectId: A.project, name: 'עיצוב-2.pdf', mime: 'application/pdf', bytes: 1200 } });
    await rpc(OWNER, 'crm_file_ready', { p_id: f2.id, p_bytes: 1200, p_sha256: sha('v2') });
    const v2 = await rpc(OWNER, 'crm_approval_create', { p_stage: stage.id, p_file: f2.id });
    expect(await code(rpc(PA, 'crm_portal_approval_decide', { p_client: A.client, p_request: v1.id, p_version: 1, p_outcome: 'approved' }))).toBe('CF409');
    expect(await code(rpc(PA2, 'crm_portal_approval_decide', { p_client: A.client, p_request: v2.id, p_version: 2, p_outcome: 'approved' }))).toBe('42501');
    expect(await code(rpc(PA, 'crm_portal_approval_decide', { p_client: A.client, p_request: v2.id, p_version: 2, p_outcome: 'changes' }))).toBe('22023');
    const [x, y] = await Promise.all([
      rpc(PA, 'crm_portal_approval_decide', { p_client: A.client, p_request: v2.id, p_version: 2, p_outcome: 'approved' }),
      rpc(PA, 'crm_portal_approval_decide', { p_client: A.client, p_request: v2.id, p_version: 2, p_outcome: 'approved' }),
    ]);
    expect(x.state).toBe('approved');
    expect(y.decision.outcome).toBe('approved');
    const fresh = await rpc(OWNER, 'crm_project_get', { p_id: A.project });
    const moved = await rpc(OWNER, 'crm_project_move', { p_id: A.project, p_revision: fresh.revision, p_key: 'dev' });
    expect(moved.currentStage.key).toBe('dev');
    // approval files are downloadable by the client, internal files are not
    expect(await code(rpc(PA, 'crm_file_access', { p_id: f2.id }))).toBe('ok');
    const internal = await rpc(OWNER, 'crm_file_begin', { p_data: { clientId: A.client, name: 'פנימי.pdf', mime: 'application/pdf', bytes: 10 } });
    await rpc(OWNER, 'crm_file_ready', { p_id: internal.id, p_bytes: 10 });
    expect(await code(rpc(PA, 'crm_file_access', { p_id: internal.id }))).toBe('P0002');
    expect(await code(rpc(PB, 'crm_file_access', { p_id: f2.id }))).toBe('P0002');
  });

  it('blocks immediately, and a deleted login re-registers as a new identity that needs linking', async () => {
    const acc = (await rpc(OWNER, 'crm_portal_accounts_list')).find((a: { email: string }) => a.email === 'ron@blue.test');
    await rpc(OWNER, 'crm_portal_account_act', { p_account: acc.id, p_action: 'block' });
    expect(await code(rpc(PB, 'crm_portal_home', { p_client: B.client }))).toBe('42501');
    await rpc(OWNER, 'crm_portal_account_act', { p_account: acc.id, p_action: 'unblock' });
    expect(await code(rpc(PB, 'crm_portal_home', { p_client: B.client }))).toBe('ok');
    await rpc(OWNER, 'crm_portal_account_act', { p_account: acc.id, p_action: 'delete' });
    expect(await code(rpc(PB, 'crm_portal_home', { p_client: B.client }))).toBe('42501');
    expect((await rpc(PB, 'crm_portal_enroll', { p_display_name: 'רון' })).state).toBe('pending');
    expect(await code(rpc(PB, 'crm_portal_home', { p_client: B.client }))).toBe('42501');
    // the client and its history stay
    expect((await rpc(OWNER, 'crm_client_get', { p_id: B.client })).name).toBe('סטודיו כחול');
  });
});

describe('sites and monitoring', () => {
  let site: string;
  it('tracks renewals and maintenance suggestions', async () => {
    const s = await rpc(OWNER, 'crm_site_save', { p_id: null, p_revision: null, p_data: {
      clientId: A.client, projectId: A.project, name: 'אתר המאפייה', url: 'https://bakery.example.com', lifecycle: 'live', plan: 'basic', monitorEnabled: true } });
    site = s.id;
    expect(await code(rpc(OWNER, 'crm_site_save', { p_id: null, p_revision: null, p_data: { clientId: A.client, projectId: B.project, name: 'x', url: 'https://x.example.com' } }))).toBe('22023');
    const soon = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
    const open = await rpc(OWNER, 'crm_asset_save', { p_site: site, p_id: null, p_data: { kind: 'domain', label: 'bakery.example.com', renewOn: soon, payer: 'client' } });
    expect(open.suggestions.some((g: { title: string }) => g.title.includes('דומיין'))).toBe(true);
    const d = await rpc(OWNER, 'crm_dashboard');
    expect(d.renewals.some((r: { siteId: string }) => r.siteId === site)).toBe(true);
    const after = await rpc(OWNER, 'crm_maintenance_add', { p_site: site, p_data: { title: 'עדכון שעות פתיחה', internalNotes: 'שיניתי בקובץ', clientSummary: 'עודכנו שעות הפתיחה', publish: true } });
    expect(after.maintenance[0].publishedAt).not.toBeNull();
    expect(await code(rpc(OWNER, 'crm_maintenance_add', { p_site: site, p_data: { title: 'x', publish: true } }))).not.toBe('ok');
    let ps = await rpc(PA, 'crm_portal_sites', { p_client: A.client });
    expect(ps).toHaveLength(0); // site not published to the portal yet
    const cur = await rpc(OWNER, 'crm_site_open', { p_id: site });
    await rpc(OWNER, 'crm_site_save', { p_id: site, p_revision: cur.revision, p_data: { published: true } });
    ps = await rpc(PA, 'crm_portal_sites', { p_client: A.client });
    expect(ps[0].updates[0].summary).toBe('עודכנו שעות הפתיחה');
    expect(JSON.stringify(ps)).not.toContain('שיניתי בקובץ');
  });

  it('marks suspect on one failure, down after two slots, and recovers after two successes', async () => {
    let r = await rpc(OWNER, 'crm_monitor_record', { p_site: site, p_category: 'fail', p_status: 503, p_ms: 100, p_detail: 'HTTP 503' });
    expect(r.health).toBe('suspect');
    // simulate the previous slot
    await db.query(`update public.crm_site_checks set slot_at = slot_at - interval '15 minutes' where site_id = $1`, [site]);
    r = await rpc(OWNER, 'crm_monitor_record', { p_site: site, p_category: 'fail', p_status: 503, p_ms: 100, p_detail: 'HTTP 503' });
    expect(r.health).toBe('down');
    expect(r.incidents.filter((i: { closedAt: string | null }) => !i.closedAt)).toHaveLength(1);
    await db.query(`update public.crm_site_checks set slot_at = slot_at - interval '15 minutes' where site_id = $1`, [site]);
    r = await rpc(OWNER, 'crm_monitor_record', { p_site: site, p_category: 'ok', p_status: 200, p_ms: 90, p_detail: null });
    expect(r.health).toBe('down');
    await db.query(`update public.crm_site_checks set slot_at = slot_at - interval '15 minutes' where site_id = $1`, [site]);
    r = await rpc(OWNER, 'crm_monitor_record', { p_site: site, p_category: 'ok', p_status: 200, p_ms: 90, p_detail: null });
    expect(r.health).toBe('up');
    expect(r.incidents.filter((i: { closedAt: string | null }) => !i.closedAt)).toHaveLength(0);
  });

  it('accepts scheduler results only with the owner token', async () => {
    expect(await code(rpc(anon, 'crm_monitor_targets_with_token', { p_token: 'nope' }))).toBe('42501');
    await rpc(OWNER, 'crm_monitor_token_set', { p_token_sha256: sha('tok-123') });
    const targets = await rpc(anon, 'crm_monitor_targets_with_token', { p_token: 'tok-123' });
    expect(targets.some((t: { id: string }) => t.id === site)).toBe(true);
  });
});

describe('money and documents', () => {
  let charge: string;
  it('records partial payments idempotently and reverses them', async () => {
    const c = await rpc(OWNER, 'crm_charge_save', { p_data: { clientId: A.client, projectId: A.project, title: 'מקדמה 40%', amountAgorot: 320000, dueOn: '2026-11-01' } });
    charge = c.id;
    expect(c.late).toBe(true);
    const op = randomUUID();
    const at = new Date().toISOString();
    let r = await rpc(OWNER, 'crm_payment_record', { p_charge: charge, p_amount_agorot: 100000, p_happened_at: at, p_method: 'transfer', p_reference: '123', p_note: null, p_operation_key: op });
    r = await rpc(OWNER, 'crm_payment_record', { p_charge: charge, p_amount_agorot: 100000, p_happened_at: at, p_method: 'transfer', p_reference: '123', p_note: null, p_operation_key: op });
    expect(r.paidAgorot).toBe(100000);
    expect(r.status).toBe('partial');
    expect(await code(rpc(OWNER, 'crm_payment_record', { p_charge: charge, p_amount_agorot: 999999, p_happened_at: at, p_method: 'bit', p_reference: null, p_note: null, p_operation_key: randomUUID() }))).toBe('22023');
    const rev = await rpc(OWNER, 'crm_payment_reverse', { p_payment: r.payments[0].id, p_reason: 'הוזן בטעות', p_operation_key: randomUUID() });
    expect(rev.paidAgorot).toBe(0);
    await rpc(OWNER, 'crm_payment_record', { p_charge: charge, p_amount_agorot: 320000, p_happened_at: at, p_method: 'bit', p_reference: null, p_note: null, p_operation_key: randomUUID() });
    const f = await rpc(OWNER, 'crm_finance', { p_year: null });
    const month = f.months.find((m: { month: string }) => m.month === at.slice(0, 7));
    expect(month.receivedAgorot).toBe(320000);
  });

  it('creates retainer charges once per month', async () => {
    await rpc(OWNER, 'crm_retainer_save', { p_id: null, p_data: { clientId: A.client, name: 'תחזוקה בסיסית', monthlyAgorot: 25000, billingDay: 31, startsOn: '2026-09-01' } });
    const a = await rpc(OWNER, 'crm_finance', { p_year: null });
    const b = await rpc(OWNER, 'crm_finance', { p_year: null });
    const count = (x: { charges: { retainerId: string | null }[] }) => x.charges.filter((c) => c.retainerId).length;
    const [y, m] = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }).split('-').map(Number);
    const months = (y! - 2026) * 12 + m! - 8; // one a month since Sep 2026
    expect(count(a)).toBe(months);
    expect(count(b)).toBe(months);
    expect(a.charges.find((c: { periodMonth: string }) => c.periodMonth === '2026-09-01').dueOn).toBe('2026-09-30');
  });

  it('keeps contracts and payment notices unshareable until enabled, then signs once', async () => {
    const doc = await rpc(OWNER, 'crm_document_create', { p_data: { kind: 'agreement', clientId: A.client, projectId: A.project } });
    expect(doc.status).toBe('draft');
    expect(doc.missing).toContain('business.legal_name');
    expect(doc.restrictions.canPublish).toBe(false);
    const signer = doc.contacts.find((c: { canSign: boolean }) => c.canSign);
    const pub = (d: typeof doc) => rpc(OWNER, 'crm_document_publish', { p_id: d.id, p_revision: d.revision, p_html_sha256: sha('html'), p_snapshot: d.data,
      p_recipients: [{ membershipId: signer.membershipId, purpose: 'signer' }] });
    expect(await code(pub(doc))).toBe('22023'); // signing disabled
    expect(await code(rpc(OWNER, 'crm_business_save', { p_data: { signingEnabled: true, reviewedNote: 'נבדק' } }))).toBe('22023'); // legal party missing
    await rpc(OWNER, 'crm_business_save', { p_data: { legalName: 'בדיקה בע"מ', signerName: 'בודק', signingEnabled: true, reviewedNote: 'נבדק מול עו"ד' } });
    // payment notices stay off without a registered business
    expect(await code(rpc(OWNER, 'crm_business_save', { p_data: { paymentNoticeEnabled: true, reviewedNote: 'נבדק מול רו"ח' } }))).toBe('22023');
    let d = await rpc(OWNER, 'crm_document_get', { p_id: doc.id });
    expect(await code(rpc(OWNER, 'crm_document_publish', { p_id: d.id, p_revision: d.revision, p_html_sha256: sha('html'), p_snapshot: { ...d.data, 'client.name': 'זיוף' },
      p_recipients: [{ membershipId: signer.membershipId, purpose: 'signer' }] }))).toBe('CF409');
    d = await pub(d);
    expect(d.number).toMatch(/^A-\d{4}-0001$/);
    expect(d.status).toBe('sent');

    expect(await code(rpc(PB, 'crm_portal_document_open', { p_client: A.client, p_doc: d.id }))).not.toBe('ok');
    const opened = await rpc(PA, 'crm_portal_document_open', { p_client: A.client, p_doc: d.id });
    expect(opened.canSign).toBe(true);
    const token = 'challenge-token-1';
    await rpc(PA, 'crm_portal_sign_challenge', { p_client: A.client, p_doc: d.id, p_token_sha256: sha(token) });
    const args = { p_client: A.client, p_doc: d.id, p_version: opened.versionId, p_token: token, p_pre_sign_sha256: sha('html'),
                   p_consent_version: 'v1', p_ip_cipher: null, p_device: 'test' };
    expect(await code(rpc(PA, 'crm_portal_sign', { ...args, p_pre_sign_sha256: sha('other') }))).toBe('CF409');
    const [s1, s2] = await Promise.all([rpc(PA, 'crm_portal_sign', args), rpc(PA, 'crm_portal_sign', args)]);
    expect(s1.evidenceSha256).toBe(s2.evidenceSha256);
    const after = await rpc(OWNER, 'crm_document_get', { p_id: d.id });
    expect(after.status).toBe('signed');
    expect(after.signature.signer.email).toBe('dana@bakery.test');

    // payment acknowledgement: draft only
    const fin = await rpc(OWNER, 'crm_finance', { p_year: null });
    const paid = fin.charges.find((c: { id: string }) => c.id === charge);
    const live = paid.payments.find((p: { kind: string; reversed: boolean }) => p.kind === 'receipt' && !p.reversed);
    const notice = await rpc(OWNER, 'crm_document_create', { p_data: { kind: 'payment_notice', clientId: A.client, paymentEventId: live.id } });
    expect(notice.restrictions.canPublish).toBe(false);
    expect(notice.version.blocks.some((b: { type: string }) => b.type === 'notice')).toBe(true);
    expect(await code(rpc(OWNER, 'crm_document_save', { p_id: notice.id, p_revision: notice.revision, p_title: null,
      p_blocks: notice.version.blocks.filter((b: { type: string }) => b.type !== 'notice') }))).toBe('22023');
    expect(await code(rpc(OWNER, 'crm_document_publish', { p_id: notice.id, p_revision: notice.revision, p_html_sha256: sha('n'), p_snapshot: notice.data,
      p_recipients: [{ membershipId: signer.membershipId, purpose: 'reader' }] }))).toBe('22023');
  });
});

describe('vault storage', () => {
  it('stores only ciphertext and rate-limits unlock attempts', async () => {
    const hex = (n: number) => 'ab'.repeat(n);
    expect((await rpc(OWNER, 'crm_vault_state')).enabled).toBe(false);
    expect(await code(rpc(OWNER, 'crm_vault_setup', { p_wrapped: hex(48), p_nonce: hex(12), p_salt: hex(16), p_params: {}, p_recovery: null, p_recovery_nonce: null, p_selftest: false, p_request: randomUUID() }))).toBe('22023');
    await rpc(OWNER, 'crm_vault_setup', { p_wrapped: hex(48), p_nonce: hex(12), p_salt: hex(16), p_params: { m: 1 }, p_recovery: null, p_recovery_nonce: null, p_selftest: true, p_request: randomUUID() });
    expect(await code(rpc(PA, 'crm_vault_state'))).toBe('42501');
    for (let i = 0; i < 5; i++) await rpc(OWNER, 'crm_vault_attempt', { p_action: 'unlock', p_outcome: 'fail', p_request: randomUUID() });
    const r = await rpc(OWNER, 'crm_vault_session_open', { p_token_sha256: sha('t'), p_sealed: hex(48), p_seal_nonce: hex(12), p_server_key_version: 1, p_request: randomUUID() });
    expect(r.rateLimited).toBe(true);
    expect(await code(rpc(OWNER, 'crm_vault_session_use', { p_token_sha256: sha('t') }))).toBe('42501');
    // nothing from the vault shows up in search
    expect(await rpc(OWNER, 'crm_search', { p_q: 'vault' })).toEqual([]);
  });
});
