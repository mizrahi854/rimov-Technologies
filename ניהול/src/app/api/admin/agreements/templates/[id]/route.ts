import type { NextRequest } from 'next/server';
import { dbFail, fail, jsonResponse, requireOwnerApi, UUID } from '@/server/agreements/http';
import { rpc } from '@/server/session';

export const dynamic = 'force-dynamic';

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail(404, 'התבנית לא נמצאה', 'not_found');
  try {
    await rpc('agreement_admin_template_delete', { p_id: id });
    return jsonResponse({ ok: true });
  } catch (e) {
    return dbFail(e);
  }
}
