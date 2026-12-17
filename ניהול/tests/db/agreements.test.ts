import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT } from '@/lib/agreements/content';
import { hashContent, hashToken, newToken } from '@/lib/agreements/hash';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

const ROOT = path.resolve(import.meta.dirname, '../..');
let db: PGlite;
let OWNER: LocalAuth;
let OTHER: LocalAuth;
const anon: LocalAuth = { role: 'anon' };
const rpc = <T>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args);
const future = () => new Date(Date.now() + 14 * 864e5).toISOString();
// Smallest valid-looking PNG payload for the function's shape check (real PNGs are checked by the route).
const PNG = 'iVBORw0KGgo' + 'A'.repeat(200);
const hash = hashContent(DEFAULT_CONTENT);

async function create(token = newToken()) {
  const r = await rpc<{ id: string; publicId: string; version: number }>(OWNER, 'agreement_admin_create', {
    p_content: DEFAULT_CONTENT, p_hash: hash, p_invite_email: 'gilad@example.com', p_token_hash: hashToken(token), p_expires_at: future(),
  });
  return { ...r, token };
}
const clientSign = (token: string, over: Record<string, unknown> = {}) =>
  rpc<{ ok: boolean; replay: boolean; completed: boolean }>(anon, 'agreement_public_sign', {
    p_token_hash: hashToken(token), p_full_name: 'גלעד שעשוע', p_company: 'Rentus', p_email: 'g@rentus.co.il',
    p_signature: PNG, p_hash: hash, p_ip: '1.2.3.4', p_ua: 'test', ...over,
  });
const code = async (p: Promise<unknown>) => p.then(() => null, (e: { code?: string; hint?: string }) => ({ code: e.code, hint: e.hint }));

beforeAll(async () => {
  db = await openLocalDb(undefined, ROOT);
  const u = await db.query<{ id: string }>(`insert into auth.users (email) values ('boss@rimov.test'), ('x@rimov.test') returning id`);
  OWNER = { role: 'authenticated', userId: u.rows[0]!.id };
  OTHER = { role: 'authenticated', userId: u.rows[1]!.id };
  await db.query(`insert into public.crm_internal_members (auth_user_id, email, role) values ($1, 'boss@rimov.test', 'owner')`, [u.rows[0]!.id]);
}, 60_000);

describe('agreements: access', () => {
  it('admin functions are owner-only; anon cannot call them or read tables', async () => {
    expect(await code(rpc(OTHER, 'agreement_admin_list'))).toMatchObject({ code: '42501' });
    expect(await code(rpc(anon, 'agreement_admin_list'))).not.toBeNull();
    expect(await code(db.transaction(async (tx) => { await tx.exec('set local role anon'); await tx.query('select * from public.sign_agreements'); }))).not.toBeNull();
    expect(await code(db.transaction(async (tx) => { await tx.exec('set local role authenticated'); await tx.query('select * from public.sign_agreement_signatures'); }))).not.toBeNull();
    // Internal helpers are not callable from the API roles.
    expect(await code(rpc(anon, 'agreement_sign_core', {}))).not.toBeNull();
  });
});

describe('agreements: tokens', () => {
  it('knows nothing for a bad token, and reports revoked/expired/superseded without leaking content', async () => {
    expect(await rpc(anon, 'agreement_public_get', { p_token_hash: hashToken('nope') })).toEqual({ state: 'invalid' });
    expect(await rpc(anon, 'agreement_public_get', { p_token_hash: 'zz' })).toEqual({ state: 'invalid' });
    const a = await create();
    const ok = await rpc<{ state: string; agreement: { publicId: string } }>(anon, 'agreement_public_get', { p_token_hash: hashToken(a.token) });
    expect(ok.state).toBe('ok');
    expect(ok.agreement.publicId).toBe(a.publicId);
    // New link revokes the old one.
    const t2 = newToken();
    await rpc(OWNER, 'agreement_admin_new_link', { p_id: a.id, p_token_hash: hashToken(t2), p_expires_at: future() });
    expect(await rpc(anon, 'agreement_public_get', { p_token_hash: hashToken(a.token) })).toEqual({ state: 'revoked' });
    expect((await rpc<{ state: string }>(anon, 'agreement_public_get', { p_token_hash: hashToken(t2) })).state).toBe('ok');
    // Expiry.
    await db.query(`update public.sign_agreement_invites set expires_at = now() - interval '1 minute' where token_hash = $1`, [hashToken(t2)]);
    expect(await rpc(anon, 'agreement_public_get', { p_token_hash: hashToken(t2) })).toEqual({ state: 'expired' });
    expect(await code(clientSign(t2))).toMatchObject({ code: 'P0002' });
  });
});

describe('agreements: signing', () => {
  it('signs atomically, is idempotent, rejects a stale hash, and completes when both signed', async () => {
    const a = await create();
    expect(await code(clientSign(a.token, { p_hash: 'a'.repeat(64) }))).toEqual({ code: 'CF409', hint: 'content_changed' });
    expect(await code(clientSign(a.token, { p_signature: 'not-a-png' }))).toMatchObject({ code: '22023', hint: 'signature' });
    expect(await code(clientSign(a.token, { p_email: 'bad' }))).toMatchObject({ hint: 'email' });
    expect(await code(clientSign(a.token, { p_company: '' }))).toMatchObject({ hint: 'company' });

    const first = await clientSign(a.token);
    expect(first).toMatchObject({ ok: true, replay: false, completed: false });
    // Double click / replay: same result, no duplicate, even with a different payload or stale hash.
    const again = await clientSign(a.token, { p_full_name: 'מישהו אחר', p_hash: 'b'.repeat(64) });
    expect(again).toMatchObject({ ok: true, replay: true });
    const rows = await db.query(`select count(*)::int as n, min(full_name) as name from public.sign_agreement_signatures where agreement_id = $1`, [a.id]);
    expect(rows.rows[0]).toMatchObject({ n: 1, name: 'גלעד שעשוע' });
    // The invite is used, and the done state is still readable.
    const view = await rpc<{ state: string; signatures: Record<string, { fullName: string; contactEmail?: string }> }>(anon, 'agreement_public_get', { p_token_hash: hashToken(a.token) });
    expect(view.signatures.client?.fullName).toBe('גלעד שעשוע');
    expect(view.signatures.client?.contactEmail).toBeUndefined();
    // Not complete yet: no PDF.
    expect(await rpc(anon, 'agreement_pdf_claim_token', { p_token_hash: hashToken(a.token) })).toEqual({ state: 'not_completed' });

    // The owner signs; name and role come from the stored content.
    expect(await code(rpc(OTHER, 'agreement_admin_sign', { p_id: a.id, p_hash: hash, p_signature: PNG, p_ip: 'x', p_ua: 'y' }))).toMatchObject({ code: '42501' });
    const prov = await rpc<{ completed: boolean }>(OWNER, 'agreement_admin_sign', { p_id: a.id, p_hash: hash, p_signature: PNG, p_ip: '5.6.7.8', p_ua: 'ua' });
    expect(prov.completed).toBe(true);
    const admin = await rpc<{ agreement: { status: string; completedAt: string }; signatures: Record<string, { fullName: string; ip?: string; contactEmail?: string }>; events: { kind: string }[] }>(OWNER, 'agreement_admin_get', { p_id: a.id });
    expect(admin.agreement.status).toBe('completed');
    expect(admin.signatures.provider?.fullName).toBe('ינאי מזרחי');
    expect(admin.signatures.client).toMatchObject({ contactEmail: 'g@rentus.co.il', ip: '1.2.3.4' });
    expect(admin.events.map((e) => e.kind)).toEqual(['created', 'link_created', 'signed', 'link_opened', 'signed', 'completed']);
    // Completed: signing again is a replay, never a second row.
    expect(await clientSign(a.token)).toMatchObject({ replay: true, completed: true });
  });

  it('serialises concurrent submissions into one signature', async () => {
    const a = await create();
    const results = await Promise.allSettled([clientSign(a.token), clientSign(a.token), clientSign(a.token)]);
    expect(results.every((r) => r.status === 'fulfilled')).toBe(true);
    const n = await db.query(`select count(*)::int as n from public.sign_agreement_signatures where agreement_id = $1`, [a.id]);
    expect(n.rows[0]).toEqual({ n: 1 });
  });
});

describe('agreements: pdf', () => {
  it('claims once, stores once, serves the same bytes, and only to a valid link', async () => {
    const a = await create();
    await clientSign(a.token);
    await rpc(OWNER, 'agreement_admin_sign', { p_id: a.id, p_hash: hash, p_signature: PNG, p_ip: 'x', p_ua: 'y' });
    const th = hashToken(a.token);
    const c1 = await rpc<{ state: string; claim: string }>(anon, 'agreement_pdf_claim_token', { p_token_hash: th });
    expect(c1.state).toBe('claimed');
    expect(await rpc(OWNER, 'agreement_admin_pdf_claim', { p_id: a.id })).toEqual({ state: 'busy' });
    // A wrong claim cannot store.
    const body = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(2000, 1)]).toString('base64');
    expect(await code(rpc(anon, 'agreement_pdf_store', { p_id: a.id, p_claim: crypto.randomUUID(), p_pdf: body }))).toMatchObject({ code: 'CF409' });
    expect(await code(rpc(anon, 'agreement_pdf_store', { p_id: a.id, p_claim: c1.claim, p_pdf: Buffer.alloc(2000).toString('base64') }))).toMatchObject({ code: '22023' });
    const stored = await rpc<{ sha256: string }>(anon, 'agreement_pdf_store', { p_id: a.id, p_claim: c1.claim, p_pdf: body });
    expect(await rpc(anon, 'agreement_pdf_claim_token', { p_token_hash: th })).toEqual({ state: 'ready' });
    const t = await rpc<{ ready: boolean; pdf: string; sha256: string }>(anon, 'agreement_pdf_fetch_token', { p_token_hash: th });
    const adm = await rpc<{ ready: boolean; pdf: string; sha256: string }>(OWNER, 'agreement_admin_pdf_fetch', { p_id: a.id });
    expect(t.pdf).toBe(adm.pdf);
    expect(t.sha256).toBe(adm.sha256);
    expect(stored.sha256).toBe(t.sha256);
    expect(Buffer.from(t.pdf, 'base64').equals(Buffer.from(body, 'base64'))).toBe(true);
    expect(await rpc(anon, 'agreement_pdf_fetch_token', { p_token_hash: hashToken('bad') })).toMatchObject({ ready: false });
  });

  it('releases a stale claim after 3 minutes and records a failure', async () => {
    const a = await create();
    await clientSign(a.token);
    await rpc(OWNER, 'agreement_admin_sign', { p_id: a.id, p_hash: hash, p_signature: PNG, p_ip: 'x', p_ua: 'y' });
    const c1 = await rpc<{ claim: string }>(OWNER, 'agreement_admin_pdf_claim', { p_id: a.id });
    await db.query(`update public.sign_agreements set pdf_claim_at = now() - interval '4 minutes' where id = $1`, [a.id]);
    const c2 = await rpc<{ state: string; claim: string }>(OWNER, 'agreement_admin_pdf_claim', { p_id: a.id });
    expect(c2.state).toBe('claimed');
    expect(c2.claim).not.toBe(c1.claim);
    await rpc(anon, 'agreement_pdf_fail', { p_id: a.id, p_claim: c2.claim });
    expect((await rpc<{ agreement: { pdfStatus: string } }>(OWNER, 'agreement_admin_get', { p_id: a.id })).agreement.pdfStatus).toBe('failed');
    expect((await rpc<{ state: string }>(OWNER, 'agreement_admin_pdf_claim', { p_id: a.id })).state).toBe('claimed');
  });
});

describe('agreements: versions', () => {
  it('edits in place before any signature; after a signature creates version 2 and invalidates the old link', async () => {
    const a = await create();
    const edited = { ...DEFAULT_CONTENT, subtitle: 'ניהול אתר | Rentus' };
    const h2 = hashContent(edited);
    const upd = (id: string, content = edited, h = h2, token = newToken()) =>
      rpc<{ id: string; versionCreated: boolean; version: number }>(OWNER, 'agreement_admin_update', {
        p_id: id, p_content: content, p_hash: h, p_invite_email: 'gilad@example.com', p_token_hash: hashToken(token), p_expires_at: future() });
    const inPlace = await upd(a.id);
    expect(inPlace).toMatchObject({ id: a.id, versionCreated: false, version: 1 });
    // The old link still works, and the stored hash changed: a stale hash is rejected.
    expect(await code(clientSign(a.token, { p_hash: hash }))).toEqual({ code: 'CF409', hint: 'content_changed' });
    await clientSign(a.token, { p_hash: h2 });

    const v2 = await upd(a.id, { ...edited, subtitle: 'גרסה חדשה' }, hashContent({ ...edited, subtitle: 'גרסה חדשה' }));
    expect(v2).toMatchObject({ versionCreated: true, version: 2 });
    expect(v2.id).not.toBe(a.id);
    expect(await rpc(anon, 'agreement_public_get', { p_token_hash: hashToken(a.token) })).toEqual({ state: 'superseded' });
    expect(await code(clientSign(a.token, { p_hash: h2 }))).toEqual({ code: 'CF409', hint: 'superseded' });
    const old = await rpc<{ agreement: { status: string }; versions: { version: number; status: string }[] }>(OWNER, 'agreement_admin_get', { p_id: a.id });
    expect(old.agreement.status).toBe('superseded');
    expect(old.versions).toMatchObject([{ version: 1, status: 'superseded' }, { version: 2, status: 'pending' }]);
    const nv = await rpc<{ agreement: { publicId: string; version: number }; signatures: object }>(OWNER, 'agreement_admin_get', { p_id: v2.id });
    expect(nv.agreement).toMatchObject({ publicId: a.publicId, version: 2 });
    expect(nv.signatures).toEqual({});
    // Saving the same content after a signature does not mint a new version.
    expect(await code(upd(a.id))).toMatchObject({ code: 'CF409' }); // old version is read-only
  });
});

describe('agreements: CRM links, saved signature, templates', () => {
  it('links to a project, keeps links across a new version, and saved signature signs once', async () => {
    const c = await db.query<{ id: string }>(`insert into public.crm_clients (name) values ('לקוח בדיקה') returning id`);
    const p = await db.query<{ id: string }>(`insert into public.crm_projects (client_id, kind, title) values ($1, 'other', 'פרויקט') returning id`, [c.rows[0]!.id]);
    const token = newToken();
    const r = await rpc<{ id: string }>(OWNER, 'agreement_admin_create', {
      p_content: DEFAULT_CONTENT, p_hash: hash, p_invite_email: 'g@example.com', p_token_hash: hashToken(token), p_expires_at: future(),
      p_client: null, p_project: p.rows[0]!.id,
    });
    const got = await rpc<{ agreement: { clientId: string; projectId: string; clientName: string } }>(OWNER, 'agreement_admin_get', { p_id: r.id });
    expect(got.agreement).toMatchObject({ clientId: c.rows[0]!.id, projectId: p.rows[0]!.id, clientName: 'לקוח בדיקה' });

    // No saved signature yet → reported, nothing signed.
    expect(await rpc(OWNER, 'agreement_admin_sign_saved', { p_id: r.id, p_hash: hash, p_ip: '', p_ua: '' })).toMatchObject({ ok: false, reason: 'no_saved_signature' });
    expect(await code(rpc(OTHER, 'agreement_admin_set_signature', { p_signature: PNG }))).toMatchObject({ code: '42501' });
    expect(await code(rpc(OWNER, 'agreement_admin_set_signature', { p_signature: 'garbage' }))).not.toBeNull();
    await rpc(OWNER, 'agreement_admin_set_signature', { p_signature: PNG });
    expect(await rpc<{ signature: string }>(OWNER, 'agreement_admin_get_signature')).toMatchObject({ signature: PNG });
    const s1 = await rpc<{ ok: boolean; replay: boolean }>(OWNER, 'agreement_admin_sign_saved', { p_id: r.id, p_hash: hash, p_ip: '', p_ua: '' });
    expect(s1).toMatchObject({ ok: true, replay: false });
    expect(await rpc(OWNER, 'agreement_admin_sign_saved', { p_id: r.id, p_hash: hash, p_ua: '', p_ip: '' })).toMatchObject({ replay: true });

    // Provider-only signature: an edit stays in place and clears that signature (to be re-applied).
    const edited = { ...DEFAULT_CONTENT, subtitle: 'שונה' };
    const inPlace = await rpc<{ id: string; versionCreated: boolean; contentHash: string }>(OWNER, 'agreement_admin_update', {
      p_id: r.id, p_content: edited, p_hash: hashContent(edited), p_invite_email: 'g@example.com', p_token_hash: hashToken(newToken()), p_expires_at: future(),
    });
    expect(inPlace).toMatchObject({ id: r.id, versionCreated: false });
    const after = await rpc<{ signatures: Record<string, unknown> }>(OWNER, 'agreement_admin_get', { p_id: r.id });
    expect(after.signatures.provider).toBeUndefined();
    expect(await rpc(OWNER, 'agreement_admin_sign_saved', { p_id: r.id, p_hash: hashContent(edited), p_ip: '', p_ua: '' })).toMatchObject({ ok: true, replay: false });

    // After the client signs, an edit creates version 2, which inherits the CRM links.
    await clientSign(token, { p_hash: hashContent(edited) });
    const edited2 = { ...DEFAULT_CONTENT, subtitle: 'שונה שוב' };
    const u = await rpc<{ id: string; versionCreated: boolean }>(OWNER, 'agreement_admin_update', {
      p_id: r.id, p_content: edited2, p_hash: hashContent(edited2), p_invite_email: 'g@example.com', p_token_hash: hashToken(newToken()), p_expires_at: future(),
    });
    expect(u.versionCreated).toBe(true);
    const v2 = await rpc<{ agreement: { projectId: string } }>(OWNER, 'agreement_admin_get', { p_id: u.id });
    expect(v2.agreement.projectId).toBe(p.rows[0]!.id);
  });

  it('templates: seeded default, owner-only save and delete', async () => {
    const list = await rpc<{ id: string; name: string }[]>(OWNER, 'agreement_admin_templates');
    expect(list.length).toBeGreaterThanOrEqual(1);
    expect(await code(rpc(OTHER, 'agreement_admin_templates'))).toMatchObject({ code: '42501' });
    const s = await rpc<{ id: string }>(OWNER, 'agreement_admin_template_save', { p_name: 'תבנית חדשה', p_content: DEFAULT_CONTENT });
    expect((await rpc<unknown[]>(OWNER, 'agreement_admin_templates')).length).toBe(list.length + 1);
    await rpc(OWNER, 'agreement_admin_template_delete', { p_id: s.id });
    expect((await rpc<unknown[]>(OWNER, 'agreement_admin_templates')).length).toBe(list.length);
  });
});
