import type { Metadata } from 'next';
import { REVIEWS_KEY, type ReviewsDoc } from '@/lib/site/reviews';
import { ensureSeed, getDoc, listItems } from '../actions';
import { ReviewsView } from '../_components/ReviewsView';

export const metadata: Metadata = { title: 'המלצות' };
export const dynamic = 'force-dynamic';

export default async function ReviewsPage() {
  let d = await getDoc<ReviewsDoc>(REVIEWS_KEY);
  if (!d.ok && d.code === 'not_found') { await ensureSeed(); d = await getDoc<ReviewsDoc>(REVIEWS_KEY); }
  if (!d.ok) return <div className="err" role="alert">{d.error}</div>;
  const t = await listItems('testimonial');
  const s = (v: unknown) => (typeof v === 'string' ? v : '');
  // only the ones that were published: the owner confirmed there that the client agreed
  const clients = (t.ok ? t.data : []).flatMap((i) => (i.published && s(i.published.quote) ? [{ id: `t:${i.id}`, name: s(i.published.name), role: s(i.published.role), text: s(i.published.quote), stars: 0, at: '' }] : []));
  return <ReviewsView initial={d.data} clients={clients} />;
}
