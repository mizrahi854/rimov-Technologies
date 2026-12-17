import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { BASE_PATH } from '@/config/base-path';
import { backendMode } from '@/server/env';
import { portalRpc } from '@/server/portal-auth';
import { supabaseServer } from '@/server/supabase';

export const dynamic = 'force-dynamic';

/**
 * Supabase Auth email links (confirm sign-up, password recovery) land here. The code / token is
 * exchanged for a session, the portal account is refreshed (unverified → pending), then the user
 * continues to an allow-listed internal path only.
 */
export async function GET(req: NextRequest) {
  const u = req.nextUrl;
  const nextRaw = u.searchParams.get('next') ?? '/crm/portal';
  const next = ['/crm/portal', '/crm/portal/reset/new'].includes(nextRaw) ? nextRaw : '/crm/portal';
  const fail = NextResponse.redirect(new URL(`${BASE_PATH}/crm/portal/login?bad=1`, req.url));
  if (backendMode() !== 'supabase') return fail;
  const sb = await supabaseServer();
  const code = u.searchParams.get('code');
  const tokenHash = u.searchParams.get('token_hash');
  const type = u.searchParams.get('type') as EmailOtpType | null;
  const { error } = code ? await sb.auth.exchangeCodeForSession(code)
    : tokenHash && type ? await sb.auth.verifyOtp({ token_hash: tokenHash, type }) : { error: new Error('missing') };
  if (error) return fail;
  try { await portalRpc('crm_portal_enroll'); } catch { /* an internal account: the portal layout explains */ }
  return NextResponse.redirect(new URL(`${BASE_PATH}${type === 'recovery' ? '/crm/portal/reset/new' : next}`, req.url));
}
