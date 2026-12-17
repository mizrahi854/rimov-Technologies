import type { NextRequest } from 'next/server';
import { MAX_SIGNATURE_B64, parseSignature, savedSignature } from '@/server/agreements/data';
import { dbFail, fail, jsonResponse, readBody, requireOwnerApi } from '@/server/agreements/http';
import { rpc } from '@/server/session';

export const dynamic = 'force-dynamic';

/** The owner's saved signature (applied to every new agreement). Only ever returned to the owner. */
export async function GET() {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  try {
    const s = await savedSignature();
    return jsonResponse({ ok: true, image: s.signature ? `data:image/png;base64,${s.signature}` : null, updatedAt: s.updatedAt });
  } catch (e) {
    return dbFail(e);
  }
}

export async function PUT(req: NextRequest) {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  const b = await readBody(req, MAX_SIGNATURE_B64 + 2_000);
  const sig = b ? parseSignature(b.signature) : null;
  if (!sig) return fail(422, 'החתימה לא תקינה — נסה לחתום שוב', 'signature');
  try {
    await rpc('agreement_admin_set_signature', { p_signature: sig });
    return jsonResponse({ ok: true });
  } catch (e) {
    return dbFail(e);
  }
}

export async function DELETE() {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  try {
    await rpc('agreement_admin_set_signature', { p_signature: null });
    return jsonResponse({ ok: true });
  } catch (e) {
    return dbFail(e);
  }
}
