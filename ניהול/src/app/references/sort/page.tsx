import type { Metadata } from 'next';
import { listCategories, listItems } from '../actions';
import { QuickSort } from '../_components/QuickSort';

export const metadata: Metadata = { title: 'מיון מהיר' };
export const dynamic = 'force-dynamic';

export default async function SortPage() {
  const [list, cats] = await Promise.all([listItems('pending', { limit: 200 }), listCategories()]);
  // Oldest first: work through the queue in the order it arrived.
  const queue = list.ok ? [...list.data.items].reverse() : [];
  return <QuickSort initialQueue={queue} initialCategories={cats.ok ? cats.data : []} initialError={list.ok ? (cats.ok ? null : cats.error) : list.error} />;
}
