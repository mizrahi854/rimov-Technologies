import { NextResponse, type NextRequest } from 'next/server';
import { BASE_PATH } from '@/config/base-path';
import { localVerifyEmail } from '@/server/portal-auth';

export const dynamic = 'force-dynamic';

/** Local development: the "confirm your email" link from the dev mailbox. */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token') ?? '';
  const ok = /^[A-Za-z0-9_-]{20,80}$/.test(token) && (await localVerifyEmail(token));
  return NextResponse.redirect(new URL(`${BASE_PATH}${ok ? '/crm/portal' : '/crm/portal/login?bad=1'}`, req.url));
}
