import type { Metadata } from 'next';
import { getSummary, listCategories, listItems } from './actions';
import { CategoriesView } from './_components/CategoriesView';
import { Library } from './_components/Library';

export const metadata: Metadata = { title: 'רפרנסים' };
export const dynamic = 'force-dynamic';

export default async function ReferencesPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view: raw } = await searchParams;
  const view = raw === 'all' ? 'all' : raw === 'categories' ? 'categories' : 'pending';
  // One parallel round: categories, the pending count and (unless on the categories tab) the list.
  const [cats, sum, list] = await Promise.all([
    listCategories(),
    getSummary(),
    view === 'categories' ? Promise.resolve(null) : listItems(view),
  ]);
  const pending = sum.ok ? sum.data.pending : 0;

  if (view === 'categories' || !list) {
    return <CategoriesView initialCategories={cats.ok ? cats.data : []} initialPending={pending} initialError={cats.ok ? null : cats.error} />;
  }
  return (
    <Library
      key={view}
      view={view}
      initialItems={list.ok ? list.data.items : []}
      initialTotal={list.ok ? list.data.total : 0}
      initialCategories={cats.ok ? cats.data : []}
      initialPending={pending}
      initialError={list.ok ? null : list.error}
    />
  );
}
