import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { COLLECTIONS, type ItemType } from '@/lib/site/content';
import { listItems } from '../actions';
import { CollectionList } from '../_components/CollectionList';

export const dynamic = 'force-dynamic';
const SLUGS: Record<string, ItemType> = { projects: 'project', services: 'service', testimonials: 'testimonial', posts: 'post' };

export async function generateMetadata({ params }: { params: Promise<{ collection: string }> }): Promise<Metadata> {
  const t = SLUGS[(await params).collection];
  return { title: t ? COLLECTIONS[t].title : 'ניהול' };
}

export default async function CollectionPage({ params }: { params: Promise<{ collection: string }> }) {
  const { collection } = await params;
  const type = SLUGS[collection];
  if (!type) notFound();
  const r = await listItems(type);
  return <CollectionList key={type} type={type} slug={collection} initial={r.ok ? r.data : []} error={r.ok ? null : r.error} />;
}
