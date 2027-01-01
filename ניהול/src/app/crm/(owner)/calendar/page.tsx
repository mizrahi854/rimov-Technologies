import type { Metadata } from 'next';
import { isoDay } from '@/lib/crm/format';
import { addDays, monthGrid, weekOf, type Calendar } from '@/lib/crm/os';
import { load } from '../../_lib/load';
import { CalendarView, type View } from './CalendarView';

export const metadata: Metadata = { title: 'יומן' };
export const dynamic = 'force-dynamic';

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; day?: string; add?: string }> }) {
  const sp = await searchParams;
  const view = (['day', 'week', 'month', 'year', 'list'].includes(sp.view ?? '') ? sp.view : sp.day ? 'day' : 'month') as View;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.day ?? '') && !Number.isNaN(Date.parse(sp.day!)) ? sp.day! : isoDay(new Date().toISOString());
  const [from, to] = view === 'day' ? [day, day] : view === 'week' ? [weekOf(day)[0]!, weekOf(day)[6]!] : view === 'year' ? [`${day.slice(0, 4)}-01-01`, `${day.slice(0, 4)}-12-31`]
    : view === 'list' ? [day, addDays(day, 60)] : [monthGrid(day)[0]![0]!, monthGrid(day).at(-1)![6]!];
  const c = await load<Calendar>('crm_calendar', { p_from: from, p_to: to });
  return c.ok ? <CalendarView data={c.data} view={view} day={day} add={sp.add === '1'} /> : <div className="alert alert--err" role="alert">{c.error}</div>;
}
