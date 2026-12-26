import type { Metadata } from 'next';
import type { CrmLead } from '@/lib/crm/flow';
import { load } from '../../_lib/load';
import { QuotesList } from './QuotesList';

export const metadata: Metadata = { title: 'הצעות מחיר' };
export const dynamic = 'force-dynamic';

export default async function QuotesPage() {
  const r = await load<CrmLead[]>('crm_leads');
  if (!r.ok) return <div className="alert alert--err" role="alert">{r.error}</div>;
  return <QuotesList leads={r.data.filter((l) => l.quote)} />;
}
