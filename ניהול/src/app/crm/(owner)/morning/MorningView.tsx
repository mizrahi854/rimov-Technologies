'use client';

import { AlarmClock, ArrowLeft, Check, ChevronLeft, Clapperboard, Lightbulb, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { Morning, ReelIdea } from '@/lib/crm/morning';
import { setMorning } from '../../actions';
import { DoneCircle } from '../../_components/bits';
import { Button, Dialog, Field, Input, useAction } from '../../_components/ui';

export interface MorningRow { id: string; kind: 'task' | 'reminder' | 'lead' | 'look'; title: string; sub: string; late: boolean; href: string }

/** The whole morning on one page: post a story, film a reel, and what is open. */
export function MorningView({ morning: m, idea, day, tasks, leads, look }: { morning: Morning; idea: ReelIdea; day: string; tasks: MorningRow[]; leads: MorningRow[]; look: MorningRow[] }) {
  const { run, pending } = useAction();
  const [clock, setClock] = useState(false);
  return (
    <div className="today morn">
      <header className="morn__h">
        <div><h1>בוקר טוב</h1><p>{day}</p></div>
        <Button onClick={() => setClock(true)}><AlarmClock aria-hidden />{m.enabled ? <>תזכורת ב־<bdi dir="ltr">{m.at}</bdi></> : 'התזכורת כבויה'}</Button>
      </header>

      <div className="morn__two">
        <section className="td" data-done={m.story} aria-labelledby="morn-story">
          <span className="morn__i" aria-hidden><Clapperboard /></span>
          <h2 id="morn-story">סטורי להיום</h2>
          <p>לבחור סרטון או תמונה, להוסיף משפט ולהעלות.</p>
          <div className="morn__a">
            <Link className="cb cb--primary" href="/marketing/story">ליצירת סטורי<ArrowLeft aria-hidden /></Link>
            <Button disabled={pending} aria-pressed={m.story} onClick={() => run(() => setMorning({ story: !m.story }))}><Check aria-hidden />{m.story ? 'עלה היום' : 'העליתי'}</Button>
          </div>
        </section>
        <section className="td" data-done={m.reel} aria-labelledby="morn-reel">
          <span className="morn__i" aria-hidden><Lightbulb /></span>
          <h2 id="morn-reel"><small>רעיון לרילס</small>{idea.hook}</h2>
          <p>{idea.how}</p>
          <div className="morn__a">
            <Button disabled={pending} onClick={() => run(() => setMorning({ next: true }))}><RefreshCw aria-hidden />רעיון אחר</Button>
            <Button disabled={pending} aria-pressed={m.reel} onClick={() => run(() => setMorning({ reel: !m.reel }))}><Check aria-hidden />{m.reel ? 'צולם' : 'צילמתי'}</Button>
          </div>
        </section>
      </div>

      <List title="משימות פתוחות" rows={tasks} all="/crm/tasks" none="אין משימות פתוחות." />
      {leads.length ? <List title="לחזור אליהם היום" rows={leads} all="/crm/leads" /> : null}
      {look.length ? <List title="כדאי לבדוק" rows={look} /> : null}
      {clock ? <Clock m={m} onClose={() => setClock(false)} /> : null}
    </div>
  );
}

const SHOW = 6;
function List({ title, rows, all, none }: { title: string; rows: MorningRow[]; all?: string; none?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="td morn__list" aria-label={title}>
      <div className="td__h"><h2>{title}{rows.length ? <b>{rows.length}</b> : null}</h2>{all ? <Link className="td__all" href={all}>לכולן<ArrowLeft size={16} aria-hidden /></Link> : null}</div>
      {rows.length ? <ul>{(open ? rows : rows.slice(0, SHOW)).map((x) => (
        <li key={x.kind + x.id}>
          {x.kind === 'task' || x.kind === 'reminder' ? <DoneCircle id={x.id} kind={x.kind} title={x.title} /> : null}
          <Link href={x.href}><span><b>{x.title}</b><small data-late={x.late}>{x.sub}</small></span><ChevronLeft size={18} aria-hidden /></Link>
        </li>))}</ul> : <p className="td__none">{none}</p>}
      {rows.length > SHOW ? <button type="button" className="morn__more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'פחות' : `עוד ${rows.length - SHOW}`}</button> : null}
    </section>
  );
}

function Clock({ m, onClose }: { m: Morning; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [at, setAt] = useState(m.at);
  const [on, setOn] = useState(m.enabled);
  return (
    <Dialog open onClose={onClose} title="מתי להזכיר לי" footer={<Button variant="primary" busy={pending} disabled={!at} onClick={() => run(() => setMorning({ at, enabled: on }), { ok: 'נשמר', onOk: onClose })}>שמירה</Button>}>
      <div className="stack">
        <Field label="שעה" hint="כל יום, לפי שעון ישראל">{(ids) => <Input {...ids} type="time" value={at} disabled={!on} onChange={(e) => setAt(e.target.value)} />}</Field>
        <label className="morn__on"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />לשלוח לי תזכורת לטלפון</label>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
