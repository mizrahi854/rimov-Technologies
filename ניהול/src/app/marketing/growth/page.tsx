import type { Metadata } from 'next';
import { load } from '@/app/crm/_lib/load';
import { isoDay } from '@/lib/crm/format';
import { addDays, type Growth } from '@/lib/crm/os';
import { GrowthView } from './GrowthView';

export const metadata: Metadata = { title: 'צמיחה' };
export const dynamic = 'force-dynamic';

export default async function GrowthPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const q = Number((await searchParams).days), days = [7, 30, 90, 365].includes(q) ? q : 30;
  const to = isoDay(new Date().toISOString());
  const g = await load<Growth>('crm_growth_get', { p_from: addDays(to, 1 - days), p_to: to });
  return g.ok ? <GrowthView g={g.data} days={days} /> : <div className="alert alert--err" role="alert">{g.error}</div>;
}
