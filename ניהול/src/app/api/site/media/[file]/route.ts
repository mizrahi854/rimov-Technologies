import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { backendMode } from '@/server/env';
import { isSitePath, localSiteFile, SITE_TYPES } from '@/server/site-media';

export const dynamic = 'force-dynamic';
const TYPE_BY_EXT = Object.fromEntries(Object.entries(SITE_TYPES).map(([t, e]) => [e, t]));

/** Local development only: public site files (production serves them from the public bucket). */
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  if (backendMode() !== 'local') return new NextResponse(null, { status: 404 });
  const p = (await ctx.params).file;
  if (!isSitePath(p)) return new NextResponse(null, { status: 404 });
  try {
    const buf = await readFile(localSiteFile(p));
    return new NextResponse(new Uint8Array(buf), { headers: { 'Content-Type': TYPE_BY_EXT[p.split('.').pop() ?? ''] ?? 'application/octet-stream', 'Cache-Control': 'public, max-age=3600' } });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
