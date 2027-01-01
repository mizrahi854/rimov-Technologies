import type { Metadata } from 'next';
import type { TimeData } from '@/lib/crm/os';
import { load } from '../../_lib/load';
import { TimeView } from './TimeView';

export const metadata: Metadata = { title: 'זמן ורווחיות' };
export const dynamic = 'force-dynamic';

export default async function TimePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const [sp, t] = await Promise.all([searchParams, load<TimeData>('crm_time_get')]);
  return t.ok ? <TimeView data={t.data} project={sp.project ?? null} /> : <div className="alert alert--err" role="alert">{t.error}</div>;
}
