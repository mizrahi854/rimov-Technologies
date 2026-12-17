import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSummary, listItems } from '../../actions';
import { categoriesOnce } from '../../_data';
import { CategoryTools } from '../../_components/CategoryTools';
import { Library } from '../../_components/Library';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const cats = await categoriesOnce();
  return { title: (cats.ok && cats.data.find((c) => c.id === id)?.name) || 'קטגוריה' };
}

export default async function CategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [cats, sum, list] = await Promise.all([categoriesOnce(), getSummary(), listItems('category', { categoryId: id })]);
  const category = cats.ok ? cats.data.find((c) => c.id === id) : undefined;
  if (cats.ok && !category) notFound();
  const name = category?.name ?? 'קטגוריה';
  return (
    <Library
      key={id}
      view="category"
      category={{ id, name }}
      initialItems={list.ok ? list.data.items : []}
      initialTotal={list.ok ? list.data.total : 0}
      initialCategories={cats.ok ? cats.data : []}
      initialPending={sum.ok ? sum.data.pending : 0}
      initialError={!cats.ok ? cats.error : list.ok ? null : list.error}
      toolbarExtra={<CategoryTools id={id} name={name} />}
    />
  );
}
