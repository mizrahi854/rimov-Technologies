import type { Metadata } from 'next';
import { load } from '@/app/crm/_lib/load';
import type { Campaign, Content } from '@/lib/crm/os';
import type { ShelfItem } from '@/lib/crm/types';
import { ContentBoard } from './ContentBoard';

export const metadata: Metadata = { title: 'לוח תוכן' };
export const dynamic = 'force-dynamic';

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const [sp, c, a] = await Promise.all([searchParams, load<{ today: string; items: Content[]; campaigns: Campaign[] }>('crm_content_list'), load<ShelfItem[]>('crm_shelf_list', { p_area: 'asset' })]);
  return c.ok ? <ContentBoard {...c.data} openId={sp.open ?? null} assets={a.ok ? a.data : []} /> : <div className="alert alert--err" role="alert">{c.error}</div>;
}
