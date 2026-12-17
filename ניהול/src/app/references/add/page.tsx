import { getSummary, listCategories, listItems } from '../actions';
import { Library } from '../_components/Library';

export const dynamic = 'force-dynamic';

/** Web Share Target landing (Android/desktop browsers that support it). Saving still needs a tap. */
export default async function AddPage({ searchParams }: { searchParams: Promise<{ url?: string; text?: string; title?: string }> }) {
  const sp = await searchParams;
  const text = [sp.url, sp.text, sp.title].filter(Boolean).join(' ').slice(0, 2000);
  const [list, cats, sum] = await Promise.all([listItems('pending'), listCategories(), getSummary()]);
  return (
    <Library
      view="pending"
      initialItems={list.ok ? list.data.items : []}
      initialTotal={list.ok ? list.data.total : 0}
      initialCategories={cats.ok ? cats.data : []}
      initialPending={sum.ok ? sum.data.pending : 0}
      initialError={list.ok ? null : list.error}
      addPrefill={{ text }}
    />
  );
}
