import { toIcs, type FeedItem } from '@/lib/crm/ics';
import { anonRpc } from '@/server/session';

export const dynamic = 'force-dynamic';

/** The private calendar address (יומן → חיבור ליומן בטלפון). Read only, without sums or notes. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.replace(/\.ics$/, '');
  const items = /^[0-9a-f]{64}$/.test(token) ? await anonRpc<FeedItem[] | null>('crm_calendar_feed', { p_token: token }).catch(() => undefined) : null;
  if (items === undefined) return new Response(null, { status: 503 });
  if (!items) return new Response(null, { status: 404 });
  return new Response(toIcs(items), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'private, max-age=300', 'X-Robots-Tag': 'noindex' } });
}
