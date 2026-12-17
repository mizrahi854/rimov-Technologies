import type { NextRequest } from 'next/server';
import { ContentError, parseContent } from '@/lib/agreements/content';
import { hashContent, hashToken, newToken } from '@/lib/agreements/hash';
import { absoluteUrl, adminGet, clientMeta, expiryFromDays, signWithSaved } from '@/server/agreements/data';
import { dbFail, EMAIL, fail, jsonResponse, readBody, requireOwnerApi, UUID } from '@/server/agreements/http';
import { rpc } from '@/server/session';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail(404, 'ההסכם לא נמצא', 'not_found');
  try {
    return jsonResponse({ ok: true, ...(await adminGet(id)) });
  } catch (e) {
    return dbFail(e);
  }
}

/**
 * Edit. Before any signature: updated in place. After a signature: a NEW version (N+1) with a new link;
 * the old version becomes read-only history and everyone signs again. Returns the new link once.
 */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail(404, 'ההסכם לא נמצא', 'not_found');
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
  const token = newToken();
  try {
    const r = await rpc<{ id: string; versionCreated: boolean; version: number; publicId: string; contentHash: string }>('agreement_admin_update', {
      p_id: id, p_content: content, p_hash: hashContent(content), p_invite_email: email,
      p_token_hash: hashToken(token), p_expires_at: expiryFromDays(Number(b.expiresInDays)),
    });
    // Re-apply the saved signature to the (new or edited) text.
    const providerSigned = await signWithSaved(r.id, r.contentHash, clientMeta(req)).catch(() => false);
    return jsonResponse({ ok: true, ...r, providerSigned, ...(r.versionCreated ? { link: absoluteUrl(req, `/agreement/sign/${token}`) } : {}) });
  } catch (e) {
    return dbFail(e);
  }
}
