import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

let db: PGlite;
let OWNER: LocalAuth, ANA: LocalAuth, BEN: LocalAuth;
let client: string, project: string, other: string;
const rpc = <T = any>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args); // eslint-disable-line @typescript-eslint/no-explicit-any
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return (e as { code?: string }).code ?? 'err'; } };
const user = async (email: string): Promise<LocalAuth> => {
  const r = await db.query<{ id: string }>('insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id', [email]);
  return { role: 'authenticated', userId: r.rows[0]!.id };
};
const outbox = async () => (await db.query<{ title: string; path: string }>(`select title, path from public.push_outbox where kind = 'portal' order by created_at`)).rows;

async function join(who: LocalAuth, email: string, name: string, clientId: string) {
  await rpc(who, 'crm_portal_enroll', { p_display_name: name });
  const contact = await db.query<{ id: string }>('insert into public.crm_contacts (client_id, name, email) values ($1, $2, $3) returning id', [clientId, name, email]);
  const acc = (await rpc(OWNER, 'crm_portal_accounts_list')).find((a: { email: string }) => a.email === email);
  await rpc(OWNER, 'crm_portal_link', { p_account: acc.id, p_contact: contact.rows[0]!.id, p_approve: true });
}

beforeAll(async () => {
  db = await openLocalDb(undefined, path.resolve(import.meta.dirname, '../..'));
  OWNER = await user('owner@rimov.test');
  await rpc(OWNER, 'site_me');
  await rpc(OWNER, 'crm_me');
  await db.query(`insert into public.push_subscriptions (endpoint, p256dh, auth, user_id) values ('https://web.push.apple.com/x', $1, $2, $3)`,
    ['A'.repeat(87), 'B'.repeat(22), (OWNER as { userId: string }).userId]);
  client = (await rpc(OWNER, 'crm_client_save', { p_id: null, p_revision: null, p_data: { name: 'מאפייה' } })).id;
  other = (await rpc(OWNER, 'crm_client_save', { p_id: null, p_revision: null, p_data: { name: 'אחר' } })).id;
  // a kind of project whose template has no approval stage at all
  project = (await rpc(OWNER, 'crm_project_create', { p_client: client, p_kind: 'maintenance', p_title: 'תחזוקה' })).id;
  await db.query('update public.crm_project_stages set needs_approval = false where project_id = $1', [project]);
  ANA = await user('ana@bakery.test');
  BEN = await user('ben@other.test');
  await join(ANA, 'ana@bakery.test', 'אנה', client);
  await join(BEN, 'ben@other.test', 'בן', other);
}, 120_000);

describe('portal drafts and change requests', () => {
  it('sends a link from a project without an approval stage and shares the project', async () => {
    expect((await rpc(ANA, 'crm_portal_home', { p_client: client })).projects).toHaveLength(0);
    expect(await code(rpc(OWNER, 'crm_draft_send', { p_project: project }))).toBe('22023');
    expect(await code(rpc(OWNER, 'crm_draft_send', { p_project: project, p_link: 'javascript:alert(1)' }))).toBe('23514');
    expect(await code(rpc(ANA, 'crm_draft_send', { p_project: project, p_link: 'https://x.test/a' }))).toBe('42501');
    const d = await rpc(OWNER, 'crm_draft_send', { p_project: project, p_link: 'https://draft.example.com/a', p_message: 'מוכן' });
    expect(d).toMatchObject({ version: 1, linkUrl: 'https://draft.example.com/a', fileId: null, state: 'open' });
    const home = await rpc(ANA, 'crm_portal_home', { p_client: client });
    expect(home.projects).toHaveLength(1);
    expect(home.waiting.approvals).toHaveLength(1);
  });

  it('client asks for corrections, gets a new version on the same thread, approves it', async () => {
    const one = (await rpc(ANA, 'crm_portal_project', { p_client: client, p_id: project })).approvals[0];
    await rpc(ANA, 'crm_portal_approval_decide', { p_client: client, p_request: one.id, p_version: 1, p_outcome: 'changes', p_reason: 'להגדיל לוגו' });
    const two = await rpc(OWNER, 'crm_draft_send', { p_project: project, p_link: 'https://draft.example.com/b' });
    expect(two.version).toBe(2);
    expect((await rpc(ANA, 'crm_portal_project', { p_client: client, p_id: project })).approvals[0].id).toBe(two.id);
    expect(await code(rpc(BEN, 'crm_portal_approval_decide', { p_client: client, p_request: two.id, p_version: 2, p_outcome: 'approved' }))).toBe('P0002');
    expect((await rpc(ANA, 'crm_portal_approval_decide', { p_client: client, p_request: two.id, p_version: 2, p_outcome: 'approved' })).state).toBe('approved');
  });

  it('takes a free change request, only for the own project, and shows the answer', async () => {
    expect(await code(rpc(BEN, 'crm_portal_request_add', { p_client: client, p_project: project, p_body: 'היי שלום' }))).toBe('P0002');
    expect(await code(rpc(BEN, 'crm_portal_request_add', { p_client: other, p_project: project, p_body: 'היי שלום' }))).toBe('P0002');
    expect(await code(rpc(ANA, 'crm_portal_request_add', { p_client: client, p_project: project, p_body: ' ' }))).toBe('22023');
    const q = await rpc(ANA, 'crm_portal_request_add', { p_client: client, p_project: project, p_body: 'להחליף תמונה' });
    expect(await code(rpc(ANA, 'crm_change_requests_list', { p_project: project }))).toBe('42501');
    expect(await code(rpc(ANA, 'crm_change_request_set', { p_id: q.id, p_done: true }))).toBe('42501');
    expect(await rpc(OWNER, 'crm_change_requests_list', { p_project: project })).toHaveLength(1);
    await rpc(OWNER, 'crm_change_request_set', { p_id: q.id, p_done: true, p_reply: 'הוחלף' });
    const seen = (await rpc(ANA, 'crm_portal_project', { p_client: client, p_id: project })).requests[0];
    expect(seen.reply).toBe('הוחלף');
    expect(seen.doneAt).toBeTruthy();
    expect((await rpc(OWNER, 'crm_dashboard')).clientUpdates.some((u: { note: string }) => u.note.includes('להחליף תמונה'))).toBe(true);
  });

  it('tells the phone about sign-ups, decisions and requests', async () => {
    const o = await outbox();
    expect(o.map((x) => x.title)).toEqual(['לקוח נרשם לפורטל', 'לקוח נרשם לפורטל', 'מאפייה: ביקשו תיקונים', 'מאפייה: הטיוטה אושרה', 'בקשת שינוי: מאפייה']);
    expect(o[4]!.path).toBe(`/crm/projects/${project}`);
  });
});
