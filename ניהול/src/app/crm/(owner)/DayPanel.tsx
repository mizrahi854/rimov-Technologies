'use client';

import { AlarmClock, ArrowLeft, ListChecks, Phone, Plus, UserRoundPlus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { DoneCircle } from '../_components/bits';

export interface DayItem { id: string; kind: 'task' | 'reminder' | 'lead'; title: string; sub: string; day: string; late: boolean; href: string }
export interface Ring { label: string; done: number; total: number }
const ICON = { task: ListChecks, reminder: AlarmClock, lead: UserRoundPlus };
const SHOW = 6;

/** The day: a week strip, what is due, and how the open projects stand. */
export function DayPanel({ items, week, today, rings, label }: { items: DayItem[]; week: { iso: string; name: string; num: number }[]; today: string; rings: Ring[]; label: string }) {
  const [day, setDay] = useState(today);
  const list = items.filter((i) => (day === today ? i.day <= today : i.day === day));
  const late = items.filter((i) => i.late && i.day < today).length;
  const now = items.filter((i) => i.day === today).length;
  const next = items.filter((i) => i.day > today).length;
  return (
    <section className="td td--day" aria-label="היום">
      <div className="td__h"><div><h2>{day === today ? 'היום' : new Date(day + 'T12:00:00Z').toLocaleDateString('he-IL', { timeZone: 'UTC', weekday: 'long' })}</h2>
        <small>{day === today ? label : new Date(day + 'T12:00:00Z').toLocaleDateString('he-IL', { timeZone: 'UTC', day: 'numeric', month: 'long' })}</small></div>
        <Link className="td__o" href="/crm/tasks" aria-label="הוספת משימה או תזכורת"><Plus size={20} aria-hidden /></Link></div>
      <div className="week" role="group" aria-label="ימי השבוע">
        {week.map((d) => {
          const n = items.filter((i) => i.day === d.iso).length;
          return <button key={d.iso} type="button" aria-pressed={d.iso === day} aria-label={`${d.name} ${d.num}, ${n} דברים`} onClick={() => setDay(d.iso)}><span>{d.name}</span><b>{d.num}</b><i aria-hidden>{Array.from({ length: Math.min(n, 3) }, (_, k) => <u key={k} />)}</i></button>;
        })}
      </div>
      {list.length ? (
        <ul className="due">{list.slice(0, SHOW).map((i) => {
          const Icon = ICON[i.kind];
          return (
            <li key={i.kind + i.id}><i aria-hidden><Icon size={18} strokeWidth={1.9} /></i>
              <Link href={i.href}><b>{i.title}</b><small data-late={i.late}>{i.sub}</small></Link>
              {i.kind === 'lead' ? <Link className="due__go" href={i.href}><Phone size={15} aria-hidden />לחזור</Link> : <DoneCircle id={i.id} kind={i.kind} title={i.title} />}</li>
          );
        })}</ul>
      ) : <p className="td__none">{day === today ? 'אין כלום להיום. הכול מטופל.' : 'אין כלום ביום הזה.'}</p>}
      {list.length > SHOW ? <Link className="td__all" href="/crm/tasks">עוד {list.length - SHOW}<ArrowLeft size={16} aria-hidden /></Link> : null}
      <div className="td__foot">
        <div className="td__fh"><b>הפרויקטים הפתוחים</b><Link href="/crm/projects">לכולם<ArrowLeft size={16} aria-hidden /></Link></div>
        <div className="rings">{rings.map((r) => (
          <div key={r.label}><svg viewBox="0 0 52 52" role="img" aria-label={`${r.label}: ${r.done} מתוך ${r.total}`}><circle cx="26" cy="26" r="22" pathLength={100} /><circle cx="26" cy="26" r="22" pathLength={100} strokeDasharray={`${r.total ? (r.done / r.total) * 100 : 0} 100`} transform="rotate(-90 26 26)" />
            <text x="26" y="31" textAnchor="middle" direction="ltr">{r.done}/{r.total}</text></svg><span>{r.label}</span></div>))}</div>
        <div className="trio"><Link href="/crm/tasks?view=overdue">באיחור<b data-late={late > 0}>{late}</b></Link><Link href="/crm/tasks?view=today">היום<b>{now}</b></Link><Link href="/crm/tasks">בהמשך<b>{next}</b></Link></div>
      </div>
    </section>
  );
}

/** Half gauge of what still waits, for the coming week or month. */
export function FollowUps({ items, today, week, month }: { items: DayItem[]; today: string; week: string; month: string }) {
  const [span, setSpan] = useState<'week' | 'month'>('week');
  const inSpan = items.filter((i) => i.day <= (span === 'week' ? week : month));
  const parts = [
    { label: 'באיחור', n: inSpan.filter((i) => i.day < today).length, c: '#f66a5e' },
    { label: 'היום', n: inSpan.filter((i) => i.day === today).length, c: '#282528' },
    { label: 'בהמשך', n: inSpan.filter((i) => i.day > today).length, c: '#fbc3bd' },
  ];
  const total = inSpan.length;
  const at = parts.map((_, i) => parts.slice(0, i).reduce((s, x) => s + x.n, 0));
  return (
    <section className="td" aria-label="מעקב">
      <div className="td__h"><h2>מעקב</h2>
        <div className="tog" role="group" aria-label="טווח">{([['week', 'שבוע'], ['month', 'חודש']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={span === k} onClick={() => setSpan(k)}>{l}</button>)}</div></div>
      <div className="gauge"><svg viewBox="0 0 220 122" aria-hidden>
        <path d="M20 112a90 90 0 0 1 180 0" className="gauge__bg" />
        {total ? parts.map((x, i) => (x.n ? <path key={x.label} d="M20 112a90 90 0 0 1 180 0" pathLength={100} stroke={x.c} strokeDasharray={`${Math.max(0, (x.n / total) * 100 - (x.n === total ? 0 : 1.2))} 200`} strokeDashoffset={-(at[i]! / total) * 100} /> : null)) : null}
      </svg><p><b>{total}</b><span>{total === 1 ? 'דבר אחד פתוח' : 'דברים פתוחים'}</span></p></div>
      <ul className="key">{parts.map((x) => <li key={x.label}><i style={{ background: x.c }} aria-hidden />{x.label}<b>{x.n}</b></li>)}</ul>
    </section>
  );
}
