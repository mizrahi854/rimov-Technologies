import { type NextRequest } from 'next/server';
import { backendMode } from '@/server/env';
import { bad, studioUser, unauthorized } from '@/studio/server/auth';
import { getFile, isStudioPath, mimeOf } from '@/studio/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Local development only: serves stored files (on Supabase the browser uses signed URLs). */
export async function GET(req: NextRequest) {
  if (backendMode() !== 'local') return bad('not_found', 404);
  if (!(await studioUser())) return unauthorized();
  const p = req.nextUrl.searchParams.get('p') ?? '';
  if (!isStudioPath(p)) return bad('bad_path');
  try {
    return new Response(new Uint8Array(await getFile(p)), { headers: { 'Content-Type': mimeOf(p), 'Cache-Control': 'private, max-age=3600' } });
  } catch {
    return bad('not_found', 404);
  }
}
