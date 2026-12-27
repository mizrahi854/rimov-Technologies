import { createWriteStream } from 'node:fs';
import { rm } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { NextResponse, type NextRequest } from 'next/server';
import { backendMode } from '@/server/env';
import { isOwnPath, isOwnStoryPath, localFilePath, MAX_MEDIA_BYTES, MEDIA_TYPES } from '@/server/media';
import { getUser } from '@/server/session';

export const dynamic = 'force-dynamic';

/** Local development only: receives a file at the path the server issued. */
export async function PUT(req: NextRequest) {
  if (backendMode() !== 'local') return NextResponse.json({ error: 'not found' }, { status: 404 });
  const user = await getUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const p = req.nextUrl.searchParams.get('path') ?? '';
  if (!isOwnPath(user.id, p) && !isOwnStoryPath(user.id, p)) return NextResponse.json({ error: 'bad path' }, { status: 400 });
  const type = req.headers.get('content-type') ?? '';
  if (!MEDIA_TYPES[type]) return NextResponse.json({ error: 'type' }, { status: 415 });
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > MAX_MEDIA_BYTES) return NextResponse.json({ error: 'too large' }, { status: 413 });
  if (!req.body) return NextResponse.json({ error: 'empty' }, { status: 400 });

  const target = localFilePath(p);
  let written = 0;
  const limiter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, ctrl) {
      written += chunk.byteLength;
      if (written > MAX_MEDIA_BYTES) ctrl.error(new Error('too large'));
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
