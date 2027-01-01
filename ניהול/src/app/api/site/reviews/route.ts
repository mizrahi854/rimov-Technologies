import type { NextRequest } from 'next/server';
import type { PublicReviews } from '@/lib/site/reviews';
import { json, readJson, str } from '@/server/site-public';
import { anonRpc } from '@/server/session';

export const dynamic = 'force-dynamic';

/** Published reviews for rimov-technologies.com/reviews. With ?t= also who was asked (a first name only). */
export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get('t');
  try {
    if (t) return json({ ok: true, who: await anonRpc('crm_review_visit', { p_token: str(t, 40), p_event: 'open' }) });
    return json({ ok: true, ...(await anonRpc<PublicReviews>('crm_reviews_public')) }, 200, 'public, s-maxage=30, stale-while-revalidate=300');
  } catch {
    return json({ ok: false }, 503);
  }
}

/** Notes that a client with a personal link went on to one of the places. Reviews themselves are written there, never here. */
export async function POST(req: NextRequest) {
  // only our own pages may send
  const origin = req.headers.get('origin');
  if (!origin || !/^https:\/\/(www\.)?rimov-technologies\.com$|^http:\/\/localhost:\d+$/.test(origin)) return json({ ok: false }, 403);
  const b = await readJson(req, 2_000);
  const token = str(b?.token, 40);
  if (!token || (b?.event !== 'google' && b?.event !== 'b144' && b?.event !== 'other')) return json({ ok: false }, 400);
  try {
    await anonRpc('crm_review_visit', { p_token: token, p_event: b.event });
    return json({ ok: true });
  } catch {
    return json({ ok: false }, 503);
  }
}
