import { NextResponse, type NextRequest } from 'next/server';
import { probe } from '@/server/crm-monitor';
import { anonRpc } from '@/server/session';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Target = { id: string; url: string; path: string };
/** Called by the database clock (crm_monitor_tick, every 15 minutes). The one-time ticket in the body is the authorization. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { token?: unknown } | null;
  const token = b?.token;
  if (typeof token !== 'string' || !/^[0-9a-f]{32}$/.test(token)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const targets = await anonRpc<Target[] | null>('crm_monitor_claim', { p_token: token }).catch(() => null);
  if (!targets) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const left = [...targets];
  let done = 0;
  await Promise.all(Array.from({ length: 10 }, async () => {
    for (let t = left.shift(); t; t = left.shift()) {
      const r = await probe(t.url, t.path);
      await anonRpc('crm_monitor_report', { p_token: token, p_site: t.id, p_category: r.category, p_status: r.status, p_ms: r.ms, p_detail: r.detail, p_ssl: r.ssl ?? null })
        .then(() => { done++; }, (e: Error) => console.error('monitor report', e.message));
    }
  }));
  return NextResponse.json({ checked: done });
}
