'use client';

import { Download, Printer } from 'lucide-react';
import Link from 'next/link';
import { date, dateShort, dateTime, ils } from '@/lib/crm/format';
import { advice, CHANNEL, reportCsv, spanLabel, type Report } from '@/lib/crm/os';
import { HBars, Meter, num } from '../../../_components/os';
import { Button } from '../../../_components/ui';

function List({ title, rows }: { title: string; rows: string[] }) {
  return rows.length ? <section className="card card--pad"><h2>{title}</h2><ul className="stack" style={{ gap: 8, listStyle: 'none', padding: 0, margin: 0 }}>{rows.map((x, i) => <li key={i}>{x}</li>)}</ul></section> : null;
}

export function ReportView({ r }: { r: Report }) {
  const d = r.data, b = d.before, net = d.income - d.expenses, closed = d.dealsClosed + d.lostLeads, todo = advice(r);
  const owed = d.unpaid.reduce((n, x) => n + x.agorot, 0);
  const was = (now: number, then: number, money = false) => (now === then ? 'כמו בתקופה הקודמת' : `בתקופה הקודמת ${money ? ils(then) : then.toLocaleString('he-IL')}`);
  const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([reportCsv(r)], { type: 'text/csv;charset=utf-8' })); a.download = `rimov-${r.period}-${r.startsOn}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const tiles: [string, string, string?][] = [
    ['הכנסות', ils(d.income), was(d.income, b.income, true)], ['הוצאות', ils(d.expenses), was(d.expenses, b.expenses, true)], ['רווח', ils(net), was(net, b.income - b.expenses, true)],
    ['לידים חדשים', String(d.newLeads), was(d.newLeads, b.newLeads)], ['עסקאות שנסגרו', String(d.dealsClosed), closed ? `${Math.round((d.dealsClosed / closed) * 100)}% ממה שהוכרע` : 'אף ליד לא הוכרע'], ['הצעות פתוחות', String(d.openQuotes), d.pipelineAgorot ? `בשווי ${ils(d.pipelineAgorot)}` : undefined],
    ['תשלומים שלא התקבלו', ils(owed), d.unpaid.length ? d.unpaid.length === 1 ? 'תשלום אחד' : `${d.unpaid.length} תשלומים` : undefined], ['לקוחות בתחזוקה', String(d.careClients), d.mrr ? `${ils(d.mrr)} בחודש` : undefined], ['שעות עבודה', String(d.hours), was(d.hours, b.hours)], ['ביקורות חדשות', String(d.reviews), d.reviewsAsked ? `ביקשת ${d.reviewsAsked}` : undefined]];
  return (
    <div className="rep">
      <nav className="crumbs no-print"><Link href="/crm/reports">דוחות</Link></nav>
      <div className="page-head" style={{ marginTop: 12 }}><div className="page-head__text"><h1>{r.period === 'week' ? 'השבוע ' : ''}{spanLabel(r)}</h1><p className="muted small">נכון ל־{dateTime(r.createdAt)}</p></div><div className="page-head__end no-print"><Button onClick={save}><Download aria-hidden />לאקסל</Button><Button onClick={() => window.print()}><Printer aria-hidden />PDF או הדפסה</Button></div></div>
      {todo.length ? <section className="card card--pad" style={{ marginBottom: 16 }}><h2>מה לעשות עכשיו</h2><ol className="rep__do">{todo.map((x) => <li key={x.text}><Link href={x.href}>{x.text}</Link></li>)}</ol></section> : null}
      <dl className="os-tiles">{tiles.map(([t, v, s]) => <div key={t}><dt>{t}</dt><dd className="num">{v}</dd>{s ? <p>{s}</p> : null}</div>)}</dl>
      <div className="os-two">
        {d.goals.length ? <section className="card card--pad"><h2>יעדים</h2><div className="stack">{d.goals.map((g) => <div key={g.title + g.startsOn}><div className="between" style={{ marginBottom: 6 }}><span>{g.title}</span><span className="num muted">{num(g.value, g.unit)} / {num(g.target, g.unit)}</span></div><Meter value={(g.value / g.target) * 100} label={g.title} /></div>)}</div></section> : null}
        <section className="card card--pad"><h2>שיווק</h2><p style={{ marginBottom: 14 }}>{d.marketing.visits.toLocaleString('he-IL')} כניסות לאתר · {d.marketing.published} תכנים · {d.marketing.leads} פניות{d.instagram ? ` · ${d.instagram.toLocaleString('he-IL')} עוקבים` : ''}</p><HBars empty="אין נתוני כניסות בתקופה הזאת" rows={d.marketing.channels.slice(0, 6).map((c) => ({ name: CHANNEL[c.name] ?? c.name, value: c.n }))} /></section>
        <List title="תשלומים שלא התקבלו" rows={d.unpaid.map((x) => `${x.client}: ${x.title}, ${ils(x.agorot)}, מ־${date(x.day)}`)} /><List title="משימות באיחור" rows={d.lateTasks} /><List title="פרויקטים שהסתיימו" rows={d.projectsDone} />
        <List title="מה מחכה בהמשך" rows={[...d.upcoming.map((x) => `${dateShort(x.day)}: מסירה של ${x.title}`), ...(d.tasksNext ? [`${d.tasksNext} משימות פתוחות לתקופה הבאה`] : [])]} />
      </div>
    </div>
  );
}
