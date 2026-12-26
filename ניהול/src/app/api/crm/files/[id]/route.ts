import { NextResponse, type NextRequest } from 'next/server';
import { contentDisposition, openObject } from '@/server/crm-files';
import { getPortalUser, portalRpc } from '@/server/portal-auth';
import { DbError, getUser, rpc } from '@/server/session';

export const dynamic = 'force-dynamic';

const INLINE = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

/**
 * Download of a private CRM file, for the owner or a linked portal account. Access is checked in SQL
 * on every request (crm_file_access); a file outside the caller's access is a 404.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse(null, { status: 404 });
  type Access = { objectKey: string; name: string; mime: string; bytes: number };
  let access: Access | null = null;
  try {
    if (await getUser()) access = await rpc<Access>('crm_file_access', { p_id: id });
    else if (await getPortalUser()) access = await portalRpc<Access>('crm_file_access', { p_id: id });
    else return new NextResponse(null, { status: 401 });
  } catch (e) {
    const status = e instanceof DbError && e.code === 'unauthorized' ? 401 : 404;
    return new NextResponse(null, { status });
  }
  const body = await openObject(access.objectKey);
  if (!body) return new NextResponse(null, { status: 404 });
  const inline = req.nextUrl.searchParams.get('view') === '1' && INLINE.has(access.mime);
  return new NextResponse(body, {
    headers: {
      'Content-Type': access.mime,
      'Content-Disposition': contentDisposition(access.name, inline),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      // Chrome refuses to open a PDF inside a CSP sandbox; the type is fixed and nosniff stays on.
      ...(access.mime === 'application/pdf' ? {} : { 'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" }),
    },
  });
}
