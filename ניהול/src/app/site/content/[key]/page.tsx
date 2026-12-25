import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LIVE, LIVE_KEYS, type LiveKey } from '@/lib/site/live';
import { ensureSeed, getDoc } from '../../actions';
import { LiveEditor } from '../../_components/LiveEditor';

export const dynamic = 'force-dynamic';
type P = { params: Promise<{ key: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  return { title: LIVE[(await params).key as LiveKey]?.title ?? 'עריכה' };
}

export default async function LivePage({ params }: P) {
  const key = (await params).key as LiveKey;
  if (!LIVE_KEYS.includes(key)) notFound();
  let d = await getDoc(`live:${key}`);
  if (!d.ok && d.code === 'not_found') { await ensureSeed(); d = await getDoc(`live:${key}`); }
  if (!d.ok) return <div className="err" role="alert">{d.error}</div>;
  return <LiveEditor key={key} doc={key} initial={d.data} />;
}
