import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { NextResponse, type NextRequest } from 'next/server';
import { backendMode } from '@/server/env';
import { isOwnPath, isOwnStoryPath, localFilePath, MEDIA_TYPES } from '@/server/media';
import { getUser } from '@/server/session';

export const dynamic = 'force-dynamic';

const TYPE_BY_EXT = Object.fromEntries(Object.entries(MEDIA_TYPES).map(([t, e]) => [e, t]));

/** Local development only: serves the owner's file with Range support (needed by iOS Safari video). */
export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  if (backendMode() !== 'local') return new NextResponse(null, { status: 404 });
  const user = await getUser();
  if (!user) return new NextResponse(null, { status: 401 });
  const p = (await ctx.params).path.join('/');
  if (!isOwnPath(user.id, p) && !isOwnStoryPath(user.id, p)) return new NextResponse(null, { status: 404 });

  const file = localFilePath(p);
  let size: number;
  try {
    size = (await stat(file)).size;
  } catch {
    return new NextResponse(null, { status: 404 });
  }
  const type = TYPE_BY_EXT[p.split('.').pop() ?? ''] ?? 'application/octet-stream';
  const headers: Record<string, string> = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=3600' };

  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '');
  if (range) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) return new NextResponse(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new NextResponse(body, { status: 206, headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) } });
  }
  return new NextResponse(Readable.toWeb(createReadStream(file)) as ReadableStream, { headers: { ...headers, 'Content-Length': String(size) } });
}
