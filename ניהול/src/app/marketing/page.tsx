import type { Metadata } from 'next';
import { load } from '@/app/crm/_lib/load';
import type { Prospect } from '@/lib/crm/outreach';
import { OutreachDesk } from './OutreachDesk';

export const metadata: Metadata = { title: 'שיווק בוואטסאפ' };
export const dynamic = 'force-dynamic';

export default async function OutreachPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const [{ open }, r] = await Promise.all([searchParams, load<Prospect[]>('crm_prospects')]);
  if (!r.ok) return <div className="alert alert--err" role="alert">{r.error}</div>;
  return <OutreachDesk key={open ?? ''} list={r.data} first={open ?? null} />;
}
