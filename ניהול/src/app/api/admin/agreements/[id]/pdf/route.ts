import type { NextRequest } from 'next/server';
import { pdfFileName } from '@/lib/agreements/types';
import { adminGet } from '@/server/agreements/data';
import { dbFail, fail, jsonResponse, privateHeaders, requireOwnerApi, UUID } from '@/server/agreements/http';
import { ensurePdf, fetchPdf } from '@/server/agreements/pdf';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** The stored final copy: the exact same bytes the client link returns. */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail(404, 'ההסכם לא נמצא', 'not_found');
  try {
    const a = await adminGet(id);
    if (a.agreement.status === 'pending') return fail(403, 'ההעתק הסופי זמין רק אחרי ששני הצדדים חתמו', 'not_completed');
    const state = await ensurePdf({ kind: 'admin', id });
    if (state === 'timeout') return fail(503, 'הקובץ עדיין בהכנה. נסה שוב בעוד רגע', 'busy');
    if (state !== 'ready') return fail(503, 'הפקת הקובץ נכשלה. אפשר ללחוץ ״הפקה מחדש״', 'pdf_failed');
    const attach = req.nextUrl.searchParams.get('dl') === '1';
    const file = await fetchPdf({ kind: 'admin', id }, attach);
    if (!file) return fail(503, 'הקובץ לא זמין כרגע', 'pdf_unavailable');
    return new Response(new Uint8Array(file.bytes), {
      headers: privateHeaders({
        'Content-Type': 'application/pdf', 'Content-Length': String(file.bytes.length), ETag: `"${file.sha256}"`,
        'Content-Disposition': `${attach ? 'attachment' : 'inline'}; filename="${pdfFileName(file.publicId, file.version)}"`,
        'X-Content-Type-Options': 'nosniff',
      }),
    });
  } catch (e) {
    return dbFail(e);
  }
}

/** "הפקה מחדש": retries generation after a failure. A ready PDF is never regenerated (it stays byte-identical). */
export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireOwnerApi();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return fail(404, 'ההסכם לא נמצא', 'not_found');
  const state = await ensurePdf({ kind: 'admin', id });
  if (state === 'ready') return jsonResponse({ ok: true });
  if (state === 'not_completed') return fail(403, 'ההעתק הסופי זמין רק אחרי ששני הצדדים חתמו', 'not_completed');
  return fail(503, 'הפקת הקובץ נכשלה', 'pdf_failed');
}
