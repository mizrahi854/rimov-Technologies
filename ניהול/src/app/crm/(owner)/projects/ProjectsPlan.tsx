'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { dateShort, isoDay } from '@/lib/crm/format';
import { addDays, addMonths, daysBetween, monthGrid } from '@/lib/crm/os';
import type { Project } from '@/lib/crm/types';
import '../../_components/os';
import { Button, Empty } from '../../_components/ui';

export const progress = (p: Project) => Math.round((p.stagesDone / Math.max(1, p.stageCount)) * 100);
const day0 = (p: Project) => p.startsOn ?? isoDay(p.createdAt);
const month = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('he-IL', { month: 'long', timeZone: 'UTC' });

/** Every project as a bar from its start to its delivery, with what is done filled in. Time runs right to left. */
export function Timeline({ list }: { list: Project[] }) {
  const today = isoDay(new Date().toISOString());
  const rows = list.filter((p) => p.dueOn).sort((a, b) => a.dueOn!.localeCompare(b.dueOn!)), without = list.length - rows.length;
  if (!rows.length) return <div className="card"><Empty center title="אין פרויקטים עם תאריך מסירה">מוסיפים תאריך בתוך הפרויקט, והוא יופיע כאן.</Empty></div>;
  const from = addDays([today, ...rows.map(day0)].sort()[0]!, -3), to = addDays([today, ...rows.map((p) => p.dueOn!)].sort().at(-1)!, 7);
  const all = Math.max(1, daysBetween(from, to)), at = (d: string) => (daysBetween(from, d) / all) * 100;
  const marks: string[] = []; for (let m = `${addMonths(from, 1).slice(0, 7)}-01`; m < to; m = addMonths(m, 1)) marks.push(m);
  return (
    <>
      <div className="gantt"><div className="gantt__in"><div className="gantt__m" aria-hidden><span style={{ insetInlineStart: 0 }}>{marks[0] && at(marks[0]) < 12 ? '' : month(from)}</span>{marks.map((m) => <span key={m} style={{ insetInlineStart: `${at(m)}%` }}>{month(m)}</span>)}</div>
        {rows.map((p) => { const a = day0(p) > p.dueOn! ? p.dueOn! : day0(p), pct = progress(p); return <div key={p.id} className="gantt__r"><Link href={`/crm/projects/${p.id}`}><b>{p.title}</b><span className="small muted">{p.clientName}</span></Link>
          <div className="gantt__t"><span className="gantt__now" style={{ insetInlineStart: `${at(today)}%` }} aria-hidden /><div className="gantt__b" data-late={p.dueOn! < today && p.status !== 'done'} style={{ insetInlineStart: `${at(a)}%`, width: `${Math.max(1.5, at(p.dueOn!) - at(a))}%` }} role="img" aria-label={`${p.title}: ${dateShort(a)} עד ${dateShort(p.dueOn)}, ${pct}% הושלמו`} title={`${dateShort(a)} עד ${dateShort(p.dueOn)} · ${pct}%`}><i style={{ width: `${pct}%` }} /></div></div></div>; })}</div></div>
      {without ? <p className="small muted" style={{ marginTop: 10 }}>{without === 1 ? 'פרויקט אחד בלי תאריך מסירה' : `${without} פרויקטים בלי תאריך מסירה`} לא מוצג כאן.</p> : null}
    </>
  );
}

export function DueCalendar({ list }: { list: Project[] }) {
  const today = isoDay(new Date().toISOString());
  const [m, setM] = useState(() => { const next = list.map((p) => p.dueOn).filter((d): d is string => !!d && d >= today).sort()[0]; return next ?? today; });
  const mine = list.filter((p) => p.dueOn?.slice(0, 7) === m.slice(0, 7));
  return (
    <>
      <div className="os-bar"><Button icon size="sm" aria-label="חודש קודם" onClick={() => setM(addMonths(m, -1))}><ChevronRight aria-hidden /></Button><Button icon size="sm" aria-label="חודש הבא" onClick={() => setM(addMonths(m, 1))}><ChevronLeft aria-hidden /></Button><h2>{month(m)} {m.slice(0, 4)}</h2><span className="muted">{mine.length ? `${mine.length} מסירות` : 'אין מסירות'}</span></div>
      <div className="cal"><div className="cal__dow" aria-hidden>{['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'].map((d) => <span key={d}>{d}</span>)}</div>
        {monthGrid(m).map((w) => <div key={w[0]} className="cal__week">{w.map((d) => <div key={d} className="cal__day" style={{ minHeight: 84 }} data-out={d.slice(0, 7) !== m.slice(0, 7)} data-today={d === today}><span className="cal__n num" style={{ display: 'grid', placeItems: 'center' }}>{Number(d.slice(8))}</span>{list.filter((p) => p.dueOn === d).map((p) => <Link key={p.id} href={`/crm/projects/${p.id}`} className="cal__i" style={{ '--k': '#e8603f' } as React.CSSProperties}><span className="os-wrap">{p.title}</span></Link>)}</div>)}</div>)}</div>
    </>
  );
}
