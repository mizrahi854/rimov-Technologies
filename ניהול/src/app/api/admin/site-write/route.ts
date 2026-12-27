import { NextResponse, type NextRequest } from 'next/server';
import { discardSiteUpload, getItem, publishItem, registerMedia, requestSiteUpload, saveItem } from '@/app/site/actions';
import type { SiteWrites } from '@/lib/site/writes';
import { bad, studioUser, unauthorized } from '@/studio/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// the same checks and permissions as the server actions: these are those functions
const WRITES: SiteWrites = { getItem, saveItem, publishItem, requestSiteUpload, registerMedia, discardSiteUpload };

/** Site writes at a fixed address, for work that takes several steps (see lib/site/writes.ts). */
export async function POST(req: NextRequest) {
  // a page of another site can only send plain text without asking first
  if (!req.headers.get('content-type')?.startsWith('application/json')) return bad('invalid_body', 415);
  if (!(await studioUser())) return unauthorized();
  let body: { op?: unknown; args?: unknown };
  try {
    body = await req.json();
  } catch {
    return bad('invalid_body');
  }
  const op = String(body?.op);
  if (!Object.hasOwn(WRITES, op) || !Array.isArray(body.args)) return bad('invalid_op');
  const fn = WRITES[op as keyof SiteWrites] as (...a: unknown[]) => Promise<unknown>;
  return NextResponse.json(await fn(...body.args), { headers: { 'Cache-Control': 'no-store' } });
}
