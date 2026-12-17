import { createWriteStream } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { NextResponse, type NextRequest } from 'next/server';
import { backendMode } from '@/server/env';
import { getUser } from '@/server/session';
import { isSitePath, LOCAL_SITE_DIR, localSiteFile, SITE_MAX_BYTES, SITE_TYPES } from '@/server/site-media';

export const dynamic = 'force-dynamic';

/** Local development only: receives a site file at the path the server issued. */
export async function PUT(req: NextRequest) {
  if (backendMode() !== 'local') return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (!(await getUser())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const p = req.nextUrl.searchParams.get('path') ?? '';
  if (!isSitePath(p)) return NextResponse.json({ error: 'bad path' }, { status: 400 });
  if (!SITE_TYPES[req.headers.get('content-type') ?? '']) return NextResponse.json({ error: 'type' }, { status: 415 });
  if (!req.body) return NextResponse.json({ error: 'empty' }, { status: 400 });
  await mkdir(LOCAL_SITE_DIR, { recursive: true });
  const target = localSiteFile(p);
  let written = 0;
  const limiter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, ctrl) {
      written += chunk.byteLength;
      if (written > SITE_MAX_BYTES) ctrl.error(new Error('too large'));
      else ctrl.enqueue(chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(req.body.pipeThrough(limiter) as never), createWriteStream(target, { flags: 'wx' }));
  } catch {
    await rm(target, { force: true });
    return NextResponse.json({ error: 'upload failed' }, { status: 400 });
  }
  return NextResponse.json({ ok: true, size: written });
}
