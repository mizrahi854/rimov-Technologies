import type { Metadata } from 'next';
import type { Report } from '@/lib/crm/os';
import { load } from '../../_lib/load';
import { ReportsList } from './ReportsList';

export const metadata: Metadata = { title: 'דוחות' };
export const dynamic = 'force-dynamic';

export type ReportRow = Omit<Report, 'data'> & { income: number; expenses: number; newLeads: number; dealsClosed: number };
export default async function ReportsPage() {
  const r = await load<{ today: string; items: ReportRow[] }>('crm_reports_list');
  return r.ok ? <ReportsList {...r.data} /> : <div className="alert alert--err" role="alert">{r.error}</div>;
}
