import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

const ROOT = path.resolve(import.meta.dirname, '../..');
let db: PGlite;
let ADMIN: LocalAuth;
let SALES: LocalAuth;
let OUTSIDER: LocalAuth;
const anon: LocalAuth = { role: 'anon' };
const rpc = <T>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args);

beforeAll(async () => {
  db = await openLocalDb(undefined, ROOT);
  const u = await db.query<{ id: string }>(
    `insert into auth.users (email) values ('boss@rimov.test'), ('sales@rimov.test'), ('other@rimov.test') returning id`,
  );
  ADMIN = { role: 'authenticated', userId: u.rows[0]!.id };
  SALES = { role: 'authenticated', userId: u.rows[1]!.id };
  OUTSIDER = { role: 'authenticated', userId: u.rows[2]!.id };
}, 60_000);

describe('site admin', () => {
  it('makes the first user admin; others have no access until added', async () => {
    expect((await rpc<{ role: string }>(ADMIN, 'site_me')).role).toBe('admin');
    await expect(rpc(OUTSIDER, 'site_dashboard')).rejects.toThrow();
    await rpc(ADMIN, 'site_member_set', { p_email: 'sales@rimov.test', p_role: 'sales' });
    expect((await rpc<{ role: string }>(SALES, 'site_me')).role).toBe('sales');
    // The last admin cannot be demoted.
    await expect(rpc(ADMIN, 'site_member_set', { p_email: 'boss@rimov.test', p_role: 'sales' })).rejects.toThrow();
  });

  it('seeds content once, publishes versions and restores them', async () => {
    await rpc(ADMIN, 'site_seed', {
      p_docs: { 'page:home': { title: 'דף הבית', v: 1 }, quiz: { steps: [] } },
      p_items: [{ type: 'project', data: { title: 'א' }, live: true }],
      p_live: ['page:home'],
    });
    const again = await rpc<{ added: number }>(ADMIN, 'site_seed', { p_docs: { 'page:home': { title: 'אחר' } }, p_items: [], p_live: [] });
    expect(again.added).toBe(0);
    await rpc(ADMIN, 'site_doc_save', { p_key: 'page:home', p_draft: { title: 'דף הבית', v: 2 } });
    const pub = await rpc<{ version: number; dirty: boolean }>(ADMIN, 'site_doc_publish', { p_key: 'page:home' });
    expect(pub).toMatchObject({ version: 2, dirty: false });
    const back = await rpc<{ draft: { v: number }; dirty: boolean }>(ADMIN, 'site_doc_restore', { p_key: 'page:home', p_version: 1 });
    expect(back.draft.v).toBe(1);
    expect(back.dirty).toBe(true);
    // Sales cannot edit content.
    await expect(rpc(SALES, 'site_doc_save', { p_key: 'page:home', p_draft: {} })).rejects.toThrow();
    // Public content shows only what is published, and never the questionnaire.
    const pubContent = await rpc<{ docs: Record<string, { v: number }>; items: unknown[] }>(anon, 'site_public_content');
    expect(pubContent.docs['page:home']!.v).toBe(2);
    expect(pubContent.docs.quiz).toBeUndefined();
    expect(pubContent.items).toHaveLength(1);
  });

  it('runs the day-one scenario: questionnaire → demo → call request → lead card', async () => {
    await rpc(ADMIN, 'site_doc_save', { p_key: 'quiz', p_draft: { steps: [{ id: 's1', questions: [] }], capabilities: [] } });
    await rpc(ADMIN, 'site_doc_publish', { p_key: 'quiz' });
    const q = await rpc<{ version: number }>(anon, 'site_public_quiz');
    const { session } = await rpc<{ session: string }>(anon, 'site_public_quiz_start', { p_version: q.version });
    const sub = await rpc<{ token: string }>(anon, 'site_public_quiz_submit', {
      p_session: session, p_version: q.version, p_answers: { industry: 'clinic' }, p_result: { industryLabel: 'קליניקה' },
      p_template: 'clinic', p_business: 'קליניקת שקד', p_capabilities: ['appointments', 'followups'],
    });
    expect(sub.token).toMatch(/^[0-9a-f]{32}$/);
    // Submitting twice returns the same demo.
    const twice = await rpc<{ token: string }>(anon, 'site_public_quiz_submit', {
      p_session: session, p_version: q.version, p_answers: {}, p_result: {}, p_template: 'clinic', p_business: 'x', p_capabilities: [],
    });
    expect(twice.token).toBe(sub.token);

    const demo = await rpc<{ businessName: string; capabilities: string[] }>(anon, 'site_public_demo', { p_token: sub.token });
    expect(demo).toMatchObject({ businessName: 'קליניקת שקד', capabilities: ['appointments', 'followups'] });

    const lead = await rpc<{ lead: string }>(anon, 'site_public_lead', { p_data: { demoToken: sub.token, contactName: 'שקד', phone: '0501234567' } });
    const again = await rpc<{ lead: string; again: boolean }>(anon, 'site_public_lead', { p_data: { demoToken: sub.token, phone: '0501234567' } });
    expect(again).toMatchObject({ lead: lead.lead, again: true });

    const card = await rpc<{
      source: string; businessName: string; industry: string; needs: string[];
      quiz: { answers: unknown }; demo: { token: string; views: number }; events: unknown[];
    }>(SALES, 'site_lead_get', { p_id: lead.lead });
    expect(card).toMatchObject({ source: 'quiz', businessName: 'קליניקת שקד', industry: 'קליניקה', needs: ['appointments', 'followups'] });
    expect(card.quiz.answers).toEqual({ industry: 'clinic' });
    expect(card.demo).toMatchObject({ token: sub.token, views: 1 });
    expect(card.events).toHaveLength(2);

    const upd = await rpc<{ status: string; nextAction: string }>(SALES, 'site_lead_update', {
      p_id: lead.lead, p_patch: { status: 'contacted', nextAction: 'שיחת אפיון', nextActionAt: new Date(Date.now() - 1000).toISOString() },
    });
    expect(upd).toMatchObject({ status: 'contacted', nextAction: 'שיחת אפיון' });
    const dash = await rpc<{ leads: { overdue: number }; quiz: { started: number; sawDemo: number; requestedCall: number } }>(ADMIN, 'site_dashboard');
    expect(dash.leads.overdue).toBe(1);
    expect(dash.quiz).toMatchObject({ started: 1, sawDemo: 1, requestedCall: 1 });

    // A revoked link stops working.
    await rpc(SALES, 'site_demo_link_revoke', { p_token: sub.token });
    expect(await rpc(anon, 'site_public_demo', { p_token: sub.token })).toBeNull();
  });

  it('keeps tables closed to direct access', async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.exec('set local role anon');
        await tx.query('select * from public.site_leads');
      }),
    ).rejects.toThrow();
    await expect(rpc(anon, 'site_leads_list')).rejects.toThrow();
  });

  it('contact form needs a phone or email', async () => {
    await expect(rpc(anon, 'site_public_lead', { p_data: { source: 'contact', contactName: 'בלי פרטים' } })).rejects.toThrow();
    const ok = await rpc<{ lead: string }>(anon, 'site_public_lead', { p_data: { source: 'contact', contactName: 'דנה', email: 'D@x.co' } });
    const card = await rpc<{ email: string; source: string }>(ADMIN, 'site_lead_get', { p_id: ok.lead });
    expect(card).toMatchObject({ email: 'd@x.co', source: 'contact' });
  });
});
