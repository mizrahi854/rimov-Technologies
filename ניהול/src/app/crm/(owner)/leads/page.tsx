import type { Metadata } from 'next';
import type { CrmLead, RemovedLead } from '@/lib/crm/flow';
import { load } from '../../_lib/load';
import { LeadsBoard } from './LeadsBoard';

export const metadata: Metadata = { title: 'לידים' };
export const dynamic = 'force-dynamic';

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ open?: string; new?: string }> }) {
  const [{ open, new: add }, r, gone] = await Promise.all([searchParams, load<CrmLead[]>('crm_leads'), load<RemovedLead[]>('crm_leads_removed_list')]);
  if (!r.ok) return <div className="alert alert--err" role="alert">{r.error}</div>;
  return <LeadsBoard leads={r.data} removed={gone.ok ? gone.data : []} openId={open ?? null} add={add === '1'} />;
}
