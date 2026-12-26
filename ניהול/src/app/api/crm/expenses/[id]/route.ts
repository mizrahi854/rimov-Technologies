import { NextResponse } from 'next/server';
import { contentDisposition } from '@/server/crm-files';
import { getUser, rpc } from '@/server/session';

export const dynamic = 'force-dynamic';

/** The attachment of an expense, for the owner only (checked in SQL). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse(null, { status: 404 });
  if (!(await getUser())) return new NextResponse(null, { status: 401 });
  try {
    const f = await rpc<{ name: string; mime: string; base64: string }>('crm_expense_file', { p_id: id });
    return new NextResponse(new Uint8Array(Buffer.from(f.base64, 'base64')), {
      headers: {
        'Content-Type': f.mime,
        'Content-Disposition': contentDisposition(f.name, true),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
