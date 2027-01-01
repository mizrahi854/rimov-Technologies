'use client';

import { Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ils, PROJECT_KIND, relDay } from '@/lib/crm/format';
import { byGroup, hm, parseMinutes, profit, weekOf, type TimeData, type TimeEntry, type TimeProject } from '@/lib/crm/os';
import { HBars } from '../../_components/os';
import { Button, Dialog, Empty, Field, Input, Select, Tabs, useAction } from '../../_components/ui';
import { deleteTime, saveTime, startTimer, stopTimer } from '../../os-actions';

export function Clock({ since }: { since: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { const t = () => setNow(Date.now()); const first = setTimeout(t, 0), i = setInterval(t, 1000); return () => { clearTimeout(first); clearInterval(i); }; }, []);
  const s = now ? Math.max(0, Math.floor((now - Date.parse(since)) / 1000)) : 0;
  return <b className="num" role="timer">{Math.floor(s / 3600)}:{String(Math.floor(s / 60) % 60).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</b>;
}

const GROUP = { project: 'לפי פרויקט', client: 'לפי לקוח', kind: 'לפי סוג שירות' } as const;
export function TimeView({ data: d, project }: { data: TimeData; project: string | null }) {
  const { run, pending } = useAction();
  const open = d.projects.filter((p) => ['draft', 'active', 'waiting_client'].includes(p.status));
  const [pick, setPick] = useState(d.projects.some((p) => p.id === project) ? project! : open[0]?.id ?? d.projects[0]?.id ?? '');
  const [note, setNote] = useState('');
  const [edit, setEdit] = useState<TimeEntry | 'new' | null>(null);
  const [by, setBy] = useState<keyof typeof GROUP>('project');
  const week = weekOf(d.today), sum = (f: (e: TimeEntry) => boolean) => d.entries.filter(f).reduce((n, e) => n + e.minutes, 0);
  const all = byGroup(d.projects, () => 'all')[0];
  const t = all ? profit(all) : null;
  const rows: (TimeProject & { n?: number })[] = by === 'project' ? d.projects.filter((p) => p.minutes || p.receivedAgorot || p.expensesAgorot || p.waitingAgorot) : byGroup(d.projects, (p) => (by === 'client' ? p.clientName : PROJECT_KIND[p.kind]));
  const name = (id: string) => d.projects.find((p) => p.id === id)?.title ?? '';
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>זמן ורווחיות</h1></div><div className="page-head__end"><Button disabled={!d.projects.length} onClick={() => setEdit('new')}><Plus aria-hidden />הוספת שעות</Button></div></div>
      {!d.projects.length ? <div className="card"><Empty center title="קודם צריך פרויקט" action={<Link className="cb cb--primary" href="/crm/projects">לפרויקטים</Link>}>השעות נרשמות על פרויקט, ואז רואים כמה הוא באמת הרוויח.</Empty></div> : <>
        <section className="clock" aria-label="טיימר">
          {d.running ? <><Clock since={d.running.startedAt} /><p>{d.running.projectTitle}</p><Input aria-label="על מה עבדת?" value={note} onChange={(e) => setNote(e.target.value)} placeholder="על מה עבדת?" maxLength={500} /><span className="end"><Button variant="lime" size="big" busy={pending} onClick={async () => { const r = await run(() => stopTimer(note), { ok: 'הזמן נשמר' }); if (r.ok) setNote(''); }}><Pause aria-hidden />עצירה</Button></span></>
            : <><b className="num" aria-hidden>0:00</b><Select aria-label="על איזה פרויקט?" value={pick} onChange={(e) => setPick(e.target.value)}>{[...open, ...d.projects.filter((p) => !open.includes(p))].map((p) => <option key={p.id} value={p.id}>{p.title} · {p.clientName}</option>)}</Select><span className="end"><Button variant="lime" size="big" busy={pending} onClick={() => run(() => startTimer(pick), { ok: 'הטיימר רץ' })}><Play aria-hidden />להתחיל</Button></span></>}
        </section>
        <dl className="os-tiles">
          <div><dt>היום</dt><dd className="num">{hm(sum((e) => e.day === d.today))}</dd></div><div><dt>השבוע</dt><dd className="num">{hm(sum((e) => e.day >= week[0]!))}</dd></div><div><dt>החודש</dt><dd className="num">{hm(sum((e) => e.day.slice(0, 7) === d.today.slice(0, 7)))}</dd></div>
          <div><dt>רווח מפרויקטים</dt><dd className="num">{ils(t?.net ?? 0)}</dd><p>התקבל פחות הוצאות</p></div><div><dt>רווח לשעה</dt><dd className="num">{t?.perHour != null ? ils(Math.round(t.perHour / 100) * 100) : '—'}</dd><p>{t?.perHour != null ? 'בממוצע' : 'צריך שעות רשומות'}</p></div>
        </dl>
        <div className="os-bar"><h2>כמה כל עבודה הרוויחה</h2><span className="end"><Tabs label="חלוקה" value={by} onChange={setBy} items={Object.entries(GROUP).map(([value, label]) => ({ value: value as keyof typeof GROUP, label }))} /></span></div>
        <div className="card">{rows.length ? <div className="tbl-wrap"><table className="tbl tbl--stack os-tbl"><thead><tr><th>{GROUP[by].slice(4)}</th><th className="n">שעות</th><th className="n">התקבל</th><th className="n">הוצאות</th><th className="n">רווח</th><th className="n">לשעה</th><th className="n">עוד צפוי</th></tr></thead>
          <tbody>{rows.map((p) => { const x = profit(p); return <tr key={p.id + by}><td>{by === 'project' ? <Link href={`/crm/projects/${p.id}`}><b>{p.title}</b><span className="small muted" style={{ display: 'block' }}>{p.clientName}</span></Link> : <b>{p.title}</b>}</td>
            <td className="n" data-label="שעות">{hm(p.minutes)}{by === 'project' && p.plannedMinutes ? <span className={x.over ? 'os-err' : 'muted'}> / {hm(p.plannedMinutes)}</span> : null}</td><td className="n" data-label="התקבל">{ils(p.receivedAgorot)}</td><td className="n" data-label="הוצאות">{ils(p.expensesAgorot)}</td>
            <td className="n" data-label="רווח"><b className={x.net < 0 ? 'os-err' : ''}>{ils(x.net)}</b>{x.margin !== null ? <span className="muted"> {x.margin}%</span> : null}</td><td className="n" data-label="לשעה">{x.perHour !== null ? ils(Math.round(x.perHour / 100) * 100) : '—'}</td><td className="n muted" data-label="עוד צפוי">{ils(p.waitingAgorot)}</td></tr>; })}</tbody></table></div> : <Empty title="עוד אין נתונים">תשלומים, הוצאות ושעות של פרויקטים יופיעו כאן לבד.</Empty>}</div>
        <p className="small muted" style={{ marginTop: 10 }}>הרווח כולל רק כסף שהתקבל והוצאות שנרשמו על פרויקט. מה שצפוי מוצג בנפרד.</p>
        <div className="os-two os-sec">
          <section className="card card--pad"><h2 className="h3" style={{ marginBottom: 14 }}>שעות לפי לקוח</h2><HBars empty="עוד לא נרשמו שעות" rows={byGroup(d.projects, (p) => p.clientName).filter((p) => p.minutes).sort((a, b) => b.minutes - a.minutes).slice(0, 8).map((p) => ({ name: p.title, value: Math.round(p.minutes / 6) / 10 }))} /></section>
          <section className="card"><div className="card__head"><h2 className="h3">מה נרשם</h2></div>{d.entries.length ? <div className="list">{d.entries.slice(0, 20).map((e) => <div key={e.id} className="li"><span className="li__main"><span className="li__title">{name(e.projectId)}</span><span className="li__sub">{relDay(e.day)}{e.note ? ` · ${e.note}` : ''}{e.byHand ? ' · הוזן ביד' : ''}</span></span><b className="num">{hm(e.minutes)}</b><Button size="sm" variant="ghost" icon aria-label="עריכה" onClick={() => setEdit(e)}><Pencil aria-hidden /></Button></div>)}</div> : <Empty title="עוד לא נרשם זמן" />}</section>
        </div>
      </>}
      {edit ? <EntryDialog e={edit === 'new' ? null : edit} d={d} project={pick} onClose={() => setEdit(null)} /> : null}
    </>
  );
}

function EntryDialog({ e, d, project, onClose }: { e: TimeEntry | null; d: TimeData; project: string; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [f, setF] = useState({ projectId: e?.projectId ?? project, day: e?.day ?? d.today, time: e ? hm(e.minutes) : '', note: e?.note ?? '' });
  const min = parseMinutes(f.time);
  return (
    <Dialog open onClose={onClose} title={e ? 'עריכת שעות' : 'הוספת שעות'} footer={<><Button variant="primary" type="submit" form="hours" busy={pending} disabled={!min || min > 1440}>שמירה</Button>{e ? <Button variant="danger" disabled={pending} onClick={async () => { const r = await run(() => deleteTime(e.id), { ok: 'נמחק' }); if (r.ok) onClose(); }}><Trash2 aria-hidden />מחיקה</Button> : null}</>}>
      <form id="hours" className="cform" onSubmit={async (x) => { x.preventDefault(); if (!min) return; const r = await run(() => saveTime(e?.id ?? null, { projectId: f.projectId, day: f.day, minutes: min, note: f.note }), { ok: 'נשמר' }); if (r.ok) onClose(); }}>
        <Field label="פרויקט">{(a) => <Select {...a} value={f.projectId} onChange={(x) => setF({ ...f, projectId: x.target.value })}>{d.projects.map((p) => <option key={p.id} value={p.id}>{p.title} · {p.clientName}</option>)}</Select>}</Field>
        <div className="cgrid"><Field label="כמה זמן" hint="למשל 1:30 או 2.5">{(a) => <Input {...a} dir="ltr" value={f.time} onChange={(x) => setF({ ...f, time: x.target.value })} required />}</Field><Field label="תאריך">{(a) => <Input {...a} type="date" dir="ltr" max={d.today} value={f.day} onChange={(x) => setF({ ...f, day: x.target.value })} required />}</Field></div>
        <Field label="על מה עבדת?" optional>{(a) => <Input {...a} value={f.note} onChange={(x) => setF({ ...f, note: x.target.value })} maxLength={500} />}</Field>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </form>
    </Dialog>
  );
}
