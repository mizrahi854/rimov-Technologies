'use client';

import { Plus, Trophy } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { date, dateShort } from '@/lib/crm/format';
import { goalState, METRIC, MONEY_METRIC, PERIOD, spanOf, type Goal, type Goals, type Metric, type Period } from '@/lib/crm/os';
import { agorot, Bars, Meter, num } from '../../_components/os';
import { Button, Dialog, Empty, Field, Input, Select, Textarea, useAction } from '../../_components/ui';
import { markGoal, saveGoal, saveMetric } from '../../os-actions';

const MONTHS = ['ינו', 'פבר', 'מרץ', 'אפר', 'מאי', 'יוני', 'יולי', 'אוג', 'ספט', 'אוק', 'נוב', 'דצמ'];
const STATUS = { done: ['הושג', 'bdg--ok'], missed: ['לא הושג', 'bdg--line'], future: ['עוד לא התחיל', 'bdg--line'], ok: ['בקצב', 'bdg--ok'], behind: ['בפיגור', 'bdg--err'] } as const;
const ORDER: Period[] = ['day', 'week', 'month', 'quarter'];
const SECTION: Record<Period, string> = { day: 'היום', week: 'השבוע', month: 'יעדים חודשיים', quarter: 'יעדים רבעוניים', year: 'יעדי השנה' };

export function GoalsView({ data: d }: { data: Goals }) {
  const router = useRouter();
  const [edit, setEdit] = useState<Goal | 'new' | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [insta, setInsta] = useState(false);
  const live = d.goals.filter((g) => !g.archivedAt);
  const year = live.filter((g) => g.period === 'year');
  const monthly = live.filter((g) => g.period === 'month' && g.metric === 'income');
  const rest = live.filter((g) => g.period !== 'year' && !monthly.includes(g));
  const won = live.filter((g) => g.achievedAt).sort((a, b) => b.achievedAt!.localeCompare(a.achievedAt!));
  const behind = live.filter((g) => g.startsOn <= d.today && g.endsOn >= d.today && goalState(g, d.today).status === 'behind');
  const picked = d.goals.find((g) => g.id === open);
  const nowMonth = d.today.slice(0, 4) === String(d.year) ? d.today.slice(5, 7) : '12';
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>יעדים {d.year}</h1></div>
        <div className="page-head__end">{d.years.length > 1 ? <Select aria-label="שנה" value={d.year} onChange={(e) => router.replace(`/crm/goals?year=${e.target.value}`)} style={{ width: 120 }}>{d.years.map((y) => <option key={y}>{y}</option>)}</Select> : null}
          <Button onClick={() => setInsta(true)}>עדכון עוקבים</Button><Button variant="primary" onClick={() => setEdit('new')}><Plus aria-hidden />יעד חדש</Button></div></div>
      {behind.length ? <div className="alert alert--warn" style={{ marginBottom: 16 }}><div><b>{behind.length === 1 ? 'יעד אחד בפיגור' : `${behind.length} יעדים בפיגור`}:</b> {behind.map((g) => g.title).join(' · ')}</div></div> : null}
      {!live.length ? <div className="card"><Empty center title="עוד אין יעדים לשנה הזאת" action={<Button variant="primary" onClick={() => setEdit('new')}>יעד ראשון</Button>} /></div> : null}
      {year.length ? <div className="gl">{year.map((g) => <Card key={g.id} g={g} today={d.today} onOpen={() => setOpen(g.id)} />)}</div> : null}
      {monthly.length ? <section className="card card--pad os-sec"><h2 className="h3">הכנסות לפי חודש</h2><Bars name="הכנסות מול יעד בכל חודש" unit="ils" at={nowMonth} items={MONTHS.map((m, i) => { const k = String(i + 1).padStart(2, '0'); return { key: k, label: m, full: m, value: d.income[i] ?? 0, target: monthly.find((g) => g.startsOn.slice(5, 7) === k)?.target ?? null }; })} />
        <p className="small muted" style={{ marginTop: 10 }}>העמודה היא כסף שהתקבל. הקו הוא היעד. <button type="button" className="link" style={{ border: 0, background: 'none', font: 'inherit', cursor: 'pointer', padding: 0 }} onClick={() => setOpen((monthly.find((g) => g.startsOn.slice(5, 7) === nowMonth) ?? monthly[0]!).id)}>עריכת היעד של החודש</button></p></section> : null}
      {ORDER.map((p) => { const l = rest.filter((g) => g.period === p); return l.length ? <section key={p} className="os-sec"><h2>{SECTION[p]}</h2><div className="gl">{l.map((g) => <Card key={g.id} g={g} today={d.today} onOpen={() => setOpen(g.id)} />)}</div></section> : null; })}
      {d.instagram.length > 1 ? <section className="card card--pad os-sec"><h2 className="h3">עוקבים באינסטגרם</h2><Bars name="עוקבים לפי תאריך" items={d.instagram.slice(-24).map((x) => ({ key: x.day, label: dateShort(x.day), full: date(x.day), value: x.value }))} /></section> : null}
      {won.length ? <section className="os-sec"><h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Trophy size={19} aria-hidden />הישגים</h2><div className="card list">{won.map((g) => <div key={g.id} className="li"><span className="li__main"><span className="li__title">{g.title}</span><span className="li__sub">{num(g.target, g.unit)} · {date(g.achievedAt)}</span></span></div>)}</div></section> : null}
      {d.goals.some((g) => g.archivedAt) ? <details className="os-sec"><summary className="muted" style={{ cursor: 'pointer' }}>יעדים שהוסרו</summary><div className="card list" style={{ marginTop: 10 }}>{d.goals.filter((g) => g.archivedAt).map((g) => <button key={g.id} type="button" className="li" onClick={() => setOpen(g.id)}><span className="li__main li__title">{g.title}</span></button>)}</div></details> : null}
      {picked && !edit ? <GoalDialog g={picked} today={d.today} onClose={() => setOpen(null)} onEdit={() => setEdit(picked)} /> : null}
      {edit ? <EditDialog g={edit === 'new' ? null : edit} today={d.today} year={d.year} onClose={() => { setEdit(null); setOpen(null); }} /> : null}
      {insta ? <Insta today={d.today} last={d.instagram.at(-1)?.value ?? null} onClose={() => setInsta(false)} /> : null}
    </>
  );
}

function Card({ g, today, onOpen }: { g: Goal; today: string; onOpen: () => void }) {
  const s = goalState(g, today), [label, tone] = STATUS[s.status];
  return (
    <button type="button" className="gl__c" onClick={onOpen}>
      <header><span>{g.title}</span><span className={`bdg ${tone}`}>{label}</span></header>
      <div className="gl__v"><b className="num">{num(g.value, g.unit)}</b><span className="muted">מתוך {num(g.target, g.unit)}</span></div>
      <Meter value={s.pct} mark={s.status === 'ok' || s.status === 'behind' ? (s.expected / g.target) * 100 : null} label={`${g.title}: ${s.pct}%`} />
      <div className="gl__f"><span>{s.pct}%</span>{s.left ? <span>נשאר {num(s.left, g.unit)}</span> : null}{s.forecast !== null && s.status !== 'missed' && s.status !== 'done' ? <span>בקצב הזה: {num(s.forecast, g.unit)}</span> : null}{g.metric === 'manual' || g.metric === 'instagram_followers' ? <span>עדכון ידני</span> : null}{g.scope === 'personal' ? <span>אישי</span> : null}</div>
    </button>
  );
}

function GoalDialog({ g, today, onClose, onEdit }: { g: Goal; today: string; onClose: () => void; onEdit: () => void }) {
  const { run, pending, error } = useAction();
  const s = goalState(g, today);
  const [v, setV] = useState('');
  const value = g.unit === 'ils' ? agorot(v) : /^\d{1,9}$/.test(v.trim()) ? Number(v) : null;
  return (
    <Dialog open onClose={onClose} title={g.title} footer={<><Button variant="primary" onClick={onEdit}>עריכה</Button><Button variant="ghost" busy={pending} onClick={async () => { const r = await run(() => saveGoal(g.id, { archived: !g.archivedAt }), { ok: g.archivedAt ? 'היעד חזר' : 'היעד הוסר' }); if (r.ok) onClose(); }}>{g.archivedAt ? 'להחזיר' : 'להסיר'}</Button></>}>
      <div className="stack">
        <div className="gl__v"><b className="num" style={{ fontSize: 34 }}>{num(g.value, g.unit)}</b><span className="muted">מתוך {num(g.target, g.unit)}</span></div><Meter value={s.pct} label={`${s.pct}%`} />
        <p>{PERIOD[g.period]} · {date(g.startsOn)} עד {date(g.endsOn)}{s.daysLeft && s.status !== 'future' ? ` · נשארו ${s.daysLeft} ימים` : ''}</p>
        <p className="muted">{METRIC[g.metric]}{s.status === 'behind' ? `. עד היום היה צריך להיות ${num(s.expected, g.unit)}` : ''}</p>
        {g.series && g.period === 'year' ? <Bars name="לפי חודש" unit={g.unit} at={String(Number(today.slice(5, 7)) - 1)} items={g.series.map((x, i) => ({ key: String(i), label: MONTHS[i]!, full: MONTHS[i]!, value: x }))} /> : null}
        {g.note ? <p className="os-pre">{g.note}</p> : null}
        {g.metric === 'manual' ? <form className="row" onSubmit={async (e) => { e.preventDefault(); if (value === null) return; const r = await run(() => markGoal(g.id, today, value), { ok: 'עודכן' }); if (r.ok) setV(''); }}><Input aria-label="כמה יש עכשיו" inputMode="decimal" dir="ltr" value={v} onChange={(e) => setV(e.target.value)} placeholder="כמה יש עכשיו?" style={{ width: 180 }} /><Button type="submit" busy={pending} disabled={value === null}>עדכון</Button></form> : null}
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

function EditDialog({ g, today, year, onClose }: { g: Goal | null; today: string; year: number; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const base = today.startsWith(String(year)) ? today : `${year}-01-01`;
  const span = spanOf('month', base);
  const [f, setF] = useState({ title: g?.title ?? '', scope: g?.scope ?? 'business', period: g?.period ?? ('month' as Period), from: g?.startsOn ?? span[0], to: g?.endsOn ?? span[1], metric: g?.metric ?? ('manual' as Metric), unit: g?.unit ?? 'count', target: g ? String(g.unit === 'ils' ? g.target / 100 : g.target) : '', note: g?.note ?? '' });
  const set = (v: Partial<typeof f>) => setF((x) => ({ ...x, ...v }));
  const unit = f.metric === 'manual' ? f.unit : MONEY_METRIC.includes(f.metric) ? 'ils' : 'count';
  const target = unit === 'ils' ? agorot(f.target) : /^\d{1,9}$/.test(f.target.trim()) ? Number(f.target) : null;
  return (
    <Dialog open wide onClose={onClose} title={g ? 'עריכת יעד' : 'יעד חדש'} footer={<><Button variant="primary" type="submit" form="goal" busy={pending} disabled={!f.title.trim() || !target || f.to < f.from}>שמירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <form id="goal" className="cform" onSubmit={async (e) => { e.preventDefault(); if (!target) return; const r = await run(() => saveGoal(g?.id ?? null, { title: f.title, scope: f.scope, period: f.period, startsOn: f.from, endsOn: f.to, metric: f.metric, unit, ...(g && target === g.target ? {} : { target }), note: f.note }), { ok: 'היעד נשמר' }); if (r.ok) onClose(); }}>
        <Field label="מה היעד?">{(a) => <Input {...a} value={f.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} required />}</Field>
        <div className="cgrid">
          <Field label="איך מודדים?" hint={f.metric === 'manual' ? 'תעדכנו לבד כמה יש' : f.metric === 'instagram_followers' ? 'מתעדכן ממספרים שתזינו' : 'מתעדכן לבד מהמערכת'}>{(a) => <Select {...a} value={f.metric} onChange={(e) => set({ metric: e.target.value as Metric })}>{Object.entries(METRIC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
          <Field label={unit === 'ils' ? 'סכום בשקלים' : 'כמה?'}>{(a) => <Input {...a} inputMode="decimal" dir="ltr" value={f.target} onChange={(e) => set({ target: e.target.value })} required />}</Field>
          {f.metric === 'manual' ? <Field label="יחידה">{(a) => <Select {...a} value={f.unit} onChange={(e) => set({ unit: e.target.value as 'ils' | 'count' })}><option value="count">מספר</option><option value="ils">שקלים</option></Select>}</Field> : null}
          <Field label="תקופה">{(a) => <Select {...a} value={f.period} onChange={(e) => { const p = e.target.value as Period, [from, to] = spanOf(p, f.from > base || g ? f.from : base); set({ period: p, from, to }); }}>{Object.entries(PERIOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
          <Field label="מתאריך">{(a) => <Input {...a} type="date" dir="ltr" value={f.from} onChange={(e) => { if (e.target.value) { const [from, to] = spanOf(f.period, e.target.value); set({ from, to }); } }} required />}</Field>
          <Field label="עד תאריך">{(a) => <Input {...a} type="date" dir="ltr" value={f.to} min={f.from} onChange={(e) => set({ to: e.target.value })} required />}</Field>
          <Field label="סוג">{(a) => <Select {...a} value={f.scope} onChange={(e) => set({ scope: e.target.value as 'business' | 'personal' })}><option value="business">עסקי</option><option value="personal">אישי</option></Select>}</Field>
        </div>
        <Field label="הערה" optional>{(a) => <Textarea {...a} rows={2} value={f.note} onChange={(e) => set({ note: e.target.value })} maxLength={1000} />}</Field>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </form>
    </Dialog>
  );
}

export function Insta({ today, last, onClose }: { today: string; last: number | null; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [v, setV] = useState(''); const [day, setDay] = useState(today);
  return <Dialog open onClose={onClose} title="עוקבים באינסטגרם" footer={<Button variant="primary" busy={pending} disabled={!/^\d{1,8}$/.test(v)} onClick={async () => { const r = await run(() => saveMetric('instagram_followers', day, Number(v)), { ok: 'עודכן' }); if (r.ok) onClose(); }}>שמירה</Button>}>
    <div className="cform"><p className="muted">אינסטגרם לא מחובר, אז מזינים את המספר ביד.{last !== null ? ` אחרון: ${last.toLocaleString('he-IL')}` : ''}</p><div className="cgrid"><Field label="כמה עוקבים?">{(a) => <Input {...a} inputMode="numeric" dir="ltr" value={v} onChange={(e) => setV(e.target.value.trim())} />}</Field><Field label="תאריך">{(a) => <Input {...a} type="date" dir="ltr" max={today} value={day} onChange={(e) => setDay(e.target.value)} />}</Field></div>{error ? <p className="cf__err" role="alert">{error}</p> : null}</div>
  </Dialog>;
}
