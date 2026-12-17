import { createWriteStream } from 'node:fs';
import { rm } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { NextResponse, type NextRequest } from 'next/server';
import { CRM_MAX_BYTES, CRM_TYPES, localCrmFile } from '@/server/crm-files';
import { backendMode } from '@/server/env';
import { rpc } from '@/server/session';

export const dynamic = 'force-dynamic';

/** Local development only: receives the file for a key the database reserved (state "pending"). */
export async function PUT(req: NextRequest) {
  if (backendMode() !== 'local') return NextResponse.json({ error: 'not found' }, { status: 404 });
  const key = req.nextUrl.searchParams.get('key') ?? '';
  const type = req.headers.get('content-type') ?? '';
  if (!CRM_TYPES[type]) return NextResponse.json({ error: 'type' }, { status: 415 });
  let target: string;
  try {
    target = localCrmFile(key);
    const can = await rpc<boolean>('crm_storage_can_write', { p_name: key });
    if (!can) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  } catch {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  if (!req.body) return NextResponse.json({ error: 'empty' }, { status: 400 });
  let written = 0;
  const limiter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, ctrl) {
      written += chunk.byteLength;
      if (written > CRM_MAX_BYTES) ctrl.error(new Error('too large'));
      else ctrl.enqueue(chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(req.body.pipeThrough(limiter) as never), createWriteStream(target, { flags: 'w' }));
  } catch {
    await rm(target, { force: true });
    return NextResponse.json({ error: 'upload failed' }, { status: 400 });
  }
  return NextResponse.json({ ok: true, size: written });
}
