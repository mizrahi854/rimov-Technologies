import type { NextRequest } from 'next/server';
import type { PublicReviews } from '@/lib/site/reviews';
import { clientBucket, json, readJson, str } from '@/server/site-public';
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

export async function POST(req: NextRequest) {
  // only our own pages may send
  const origin = req.headers.get('origin');
  if (!origin || !/^https:\/\/(www\.)?rimov-technologies\.com$|^http:\/\/localhost:\d+$/.test(origin)) return json({ ok: false }, 403);
  const b = await readJson(req, 200_000);
  if (!b) return json({ ok: false }, 400);
  const token = str(b.token, 40) || null;
  try {
    if (b.event === 'google' || b.event === 'b144') { if (token) await anonRpc('crm_review_visit', { p_token: token, p_event: b.event }); return json({ ok: true }); }
    if (str(b.site, 200)) return json({ ok: true }); // a field people never see
    const r = await anonRpc<{ live?: boolean }>('crm_review_submit', { p_bucket: clientBucket(req, 'review').slice(7), p_token: token, p_data: {
      name: str(b.name, 80), business: str(b.business, 100), text: str(b.text, 2000), stars: String(b.stars ?? ''), consent: b.consent === true, photo: typeof b.photo === 'string' ? b.photo : '' } });
    return json({ ok: true, live: !!r.live });
  } catch (e) {
    const code = (e as { code?: string }).code;
    return json({ ok: false, code }, code === 'rate_limited' ? 429 : code === 'invalid' ? 400 : 503);
  }
}
