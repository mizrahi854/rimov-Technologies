'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ils } from '@/lib/crm/format';
import { addDays, addMonths, spanLabel, weekOf } from '@/lib/crm/os';
import '../../_components/os';
import { Button, Empty, useAction } from '../../_components/ui';
import { makeReport } from '../../os-actions';
import type { ReportRow } from './page';

export function ReportsList({ today, items }: { today: string; items: ReportRow[] }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const make = async (p: 'week' | 'month', from: string) => { const r = await run(() => makeReport(p, from), { refresh: false }); if (r.ok) router.push(`/crm/reports/${r.data.id}`); };
  const sunday = weekOf(today)[0]!, first = `${today.slice(0, 7)}-01`;
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>דוחות</h1><p className="muted">דוח שבועי מגיע ביום ראשון, דוח חודשי ב־1 לחודש</p></div></div>
      <div className="os-chips"><Button busy={pending} onClick={() => make('week', sunday)}>השבוע עד עכשיו</Button><Button disabled={pending} onClick={() => make('week', addDays(sunday, -7))}>שבוע שעבר</Button><Button disabled={pending} onClick={() => make('month', first)}>החודש עד עכשיו</Button><Button disabled={pending} onClick={() => make('month', addMonths(first, -1))}>חודש שעבר</Button></div>
      <div className="card">{items.length ? <div className="list">{items.map((r) => <Link key={r.id} href={`/crm/reports/${r.id}`} className="li"><span className="li__main"><span className="li__title">{r.period === 'week' ? 'שבוע' : ''} {spanLabel(r)}</span><span className="li__sub">{r.newLeads} לידים · {r.dealsClosed} עסקאות</span></span><span className="li__end"><span className="num">{ils(r.income)}</span></span></Link>)}</div> : <Empty center title="הדוח הראשון יגיע ביום ראשון">אפשר גם להכין אחד עכשיו, בכפתורים למעלה.</Empty>}</div>
    </>
  );
}
