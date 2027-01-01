'use client';

import { ExternalLink, ListPlus, Pencil, Play, Plus, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { dateShort } from '@/lib/crm/format';
import { hm, parseMinutes } from '@/lib/crm/os';
import type { ProjectDetail } from '@/lib/crm/types';
import { Meter } from '../../../_components/os';
import { Button, Dialog, Field, Input, useAction } from '../../../_components/ui';
import { runTemplate, saveProjectExtra, startTimer } from '../../../os-actions';

/** Dates, links, hours and the checks before delivery. */
export function ProjectExtras({ p, minutes }: { p: ProjectDetail; minutes: number }) {
  const { run, pending } = useAction();
  const [edit, setEdit] = useState(false);
  const [label, setLabel] = useState('');
  const hand = p.handover ?? [], done = hand.filter((h) => h.doneAt).length;
  const setHand = (next: typeof hand) => run(() => saveProjectExtra(p.id, { handover: next }));
  const pct = Math.round((p.stagesDone / Math.max(1, p.stageCount)) * 100), closed = p.status === 'done' || p.status === 'cancelled';
  return (
    <>
      <section className="card card--pad stack" style={{ gap: 12 }}>
        <div className="between"><h2 className="h3">{pct}% הושלמו</h2><Button size="sm" variant="ghost" onClick={() => setEdit(true)}><Pencil aria-hidden />עריכה</Button></div>
        <Meter value={pct} label={`${pct}% מהשלבים הושלמו`} />
        <p className="small">{p.startsOn ? `התחלה ${dateShort(p.startsOn)}` : 'בלי תאריך התחלה'} · {p.dueOn ? `מסירה ${dateShort(p.dueOn)}` : 'בלי תאריך מסירה'} · {p.tasksDone}/{p.tasksTotal} משימות</p>
        <p className="small">שעות: <b className="num">{hm(minutes)}</b>{p.plannedMinutes ? <span className={minutes > p.plannedMinutes ? 'os-err' : 'muted'}> מתוך {hm(p.plannedMinutes)}{minutes > p.plannedMinutes ? ', עבר את התכנון' : ''}</span> : null}</p>
        <div className="row">
          {p.demoUrl ? <a className="cb cb--line cb--sm" href={p.demoUrl} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />הדמו</a> : null}{p.liveUrl ? <a className="cb cb--line cb--sm" href={p.liveUrl} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />האתר החי</a> : null}
          {!closed ? <Button size="sm" disabled={pending} onClick={() => run(() => startTimer(p.id), { ok: 'הטיימר רץ' })}><Play aria-hidden />למדוד זמן</Button> : null}<Link className="link small" href={`/crm/time?project=${p.id}`}>כל השעות</Link>
        </div>
        {!closed && !p.tasksTotal ? <Button size="sm" busy={pending} onClick={() => run(() => runTemplate(p.id), { ok: 'המשימות נוספו' })}><ListPlus aria-hidden />להוסיף משימות מהתבנית</Button> : null}
      </section>
      <section className="card card--pad">
        <div className="between"><h2 className="h3">לפני מסירה</h2>{hand.length ? <span className="small muted">{done}/{hand.length}</span> : null}</div>
        {hand.map((h, i) => <label key={`${i}${h.label}`} className="ck" data-on={!!h.doneAt}><input type="checkbox" checked={!!h.doneAt} disabled={pending} onChange={() => setHand(hand.map((x, n) => (n === i ? { ...x, doneAt: x.doneAt ? null : new Date().toISOString() } : x)))} /><span>{h.label}</span><button type="button" className="cb cb--ghost cb--icon cb--sm" aria-label={`הסרת ${h.label}`} disabled={pending} onClick={(e) => { e.preventDefault(); void setHand(hand.filter((_, n) => n !== i)); }}><X aria-hidden /></button></label>)}
        <form className="row" style={{ flexWrap: 'nowrap', marginTop: 8 }} onSubmit={async (e) => { e.preventDefault(); if (!label.trim()) return; const r = await setHand([...hand, { label: label.trim(), doneAt: null }]); if (r.ok) setLabel(''); }}><Input aria-label="בדיקה חדשה" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="מה עוד לבדוק?" maxLength={200} /><Button type="submit" icon aria-label="הוספה" disabled={!label.trim() || pending}><Plus aria-hidden /></Button></form>
      </section>
      {edit ? <EditExtras p={p} onClose={() => setEdit(false)} /> : null}
    </>
  );
}

const good = (u: string) => !u || /^https:\/\/\S+\.\S+$/.test(u);
function EditExtras({ p, onClose }: { p: ProjectDetail; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [f, setF] = useState({ startsOn: p.startsOn ?? '', demoUrl: p.demoUrl ?? '', liveUrl: p.liveUrl ?? '', hours: p.plannedMinutes ? hm(p.plannedMinutes) : '' });
  const min = f.hours ? parseMinutes(f.hours) : null, bad = !!f.hours && !min;
  return (
    <Dialog open onClose={onClose} title="תאריכים, קישורים ושעות" footer={<><Button variant="primary" busy={pending} disabled={bad || !good(f.demoUrl) || !good(f.liveUrl)} onClick={async () => { const r = await run(() => saveProjectExtra(p.id, { startsOn: f.startsOn, demoUrl: f.demoUrl, liveUrl: f.liveUrl, plannedMinutes: min ?? '' }), { ok: 'נשמר' }); if (r.ok) onClose(); }}>שמירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="cform"><div className="cgrid">
        <Field label="תאריך התחלה" optional>{(a) => <Input {...a} type="date" dir="ltr" value={f.startsOn} onChange={(e) => setF({ ...f, startsOn: e.target.value })} />}</Field>
        <Field label="כמה שעות תכננת" optional error={bad ? 'למשל 20 או 12:30' : null}>{(a) => <Input {...a} dir="ltr" value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} />}</Field></div>
        <Field label="קישור לדמו" optional error={good(f.demoUrl) ? null : 'כתובת https מלאה'}>{(a) => <Input {...a} type="url" dir="ltr" value={f.demoUrl} onChange={(e) => setF({ ...f, demoUrl: e.target.value.trim() })} placeholder="https://" />}</Field>
        <Field label="קישור לאתר החי" optional error={good(f.liveUrl) ? null : 'כתובת https מלאה'}>{(a) => <Input {...a} type="url" dir="ltr" value={f.liveUrl} onChange={(e) => setF({ ...f, liveUrl: e.target.value.trim() })} placeholder="https://" />}</Field>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}</div>
    </Dialog>
  );
}
