import type { Metadata } from 'next';
import { isoDay } from '@/lib/crm/format';
import type { Goals } from '@/lib/crm/os';
import { load } from '../../_lib/load';
import { GoalsView } from './GoalsView';

export const metadata: Metadata = { title: 'יעדים' };
export const dynamic = 'force-dynamic';

export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const y = (await searchParams).year;
  const g = await load<Goals>('crm_goals_get', { p_year: y && /^20\d\d$/.test(y) ? Number(y) : Number(isoDay(new Date().toISOString()).slice(0, 4)) });
  return g.ok ? <GoalsView data={g.data} /> : <div className="alert alert--err" role="alert">{g.error}</div>;
}
