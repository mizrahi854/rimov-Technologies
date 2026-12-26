import type { Metadata } from 'next';
import type { Prospect } from '@/lib/crm/outreach';
import { load } from '../../_lib/load';
import { OutreachDesk } from './OutreachDesk';

export const metadata: Metadata = { title: 'שיווק בוואטסאפ' };
export const dynamic = 'force-dynamic';

export default async function OutreachPage() {
  const r = await load<Prospect[]>('crm_prospects');
  if (!r.ok) return <div className="alert alert--err" role="alert">{r.error}</div>;
  return <OutreachDesk list={r.data} />;
}
