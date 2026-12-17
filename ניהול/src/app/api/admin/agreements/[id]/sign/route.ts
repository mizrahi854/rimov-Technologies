import { after, type NextRequest } from 'next/server';
import { clientMeta, MAX_SIGNATURE_B64, parseSignature } from '@/server/agreements/data';
import { dbFail, fail, HASH, jsonResponse, readBody, requireOwnerApi, UUID } from '@/server/agreements/http';
import { ensurePdf } from '@/server/agreements/pdf';
import { rpc } from '@/server/session';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Yanai's signature, authorised by the admin session (not a token). Name and role come from the stored content. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail(404, 'ההסכם לא נמצא', 'not_found');
  const b = await readBody(req, MAX_SIGNATURE_B64 + 2_000);
  if (!b) return fail(400, 'הבקשה לא תקינה', 'bad_request');
  const contentHash = typeof b.contentHash === 'string' ? b.contentHash : '';
  if (b.useSaved === true) {
    if (!HASH.test(contentHash)) return fail(422, 'הבקשה לא תקינה', 'bad_request');
    try {
      const meta = clientMeta(req);
      const r = await rpc<{ ok: boolean; replay?: boolean; completed?: boolean }>('agreement_admin_sign_saved', { p_id: id, p_hash: contentHash, p_ip: meta.ip, p_ua: meta.ua });
      if (!r.ok) return fail(422, 'אין חתימה שמורה. שמור חתימה בהגדרות ההסכמים', 'no_saved_signature');
      if (r.completed) after(() => ensurePdf({ kind: 'admin', id }).then(() => undefined, () => undefined));
      return jsonResponse({ ok: true, replay: !!r.replay, completed: !!r.completed });
    } catch (e) {
      return dbFail(e);
    }
  }
  const signature = parseSignature(b.signature);
  if (!signature) return fail(422, 'החתימה לא תקינה — נסה לחתום שוב', 'signature');
  if (!HASH.test(contentHash)) return fail(422, 'הבקשה לא תקינה', 'bad_request');
  const meta = clientMeta(req);
  try {
    const r = await rpc<{ ok: boolean; replay: boolean; completed: boolean }>('agreement_admin_sign', {
      p_id: id, p_hash: contentHash, p_signature: signature, p_ip: meta.ip, p_ua: meta.ua,
    });
    if (r.completed) after(() => ensurePdf({ kind: 'admin', id }).then(() => undefined, () => undefined));
    return jsonResponse({ ok: true, replay: r.replay, completed: r.completed });
  } catch (e) {
    return dbFail(e);
  }
}
