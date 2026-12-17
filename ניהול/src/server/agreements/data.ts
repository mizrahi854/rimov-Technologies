import 'server-only';
import type { NextRequest } from 'next/server';
import { BASE_PATH } from '@/config/base-path';
import { hashContent, hashToken, TOKEN_SHAPE } from '@/lib/agreements/hash';
import type { AdminAgreement, AdminListItem, AgreementRecord, PublicAgreement } from '@/lib/agreements/types';
import { anonRpc, rpc } from '@/server/session';

/** Public (token) read. A token of the wrong shape never reaches the database. */
export async function loadPublic(token: string): Promise<PublicAgreement> {
  if (!TOKEN_SHAPE.test(token)) return { state: 'invalid' };
  try {
    return await anonRpc<PublicAgreement>('agreement_public_get', { p_token_hash: hashToken(token) });
  } catch {
    return { state: 'invalid' };
  }
}

export const adminList = () => rpc<AdminListItem[]>('agreement_admin_list');
export interface AgreementTemplate { id: string; name: string; content: unknown; updatedAt: string }
export const adminTemplates = () => rpc<AgreementTemplate[]>('agreement_admin_templates');
export const savedSignature = () => rpc<{ signature: string | null; updatedAt: string }>('agreement_admin_get_signature');

/** Signs as the provider with the saved signature. Returns false when none is saved (nothing is signed then). */
export async function signWithSaved(id: string, contentHash: string, meta: { ip: string; ua: string }): Promise<boolean> {
  const r = await rpc<{ ok: boolean }>('agreement_admin_sign_saved', { p_id: id, p_hash: contentHash, p_ip: meta.ip, p_ua: meta.ua });
  return r.ok === true;
}

/** CRM clients with their projects, for the "link to" pickers. */
export interface CrmPick { id: string; name: string; projects: { id: string; title: string }[] }
export async function crmPicks(): Promise<CrmPick[]> {
  try {
    const [clients, projects] = await Promise.all([
      rpc<{ id: string; name: string }[]>('crm_clients_list', {}),
      rpc<{ id: string; clientId: string; title: string }[]>('crm_projects_list', { p_status: 'all' }),
    ]);
    return clients.map((c) => ({ id: c.id, name: c.name, projects: projects.filter((p) => p.clientId === c.id).map((p) => ({ id: p.id, title: p.title })) }));
  } catch {
    return [];
  }
}

export const adminGet = (id: string) => rpc<AdminAgreement>('agreement_admin_get', { p_id: id });

/** The stored copy must still hash to the stored hash; otherwise something altered it outside the app. */
export function contentIsIntact(a: Pick<AgreementRecord, 'content' | 'contentHash'>): boolean {
  return hashContent(a.content) === a.contentHash;
}

/** Client address and browser, recorded with the signature. */
export function clientMeta(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || '';
  return { ip: ip.slice(0, 64), ua: (req.headers.get('user-agent') ?? '').slice(0, 300) };
}

/** Absolute URL under the public domain (the /app rewrite sets x-forwarded-host). */
export function absoluteUrl(req: NextRequest, pathname: string) {
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || new URL(req.url).host;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0] || (local ? 'http' : 'https');
  return `${proto}://${host}${BASE_PATH}${pathname}`;
}

export const DEFAULT_LINK_DAYS = 14;
export const MAX_LINK_DAYS = 90;
export function expiryFromDays(days: number) {
  const d = Number.isFinite(days) ? Math.min(Math.max(Math.round(days), 1), MAX_LINK_DAYS) : DEFAULT_LINK_DAYS;
  return new Date(Date.now() + d * 864e5).toISOString();
}

/** Validates a data URL from the signature pad and returns bare base64 (PNG only, size-capped, magic-byte checked). */
export const MAX_SIGNATURE_B64 = 300_000;
export function parseSignature(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const m = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(v);
  if (!m || m[1]!.length > MAX_SIGNATURE_B64 || m[1]!.length < 200) return null;
  const head = Buffer.from(m[1]!.slice(0, 16), 'base64');
  if (!head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return null;
  return m[1]!;
}
