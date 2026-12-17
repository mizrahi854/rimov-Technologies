import type { NextRequest } from 'next/server';
import { pdfFileName } from '@/lib/agreements/types';
import { loadPublic } from '@/server/agreements/data';
import { fail, privateHeaders } from '@/server/agreements/http';
import { ensurePdf, fetchPdf } from '@/server/agreements/pdf';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** The final, fully signed copy for the holder of the personal link (until the link expires). */
export async function GET(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const p = await loadPublic(token);
  if (p.state === 'invalid') return fail(404, 'הקישור לא תקין', 'invalid');
  if (p.state !== 'ok') return fail(410, p.state === 'superseded' ? 'ההסכם עודכן — בקש קישור חדש' : 'הקישור לא בתוקף', p.state);
  if (p.agreement.status !== 'completed') return fail(403, 'ההעתק הסופי זמין רק אחרי שני הצדדים חתמו', 'not_completed');

  const state = await ensurePdf({ kind: 'token', token });
  if (state === 'timeout') return fail(503, 'הקובץ עדיין בהכנה. נסה שוב בעוד רגע', 'busy');
  if (state !== 'ready') return fail(503, 'הפקת הקובץ נכשלה. נסה שוב או פנה לינאי', 'pdf_failed');

  const file = await fetchPdf({ kind: 'token', token }, req.nextUrl.searchParams.get('dl') === '1');
  if (!file) return fail(503, 'הקובץ לא זמין כרגע', 'pdf_unavailable');
  const name = pdfFileName(file.publicId, file.version);
  const attach = req.nextUrl.searchParams.get('dl') === '1';
  return new Response(new Uint8Array(file.bytes), {
    headers: privateHeaders({
      'Content-Type': 'application/pdf',
      'Content-Length': String(file.bytes.length),
      'Content-Disposition': `${attach ? 'attachment' : 'inline'}; filename="${name}"`,
      ETag: `"${file.sha256}"`,
      'X-Content-Type-Options': 'nosniff',
    }),
  });
}
