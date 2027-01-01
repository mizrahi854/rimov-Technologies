import type { Metadata } from 'next';
import type { Report } from '@/lib/crm/os';
import { load } from '../../../_lib/load';
import { ReportView } from './ReportView';

export const metadata: Metadata = { title: 'דוח' };
export const dynamic = 'force-dynamic';

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return <div className="alert alert--err">הקישור לא תקין</div>;
  const r = await load<Report>('crm_report_get', { p_id: id }, { notFoundOn404: true });
  return r.ok ? <ReportView r={r.data} /> : <div className="alert alert--err" role="alert">{r.error}</div>;
}
