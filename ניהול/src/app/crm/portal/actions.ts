'use server';

import { createHash, randomBytes } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { renderDocumentBody } from '@/lib/crm/doc-render';
import type { DocBlock, DocData, DocKind } from '@/lib/crm/types';
import {
  portalReauth, portalRpc, portalSendReset, portalSetPassword, portalSignIn, portalSignOut, portalSignUp,
} from '@/server/portal-auth';
import { DbError } from '@/server/session';
import { CONSENT_VERSION } from '@/lib/crm/consent';
import { run, uuid } from '../_lib/run';

export interface AuthState { error: string | null; notice: string | null; email: string }
const str = (f: FormData, k: string) => String(f.get(k) ?? '');

// Very small per-process limiter on auth forms (on top of Supabase Auth's own limits).
const hits = new Map<string, number[]>();
async function limited(kind: string) {
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0]!.trim() || 'local';
  const key = `${kind}:${createHash('sha256').update(ip).digest('hex').slice(0, 16)}`;
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < 10 * 60_000);
  list.push(now);
  hits.set(key, list);
  return list.length > 10;
}

export async function signInAction(_p: AuthState, f: FormData): Promise<AuthState> {
  const email = str(f, 'email');
  if (await limited('login')) return { error: 'יותר מדי ניסיונות. נסה שוב בעוד כמה דקות', notice: null, email };
  const r = await portalSignIn(email, str(f, 'password'));
  if (!r.ok) return { error: r.error, notice: null, email };
  redirect(r.next ?? '/crm/portal');
}

export async function signUpAction(_p: AuthState, f: FormData): Promise<AuthState> {
  const email = str(f, 'email');
  if (await limited('signup')) return { error: 'יותר מדי ניסיונות. נסה שוב בעוד כמה דקות', notice: null, email };
  if (str(f, 'password') !== str(f, 'confirm')) return { error: 'הסיסמאות לא תואמות', notice: null, email };
  const r = await portalSignUp(str(f, 'name'), email, str(f, 'password'));
  if (!r.ok) return { error: r.error, notice: null, email };
  if (r.next) redirect(r.next);
  return { error: null, notice: r.notice ?? null, email };
}

export async function resetAction(_p: AuthState, f: FormData): Promise<AuthState> {
  const email = str(f, 'email');
  if (await limited('reset')) return { error: 'יותר מדי בקשות. נסה שוב בעוד כמה דקות', notice: null, email };
  const r = await portalSendReset(email);
  return r.ok ? { error: null, notice: r.notice ?? null, email } : { error: r.error, notice: null, email };
}

export async function newPasswordAction(_p: AuthState, f: FormData): Promise<AuthState> {
  if (str(f, 'password') !== str(f, 'confirm')) return { error: 'הסיסמאות לא תואמות', notice: null, email: '' };
  const token = str(f, 'token') || null;
  const r = await portalSetPassword(str(f, 'password'), token);
  if (!r.ok) return { error: r.error, notice: null, email: '' };
  redirect(r.next ?? '/crm/portal');
}

export async function signOutAction() {
  await portalSignOut();
  redirect('/crm/portal/login');
}

export async function chooseClient(clientId: string) {
  (await cookies()).set('rimov_portal_client', uuid(clientId), { httpOnly: true, sameSite: 'lax', path: '/', secure: process.env.NODE_ENV === 'production', maxAge: 60 * 60 * 24 * 180 });
  redirect('/crm/portal');
}

const mutate = async <T,>(fn: () => Promise<T>) => {
  const r = await run(fn);
  if (r.ok) revalidatePath('/crm/portal', 'layout');
  return r;
};

export async function portalCheck(clientId: string, taskId: string, itemId: string, checked: boolean) {
  return mutate(() => portalRpc('crm_portal_task_check', { p_client: uuid(clientId), p_task: uuid(taskId), p_item: uuid(itemId), p_checked: !!checked }));
}
export async function portalComplete(clientId: string, taskId: string) {
  return mutate(() => portalRpc('crm_portal_task_complete', { p_client: uuid(clientId), p_task: uuid(taskId) }));
}
export async function portalDecide(clientId: string, requestId: string, version: number, outcome: 'approved' | 'changes', reason: string | null) {
  return mutate(() => portalRpc('crm_portal_approval_decide', { p_client: uuid(clientId), p_request: uuid(requestId), p_version: version,
    p_outcome: outcome === 'changes' ? 'changes' : 'approved', p_reason: reason ? reason.slice(0, 2000) : null }));
}
export async function portalRequest(clientId: string, projectId: string, body: string) {
  return mutate(() => portalRpc('crm_portal_request_add', { p_client: uuid(clientId), p_project: uuid(projectId), p_body: String(body).slice(0, 2000) }));
}
export async function portalSetName(name: string) {
  return mutate(() => portalRpc('crm_portal_set_name', { p_name: name.slice(0, 80) }));
}


/**
 * Signature in two server steps: password re-check → single-use challenge (5 min) → sign.
 * The document is re-rendered here from the frozen data and must hash to the frozen sha256.
 */
export async function portalSign(clientId: string, docId: string, password: string, consent: boolean) {
  return mutate(async () => {
    if (!consent) throw new DbError('invalid', 'consent');
    if (!(await portalReauth(password))) throw new DbError('invalid', 'reauth');
    const doc = await portalRpc<{ versionId: string; kind: DocKind; title: string; blocks: DocBlock[]; data: DocData; htmlSha256: string; canSign: boolean }>(
      'crm_portal_document_open', { p_client: uuid(clientId), p_doc: uuid(docId) });
    if (!doc.canSign) throw new DbError('not_found');
    const html = renderDocumentBody(doc.kind, doc.title, doc.blocks, doc.data);
    const sha = createHash('sha256').update(html, 'utf8').digest('hex');
    if (sha !== doc.htmlSha256) throw new DbError('conflict');
    const token = randomBytes(24).toString('base64url');
    await portalRpc('crm_portal_sign_challenge', { p_client: clientId, p_doc: docId, p_token_sha256: createHash('sha256').update(token).digest('hex') });
    const h = await headers();
    const ua = (h.get('user-agent') ?? '').slice(0, 300);
    const device = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : 'אחר';
    const browser = /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : /Firefox/.test(ua) ? 'Firefox' : 'דפדפן';
    // IP is not stored in clear: an encrypted copy needs a configured key (retention policy pending professional review).
    return portalRpc<{ signedAt: string; evidenceSha256: string; already: boolean }>('crm_portal_sign', {
      p_client: clientId, p_doc: docId, p_version: doc.versionId, p_token: token, p_pre_sign_sha256: sha,
      p_consent_version: CONSENT_VERSION, p_ip_cipher: null, p_device: `${device} · ${browser}`,
    });
  });
}
