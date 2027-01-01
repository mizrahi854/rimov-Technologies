'use client';

import { ChevronLeft, ChevronRight, Plus, RefreshCw, Smartphone, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition, type CSSProperties } from 'react';
import { BASE_PATH } from '@/config/base-path';
import { fromLocalInput, ils, relDay, toLocalInput } from '@/lib/crm/format';
import { addDays, addMonths, CATEGORY, monthGrid, on, REMIND, REPEAT, weekOf, type CalCategory, type Calendar, type CalItem, type Repeat } from '@/lib/crm/os';
import { CopyButton } from '../../_components/os';
import { Button, Dialog, Empty, Field, Input, Select, Tabs, Textarea, useAction } from '../../_components/ui';
import { deleteEvent, moveItem, saveEvent, setFeed } from '../../os-actions';

export type View = 'day' | 'week' | 'month' | 'year' | 'list';
const DOW = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const fmt = (day: string, o: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString('he-IL', { timeZone: 'UTC', ...o });
const long = (day: string) => fmt(day, { weekday: 'long', day: 'numeric', month: 'long' });
const tint = (c: CalCategory) => ({ '--k': CATEGORY[c].color }) as CSSProperties;

export function CalendarView({ data, view, day, add }: { data: Calendar; view: View; day: string; add: boolean }) {
  const router = useRouter();
  const { run } = useAction();
  const [loading, start] = useTransition();
  const [off, setOff] = useState<CalCategory[]>([]);
  const [open, setOpen] = useState<CalItem | null>(null);
  const [form, setForm] = useState<{ day: string; item?: CalItem } | null>(add ? { day } : null);
  const [feed, setFeedOpen] = useState(false);
  const [drag, setDrag] = useState<CalItem | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const go = (v: View, d: string) => start(() => router.replace(`/crm/calendar?view=${v}&day=${d}`, { scroll: false }));
  const step = (n: number) => go(view, view === 'day' ? addDays(day, n) : view === 'week' ? addDays(day, 7 * n) : view === 'month' ? addMonths(day, n) : view === 'year' ? addMonths(day, 12 * n) : addDays(day, 30 * n));
  const items = data.items.filter((i) => !off.includes(i.category));
  const used = (Object.keys(CATEGORY) as CalCategory[]).filter((c) => off.includes(c) || data.items.some((i) => i.category === c));
  const title = view === 'day' ? long(day) : view === 'year' ? day.slice(0, 4) : view === 'month' ? fmt(day, { month: 'long', year: 'numeric' }) : view === 'week' ? `${fmt(weekOf(day)[0]!, { day: 'numeric', month: 'short' })} עד ${fmt(weekOf(day)[6]!, { day: 'numeric', month: 'short' })}` : `60 הימים מ־${fmt(day, { day: 'numeric', month: 'long' })}`;

  const chip = (i: CalItem, d: string) => (
    <button key={i.key} type="button" className="cal__i" style={tint(i.category)} data-done={i.done} draggable={i.movable} onDragStart={() => setDrag(i)} onDragEnd={() => { setDrag(null); setOver(null); }} onClick={(e) => { e.stopPropagation(); setOpen(i); }}>
      <span className="os-dot" aria-hidden /><span>{i.time && i.day === d ? <span className="num">{i.time} </span> : null}{i.title}</span>
    </button>);
  const cell = (d: string) => ({ 'data-today': d === data.today, 'data-over': over === d, onDragOver: (e: React.DragEvent) => { if (drag) { e.preventDefault(); setOver(d); } }, onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(null); const i = drag; setDrag(null); if (i && i.day !== d) void run(() => moveItem(i.source, i.id, i.day, d), { ok: `הועבר ל${long(d)}` }); } });
  const rows = (list: CalItem[], d?: string) => list.map((i) => (
    <button key={i.key} type="button" className="li" style={tint(i.category)} onClick={() => setOpen(i)}>
      <span className="os-dot" aria-hidden /><span className="li__main"><span className="li__title os-wrap" style={i.done ? { textDecoration: 'line-through', opacity: .6 } : undefined}>{i.title}</span><span className="li__sub">{i.time && (!d || i.day === d) ? <><span className="num">{i.time}</span> · </> : ''}{CATEGORY[i.category].label}{i.clientName ? ` · ${i.clientName}` : ''}</span></span>
      {i.amountAgorot ? <span className="num">{ils(i.amountAgorot)}</span> : null}
    </button>));

  return (
    <div aria-busy={loading}>
      <div className="page-head"><div className="page-head__text"><h1>יומן</h1></div>
        <div className="page-head__end"><Button onClick={() => setFeedOpen(true)}><Smartphone aria-hidden />חיבור ליומן בטלפון</Button><Button variant="primary" onClick={() => setForm({ day: view === 'month' && day.slice(0, 7) === data.today.slice(0, 7) ? data.today : day })}><Plus aria-hidden />אירוע חדש</Button></div></div>
      <div className="os-bar">
        <Button icon size="sm" aria-label="הקודם" onClick={() => step(-1)}><ChevronRight aria-hidden /></Button><Button icon size="sm" aria-label="הבא" onClick={() => step(1)}><ChevronLeft aria-hidden /></Button>
        <h2 aria-live="polite">{title}</h2><Button size="sm" variant="ghost" onClick={() => go(view, data.today)}>היום</Button>
        <span className="end"><Tabs label="תצוגה" value={view} onChange={(v) => go(v, day)} items={[{ value: 'day', label: 'יום' }, { value: 'week', label: 'שבוע' }, { value: 'month', label: 'חודש' }, { value: 'year', label: 'שנה' }, { value: 'list', label: 'הקרובים' }]} /></span>
      </div>
      {used.length > 1 ? <div className="os-chips" role="group" aria-label="מה להציג">{used.map((c) => <button key={c} type="button" className="os-chip" style={tint(c)} aria-pressed={!off.includes(c)} onClick={() => setOff((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c]))}><span className="os-dot" aria-hidden />{CATEGORY[c].label}</button>)}</div> : null}

      {view === 'month' ? <>
        <div className="cal cal--month"><div className="cal__dow" aria-hidden>{DOW.map((d) => <span key={d}>{d}</span>)}</div>
          {monthGrid(day).map((w) => <div key={w[0]} className="cal__week">{w.map((d) => { const l = on(items, d); return (
            <div key={d} className="cal__day" data-out={d.slice(0, 7) !== day.slice(0, 7)} data-pick={d === day} {...cell(d)} onClick={() => { if (window.matchMedia('(max-width: 800px)').matches) go('month', d); }}>
              <button type="button" className="cal__n num" aria-label={`${long(d)}, ${l.length} אירועים`} onClick={(e) => { if (!window.matchMedia('(max-width: 800px)').matches) { e.stopPropagation(); go('day', d); } }}>{Number(d.slice(8))}</button>
              {l.slice(0, 3).map((i) => chip(i, d))}{l.length > 3 ? <button type="button" className="cal__more" onClick={(e) => { e.stopPropagation(); go('day', d); }}>עוד {l.length - 3}</button> : null}
              <span className="cal__dots" aria-hidden>{[...new Set(l.map((i) => i.category))].slice(0, 4).map((c) => <i key={c} style={{ background: CATEGORY[c].color }} />)}</span>
            </div>); })}</div>)}</div>
        <section className="card phone-only cal__list" style={{ marginTop: 12 }}><h3>{long(day)}</h3>{on(items, day).length ? <div className="list">{rows(on(items, day), day)}</div> : <p className="muted" style={{ padding: '0 20px 18px' }}>אין כלום ביום הזה</p>}</section>
      </> : view === 'week' ? <div className="cal cal__cols">{weekOf(day).map((d, n) => <div key={d} className="cal__day" {...cell(d)}><button type="button" className="cal__n num" style={{ paddingInline: 10, whiteSpace: 'nowrap' }} aria-label={long(d)} onClick={() => go('day', d)}>{DOW[n]} {Number(d.slice(8))}</button>{on(items, d).map((i) => chip(i, d))}</div>)}</div>
      : view === 'year' ? <div className="cal__year">{Array.from({ length: 12 }, (_, m) => { const f = `${day.slice(0, 4)}-${String(m + 1).padStart(2, '0')}-01`; return (
        <section key={f} className="cal__mini"><h3><button type="button" onClick={() => go('month', f)}>{fmt(f, { month: 'long' })}</button></h3><div>{monthGrid(f).flat().map((d) => d.slice(0, 7) !== f.slice(0, 7) ? <span key={d} /> : <button key={d} type="button" className="num" data-today={d === data.today} style={{ '--n': Math.min(5, on(items, d).length) } as CSSProperties} aria-label={`${long(d)}, ${on(items, d).length} אירועים`} onClick={() => go('day', d)}>{Number(d.slice(8))}</button>)}</div></section>); })}</div>
      : <div className="card cal__list">{(() => {
          const days = view === 'day' ? [day] : [...new Set(items.map((i) => (i.day < day ? day : i.day)))].sort();
          const any = days.some((d) => on(items, d).length);
          return any ? days.map((d) => <section key={d}>{view === 'list' ? <h3>{long(d)}{relDay(d) ? ` · ${relDay(d)}` : ''}</h3> : null}<div className="list">{rows(view === 'list' ? items.filter((i) => (i.day < day ? day : i.day) === d) : on(items, d), d)}</div></section>)
            : <Empty title={view === 'day' ? 'היום הזה פנוי' : 'אין אירועים קרובים'} action={<Button onClick={() => setForm({ day })}><Plus aria-hidden />אירוע חדש</Button>} />; })()}</div>}

      {open ? <ItemDialog key={open.key} i={open} onClose={() => setOpen(null)} onEdit={() => { setForm({ day: open.day, item: open }); setOpen(null); }} /> : null}
      {form ? <EventDialog day={form.day} item={form.item} data={data} onClose={() => setForm(null)} /> : null}
      {feed ? <FeedDialog token={data.feed} onClose={() => setFeedOpen(false)} /> : null}
    </div>
  );
}

function ItemDialog({ i, onClose, onEdit }: { i: CalItem; onClose: () => void; onEdit: () => void }) {
  const { run, pending, error } = useAction();
  const [to, setTo] = useState(i.day);
  const [sure, setSure] = useState(false);
  const series = i.event && i.event.repeat !== 'none';
  const del = async (day: string | null) => { const r = await run(() => deleteEvent(i.id, day), { ok: 'נמחק' }); if (r.ok) onClose(); };
  return (
    <Dialog open onClose={onClose} title={i.title} footer={i.source === 'event' ? <><Button variant="primary" onClick={onEdit}>עריכה</Button><Button variant="danger" disabled={pending} onClick={() => setSure(true)}><Trash2 aria-hidden />מחיקה</Button></> : <Link className="cb cb--primary" href={i.path}>לפתוח</Link>}>
      <div className="stack">
        <p style={tint(i.category)}><span className="os-dot" style={{ display: 'inline-block', marginInlineEnd: 8 }} aria-hidden />{CATEGORY[i.category].label} · {long(i.day)}{i.time ? <> · <span className="num">{i.time}</span></> : null}{series ? ` · ${REPEAT[i.event!.repeat]}` : ''}</p>
        {i.clientName ? <p>{i.clientName}</p> : null}{i.amountAgorot ? <p className="num">{ils(i.amountAgorot)}</p> : null}{i.event?.place ? <p>{i.event.place}</p> : null}{i.note ? <p className="os-pre">{i.note}</p> : null}
        {i.movable && !i.done ? <form className="row" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => moveItem(i.source, i.id, i.day, to), { ok: 'התאריך עודכן' }); if (r.ok) onClose(); }}>
          <Input type="date" aria-label="תאריך חדש" value={to} onChange={(e) => setTo(e.target.value)} dir="ltr" required style={{ width: 180 }} /><Button type="submit" busy={pending} disabled={to === i.day}>להעביר לתאריך הזה</Button></form> : null}
        {sure ? <div className="row" role="group" aria-label="מחיקה">{series ? <><Button variant="danger" busy={pending} onClick={() => del(i.day)}>רק את היום הזה</Button><Button variant="danger" disabled={pending} onClick={() => del(null)}>את כל הסדרה</Button></> : <Button variant="danger" busy={pending} onClick={() => del(null)}>כן, למחוק</Button>}<Button disabled={pending} onClick={() => setSure(false)}>ביטול</Button></div> : null}
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

function EventDialog({ day, item, data, onClose }: { day: string; item?: CalItem; data: Calendar; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const e0 = item?.event;
  const a = e0 ? toLocalInput(e0.starts_at) : `${day}T10:00`, z = e0?.ends_at ? toLocalInput(e0.ends_at) : '';
  const [f, setF] = useState({ title: e0?.title ?? '', category: e0?.category ?? ('meeting' as CalCategory), day: a.slice(0, 10), time: a.slice(11), endDay: z ? z.slice(0, 10) : a.slice(0, 10), endTime: z ? z.slice(11) : '', allDay: e0?.all_day ?? false, place: e0?.place ?? '', note: e0?.note ?? '',
    clientId: e0?.client_id ?? '', projectId: e0?.project_id ?? '', repeat: e0?.repeat ?? ('none' as Repeat), until: e0?.repeat_until ?? '', remind: e0?.remind ?? [60], custom: '' });
  const set = (v: Partial<typeof f>) => setF((x) => ({ ...x, ...v }));
  const starts = fromLocalInput(`${f.day}T${f.allDay ? '00:00' : f.time}`);
  const ends = f.allDay ? (f.endDay > f.day ? fromLocalInput(`${f.endDay}T00:00`) : null) : f.endTime ? fromLocalInput(`${f.endDay < f.day ? f.day : f.endDay}T${f.endTime}`) : null;
  const bad = !!(starts && ends && ends <= starts);
  const extra = f.remind.filter((m) => !REMIND.some(([x]) => x === m));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!starts || bad) return;
    const r = await run(() => saveEvent(item?.id ?? null, { title: f.title, category: f.category, startsAt: starts, endsAt: ends ?? '', allDay: f.allDay, place: f.place, note: f.note, clientId: f.clientId, projectId: f.projectId, repeat: f.repeat, repeatUntil: f.repeat === 'none' ? '' : f.until, remind: f.remind }), { ok: 'נשמר ביומן' });
    if (r.ok) onClose();
  };
  return (
    <Dialog open wide onClose={onClose} title={item ? 'עריכת אירוע' : 'אירוע חדש'} footer={<><Button variant="primary" type="submit" form="event" busy={pending} disabled={!f.title.trim() || !starts || bad}>שמירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <form id="event" className="cform" onSubmit={submit}>
        {e0 && e0.repeat !== 'none' ? <p className="small muted">השינוי חל על כל הסדרה. להזזת יום אחד, גררו אותו בלוח או בחרו לו תאריך חדש.</p> : null}
        <Field label="מה קורה?">{(x) => <Input {...x} value={f.title} onChange={(e) => set({ title: e.target.value })} maxLength={160} required />}</Field>
        <fieldset className="opts"><legend>סוג</legend><div>{(Object.keys(CATEGORY) as CalCategory[]).map((c) => <button key={c} type="button" aria-pressed={f.category === c} onClick={() => set({ category: c })}><span className="os-dot" style={{ ...tint(c), display: 'inline-block', marginInlineEnd: 6 }} aria-hidden />{CATEGORY[c].label}</button>)}</div></fieldset>
        <label className="cc"><input type="checkbox" checked={f.allDay} onChange={(e) => set({ allDay: e.target.checked })} />כל היום</label>
        <div className="cgrid">
          <Field label="תאריך">{(x) => <Input {...x} type="date" dir="ltr" required value={f.day} onChange={(e) => set({ day: e.target.value, endDay: f.endDay < e.target.value || f.endDay === f.day ? e.target.value : f.endDay })} />}</Field>
          {f.allDay ? <Field label="עד תאריך">{(x) => <Input {...x} type="date" dir="ltr" value={f.endDay} min={f.day} onChange={(e) => set({ endDay: e.target.value })} />}</Field> : <Field label="משעה">{(x) => <Input {...x} type="time" dir="ltr" required value={f.time} onChange={(e) => set({ time: e.target.value })} />}</Field>}
          {!f.allDay ? <Field label="עד שעה" optional error={bad ? 'הסיום לפני ההתחלה' : null}>{(x) => <Input {...x} type="time" dir="ltr" value={f.endTime} onChange={(e) => set({ endTime: e.target.value })} />}</Field> : null}
          <Field label="חוזר">{(x) => <Select {...x} value={f.repeat} onChange={(e) => set({ repeat: e.target.value as Repeat })}>{Object.entries(REPEAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
          {f.repeat !== 'none' ? <Field label="עד מתי" optional>{(x) => <Input {...x} type="date" dir="ltr" value={f.until} min={f.day} onChange={(e) => set({ until: e.target.value })} />}</Field> : null}
          <Field label="לקוח" optional>{(x) => <Select {...x} value={f.clientId} onChange={(e) => set({ clientId: e.target.value, projectId: '' })}><option value="">בלי</option>{data.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
          <Field label="פרויקט" optional>{(x) => <Select {...x} value={f.projectId} onChange={(e) => set({ projectId: e.target.value, clientId: data.projects.find((p) => p.id === e.target.value)?.clientId ?? f.clientId })}><option value="">בלי</option>{data.projects.filter((p) => !f.clientId || p.clientId === f.clientId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}</Field>
          <Field label="איפה" optional>{(x) => <Input {...x} value={f.place} onChange={(e) => set({ place: e.target.value })} maxLength={200} />}</Field>
        </div>
        <fieldset className="opts"><legend>להזכיר לי</legend><div>{REMIND.map(([m, l]) => <button key={m} type="button" aria-pressed={f.remind.includes(m)} onClick={() => set({ remind: f.remind.includes(m) ? f.remind.filter((x) => x !== m) : [...f.remind, m] })}>{l}</button>)}
          {extra.map((m) => <button key={m} type="button" aria-pressed onClick={() => set({ remind: f.remind.filter((x) => x !== m) })}>{m % 1440 === 0 ? `${m / 1440} ימים לפני` : m % 60 === 0 ? `${m / 60} שעות לפני` : `${m} דקות לפני`}</button>)}</div>
          <div className="row" style={{ marginTop: 8 }}><Input aria-label="כמה שעות לפני" type="number" min={1} max={720} value={f.custom} onChange={(e) => set({ custom: e.target.value })} placeholder="שעות לפני" style={{ width: 130 }} /><Button size="sm" disabled={!(Number(f.custom) >= 1 && Number(f.custom) <= 720)} onClick={() => set({ remind: [...new Set([...f.remind, Math.round(Number(f.custom) * 60)])], custom: '' })}>הוספה</Button></div></fieldset>
        <Field label="הערה" optional>{(x) => <Textarea {...x} rows={2} value={f.note} onChange={(e) => set({ note: e.target.value })} maxLength={2000} />}</Field>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </form>
    </Dialog>
  );
}

function FeedDialog({ token, onClose }: { token: string | null; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const url = token ? `${window.location.origin}${BASE_PATH}/api/site/calendar/${token}.ics` : '';
  return (
    <Dialog open onClose={onClose} title="חיבור ליומן בטלפון">
      <div className="stack">
        {token ? <>
          <p>היומן מתעדכן לבד. גוגל מרענן פעם בכמה שעות, אייפון בערך כל שעה.</p>
          <div className="row"><a className="cb cb--primary" href={url.replace(/^https?:/, 'webcal:')}>ליומן של אייפון או מק</a><a className="cb cb--line" href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(url.replace(/^https?:/, 'webcal:'))}`} target="_blank" rel="noopener noreferrer">ל־Google Calendar</a><CopyButton text={url}>העתקת הכתובת</CopyButton></div>
          <p className="small muted">הכתובת פרטית. מי שיש לו אותה רואה את שמות האירועים, בלי סכומים והערות. שינויים עושים כאן, לא ביומן של גוגל.</p>
          <div className="row"><Button size="sm" busy={pending} onClick={() => run(() => setFeed(true), { ok: 'יש כתובת חדשה. הישנה כבר לא עובדת' })}><RefreshCw aria-hidden />החלפת כתובת</Button><Button size="sm" variant="danger" disabled={pending} onClick={() => run(() => setFeed(false), { ok: 'החיבור נותק' })}>ניתוק</Button></div>
        </> : <><p>תקבלו כתובת פרטית שמציגה את היומן הזה בתוך Google Calendar או ביומן של האייפון.</p><Button variant="primary" busy={pending} onClick={() => run(() => setFeed(true))}>יצירת כתובת</Button></>}
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
