import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { COLLECTIONS, type ItemType } from '@/lib/site/content';
import type { Demos } from '@/lib/site/demos';
import type { SiteItem } from '@/lib/site/types';
import { getDoc, getItem, listItems } from '../../actions';
import { ItemEditor } from '../../_components/ItemEditor';

export const dynamic = 'force-dynamic';
const SLUGS: Record<string, ItemType> = { projects: 'project', services: 'service', testimonials: 'testimonial', posts: 'post' };

export async function generateMetadata({ params }: { params: Promise<{ collection: string }> }): Promise<Metadata> {
  const t = SLUGS[(await params).collection];
  return { title: t ? COLLECTIONS[t].single : 'עריכה' };
}

export default async function ItemPage({ params }: { params: Promise<{ collection: string; id: string }> }) {
  const { collection, id } = await params;
  const type = SLUGS[collection];
  if (!type || (id !== 'new' && !/^[0-9a-f-]{36}$/i.test(id))) notFound();
  const [item, demos, projects, blog] = await Promise.all([
    id === 'new' ? Promise.resolve(null) : getItem(id),
    getDoc<Demos>('demos'),
    type === 'testimonial' ? listItems('project') : Promise.resolve(null),
    type === 'post' ? getDoc<{ categories?: string[] }>('blog') : Promise.resolve(null),
  ]);
  if (item && !item.ok) return item.code === 'not_found' ? notFound() : <div className="err" role="alert">{item.error}</div>;
  if (item?.ok && item.data.type !== type) notFound();
  const ctx = {
    templates: demos.ok ? (demos.data.published ?? demos.data.draft).templates.map((t) => ({ value: t.id, label: t.name })) : [],
    projects: projects?.ok ? projects.data.map((p: SiteItem) => ({ value: p.id, label: String(p.draft.title ?? 'פרויקט') })) : [],
    categories: blog?.ok ? (blog.data.draft.categories ?? []) : [],
  };
  return <ItemEditor type={type} slug={collection} initial={item?.ok ? item.data : null} ctx={ctx} />;
}
