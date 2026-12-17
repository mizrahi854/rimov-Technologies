import { after, type NextRequest } from 'next/server';
import { hashToken, TOKEN_SHAPE } from '@/lib/agreements/hash';
import { clientMeta, parseSignature, MAX_SIGNATURE_B64 } from '@/server/agreements/data';
import { dbFail, EMAIL, fail, HASH, jsonResponse, readBody } from '@/server/agreements/http';
import { ensurePdf } from '@/server/agreements/pdf';
import { anonRpc } from '@/server/session';
import { allow } from '@/server/site-public';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * The client's signature. Identity = the personal token (hashed). Name, role, time and content come from
 * the server; the body carries only the form fields, the signature PNG and the content hash the client saw.
 * Safe to repeat: a second submission returns the first result.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!TOKEN_SHAPE.test(token)) return fail(404, 'הקישור לא תקין', 'invalid');
  if (!(await allow(req, 'agreement-sign', 12))) return fail(429, 'יותר מדי ניסיונות. נסה שוב בעוד רגע', 'rate_limited');

  const b = await readBody(req, MAX_SIGNATURE_B64 + 4_000);
  if (!b) return fail(400, 'הבקשה לא תקינה', 'bad_request');
  const fullName = typeof b.fullName === 'string' ? b.fullName.trim() : '';
  const company = typeof b.company === 'string' ? b.company.trim() : '';
  const email = typeof b.contactEmail === 'string' ? b.contactEmail.trim().toLowerCase() : '';
  const signature = parseSignature(b.signature);
  const contentHash = typeof b.contentHash === 'string' ? b.contentHash : '';
  if (fullName.length < 2 || fullName.length > 120) return fail(422, 'צריך למלא שם מלא', 'name');
  if (company.length < 1 || company.length > 120) return fail(422, 'צריך למלא שם עסק או חברה', 'company');
  if (!EMAIL.test(email) || email.length > 200) return fail(422, 'כתובת המייל לא תקינה', 'email');
  if (!signature) return fail(422, 'החתימה לא תקינה — נסה לחתום שוב', 'signature');
  if (!HASH.test(contentHash)) return fail(422, 'הבקשה לא תקינה', 'bad_request');

  const meta = clientMeta(req);
  try {
    const r = await anonRpc<{ ok: boolean; replay: boolean; completed: boolean; signedAt: string }>('agreement_public_sign', {
      p_token_hash: hashToken(token), p_full_name: fullName, p_company: company, p_email: email,
      p_signature: signature, p_hash: contentHash, p_ip: meta.ip, p_ua: meta.ua,
    });
    // Both parties have signed: build the final PDF right away, after the response is sent.
    if (r.completed) after(() => ensurePdf({ kind: 'token', token }).then(() => undefined, () => undefined));
    return jsonResponse({ ok: true, replay: r.replay, completed: r.completed });
  } catch (e) {
    return dbFail(e);
  }
}
