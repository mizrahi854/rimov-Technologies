import type { Metadata } from 'next';
import type { ReviewsAll } from '@/lib/crm/os';
import { load } from '../../_lib/load';
import { ReviewsView } from './ReviewsView';

export const metadata: Metadata = { title: 'ביקורות' };
export const dynamic = 'force-dynamic';

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ ask?: string }> }) {
  const [sp, r] = await Promise.all([searchParams, load<ReviewsAll>('crm_reviews_all')]);
  return r.ok ? <ReviewsView data={r.data} ask={sp.ask ?? null} /> : <div className="alert alert--err" role="alert">{r.error}</div>;
}
