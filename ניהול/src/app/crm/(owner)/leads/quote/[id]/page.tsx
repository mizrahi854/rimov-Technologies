import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type { QuoteSource } from '@/lib/crm/quote';
import { load } from '../../../../_lib/load';
import { QuoteEditor } from './QuoteEditor';

export const metadata: Metadata = { title: 'הצעת מחיר' };
export const dynamic = 'force-dynamic';

export default async function QuoteEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return <div className="alert alert--err">הקישור לא תקין</div>;
  const r = await load<QuoteSource>('crm_quote_get', { p_lead: id }, { notFoundOn404: true });
  if (!r.ok) return <div className="alert alert--err" role="alert">{r.error}</div>;
  if (!r.data.quote) redirect(`/crm/leads?open=${id}`);
  return <QuoteEditor lead={r.data.lead} quote={r.data.quote} now={new Date().toISOString()} />;
}
