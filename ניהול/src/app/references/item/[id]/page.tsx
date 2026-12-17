import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getItem, listCategories } from '../../actions';
import { ItemView } from '../../_components/ItemView';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'רפרנס' };

export default async function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [item, cats] = await Promise.all([getItem(id), listCategories()]);
  if (!item.ok && item.code === 'not_found') notFound();
  if (!item.ok) {
    return (
      <main className="app"><div className="state state--error" role="alert"><p>{item.error}</p><a className="btn btn--line" href="">נסה שוב</a></div></main>
    );
  }
  return <ItemView initial={item.data} categories={cats.ok ? cats.data : []} />;
}
