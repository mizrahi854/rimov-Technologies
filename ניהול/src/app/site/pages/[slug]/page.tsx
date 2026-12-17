import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PAGE_KEYS, type PageDoc } from '@/lib/site/content';
import { getDoc } from '../../actions';
import { PageEditor } from '../../_components/PageEditor';

export const metadata: Metadata = { title: 'עריכת עמוד' };
export const dynamic = 'force-dynamic';

export default async function EditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const key = `page:${slug}`;
  if (!(PAGE_KEYS as readonly string[]).includes(key)) notFound();
  const d = await getDoc<PageDoc>(key);
  if (!d.ok) return d.code === 'not_found' ? notFound() : <div className="err" role="alert">{d.error}</div>;
  return <PageEditor initial={d.data} />;
}
