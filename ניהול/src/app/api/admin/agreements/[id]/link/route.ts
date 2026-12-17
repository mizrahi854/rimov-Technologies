import type { NextRequest } from 'next/server';
import { hashToken, newToken } from '@/lib/agreements/hash';
import { absoluteUrl, expiryFromDays } from '@/server/agreements/data';
import { dbFail, fail, jsonResponse, readBody, requireOwnerApi, UUID } from '@/server/agreements/http';
import { rpc } from '@/server/session';

export const dynamic = 'force-dynamic';

/** "צור קישור חדש": revokes the previous link and returns the new one once. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail(404, 'ההסכם לא נמצא', 'not_found');
  const b = (await readBody(req, 2_000)) ?? {};
  const token = newToken();
  try {
    await rpc('agreement_admin_new_link', { p_id: id, p_token_hash: hashToken(token), p_expires_at: expiryFromDays(Number(b.expiresInDays)) });
    return jsonResponse({ ok: true, link: absoluteUrl(req, `/agreement/sign/${token}`) });
  } catch (e) {
    return dbFail(e);
  }
}
