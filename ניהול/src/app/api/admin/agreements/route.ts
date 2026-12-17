import type { NextRequest } from 'next/server';
import { ContentError, parseContent } from '@/lib/agreements/content';
import { hashContent, hashToken, newToken } from '@/lib/agreements/hash';
import { absoluteUrl, adminList, clientMeta, expiryFromDays, signWithSaved } from '@/server/agreements/data';
import { dbFail, EMAIL, fail, jsonResponse, readBody, requireOwnerApi, UUID } from '@/server/agreements/http';
import { rpc } from '@/server/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  try {
    return jsonResponse({ ok: true, agreements: await adminList() });
  } catch (e) {
    return dbFail(e);
  }
}

/** Create an agreement (version 1) and Gilad's personal link. The raw link is returned ONCE; only its hash is stored. */
export async function POST(req: NextRequest) {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  const b = await readBody(req, 120_000);
  if (!b) return fail(400, 'הבקשה לא תקינה', 'bad_request');
  const email = typeof b.inviteEmail === 'string' ? b.inviteEmail.trim().toLowerCase() : '';
  if (!EMAIL.test(email) || email.length > 200) return fail(422, 'כתובת המייל של הלקוח לא תקינה', 'email');
  let content;
  try {
    content = parseContent(b.content);
  } catch (e) {
    if (e instanceof ContentError) return fail(422, `שדה לא תקין בנוסח: ${e.field}`, 'content');
    throw e;
  }
  const clientId = typeof b.clientId === 'string' && UUID.test(b.clientId) ? b.clientId : null;
  const projectId = typeof b.projectId === 'string' && UUID.test(b.projectId) ? b.projectId : null;
  const token = newToken();
  try {
    const hash = hashContent(content);
    const r = await rpc<{ id: string; publicId: string; version: number }>('agreement_admin_create', {
      p_content: content, p_hash: hash, p_invite_email: email, p_token_hash: hashToken(token),
      p_expires_at: expiryFromDays(Number(b.expiresInDays)), p_client: clientId, p_project: projectId,
    });
    // The provider signs at creation with the saved signature (if one is saved).
    const providerSigned = await signWithSaved(r.id, hash, clientMeta(req)).catch(() => false);
    return jsonResponse({ ok: true, ...r, providerSigned, link: absoluteUrl(req, `/agreement/sign/${token}`) }, 201);
  } catch (e) {
    return dbFail(e);
  }
}
