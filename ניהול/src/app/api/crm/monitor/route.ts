import { NextResponse, type NextRequest } from 'next/server';
import { probe } from '@/server/crm-monitor';
import { anonRpc } from '@/server/session';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Called by an external scheduler (Supabase Cron + pg_net, Vercel Cron, or any HTTPS cron) with
 * "Authorization: Bearer <token>" — the token is created in CRM → הגדרות → ניטור and only its sha256
 * is stored. Checks up to 20 live sites, 5 at a time, and records each result.
 */
export async function POST(req: NextRequest) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  let targets: { id: string; url: string; path: string }[];
  try {
    targets = await anonRpc('crm_monitor_targets_with_token', { p_token: token });
  } catch {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const results: { id: string; category: string }[] = [];
  for (let i = 0; i < targets.length; i += 5) {
    await Promise.all(targets.slice(i, i + 5).map(async (t) => {
      const r = await probe(t.url, t.path);
      try {
        await anonRpc('crm_monitor_record_with_token', { p_token: token, p_site: t.id, p_category: r.category, p_status: r.status, p_ms: r.ms, p_detail: r.detail });
        results.push({ id: t.id, category: r.category });
      } catch {
        results.push({ id: t.id, category: 'not_recorded' });
      }
    }));
  }
  return NextResponse.json({ checked: results.length, results });
}
export const GET = POST;
