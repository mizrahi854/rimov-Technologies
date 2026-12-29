'use client';

import { Plus, Target } from 'lucide-react';
import { useState } from 'react';
import { ils, parseIls } from '@/lib/crm/format';
import { CATEGORIES, months, split, summary, yearTotals, years } from '@/lib/crm/money';
import type { Expense, Ledger } from '@/lib/crm/types';
import { setGoal } from '../../actions';
import { Button, Dialog, Field, Input, useAction } from '../../_components/ui';
import './report.css';

const NAMES = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
const money = (n: number) => <bdi dir="ltr">{n < 0 ? '−' : ''}{ils(Math.abs(n))}</bdi>;
type Series = { label: string; tone: string; of: (i: number) => number };

/** Twelve months, one axis, two or three bars each. The line above reads the month under the finger. */
function Chart({ title, series, at, setAt }: { title: string; series: Series[]; at: number; setAt: (i: number) => void }) {
  const max = Math.max(1, ...series.flatMap((s) => NAMES.map((_, i) => s.of(i))));
  return (
    <section className="card card--pad">
      <h3 className="h3">{title}</h3>
      <p className="rp-read" aria-live="polite"><b>{NAMES[at]}</b>{series.map((s) => <span key={s.label}><i className={`rp-key rp--${s.tone}`} />{s.label} {money(s.of(at))}</span>)}</p>
      <div className="rp-chart">
        {NAMES.map((name, i) => (
          <button key={name} type="button" className="rp-m" aria-pressed={i === at} aria-label={`${name}: ${series.map((s) => `${s.label} ${ils(s.of(i))}`).join(', ')}`} onClick={() => setAt(i)} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)}>
            <span className="rp-bars">{series.map((s) => <i key={s.label} className={`rp-b rp--${s.tone}`} style={{ height: `${(s.of(i) / max) * 100}%` }} />)}</span>
            <small>{name}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

function Split({ title, rows }: { title: string; rows: { name: string; total: number }[] }) {
  return (
    <section className="card card--pad">
      <h3 className="h3">{title}</h3>
      {rows.length ? <ul className="rp-v">{rows.slice(0, 7).map((r) => (
        <li key={r.name}><span>{r.name}</span><span className="rp-v__t"><i style={{ width: `${Math.max(0, (r.total / rows[0]!.total) * 100)}%` }} /></span><b className="num">{ils(r.total)}</b></li>
      ))}</ul> : <p className="small muted">אין עדיין הכנסות שהתקבלו.</p>}
    </section>
  );
}

export function DashboardView({ ledger, expenses, onAdd }: { ledger: Ledger; expenses: Expense[]; onAdd: () => void }) {
  const now = Number(ledger.today.slice(0, 4));
  const [year, setYear] = useState(now);
  const [at, setAt] = useState(Number(ledger.today.slice(5, 7)) - 1);
  const [goalOpen, setGoalOpen] = useState(false);
  const s = summary(ledger, expenses), rows = months(ledger, expenses, year), list = years(ledger, expenses);
  const goal = ledger.goalAgorot, done = goal ? Math.round((s.month / goal) * 100) : 0;
  const waiting = expenses.filter((x) => x.status === 'pending').length;
  const foreign = expenses.filter((x) => x.status === 'approved' && x.currency !== 'ILS').length;

  return (
    <div className="stack">
      <dl className="rp-hero">
        <div className="rp-hero__main">
          <dt>התקבל בפועל, מאז ומעולם</dt><dd className="num">{ils(s.total)}</dd>
          <p>{s.undated ? `${s.undated} תשלומים בלי תאריך. כדאי להשלים ב״עסקאות״.` : ' '}</p>
        </div>
        <div><dt>החודש</dt><dd className="num">{ils(s.month)}</dd>
          <p>{s.change === null ? 'אין עם מה להשוות בחודש שעבר' : <><bdi dir="ltr" className={s.change < 0 ? 'rp-down' : 'rp-up'}>{s.change > 0 ? '+' : ''}{s.change}%</bdi> מהחודש הקודם</>}</p></div>
        <div><dt>מתחילת השנה</dt><dd className="num">{ils(s.year)}</dd><p>נשאר אחרי הוצאות {money(s.profitYear)}</p></div>
      </dl>
      <dl className="rp-tiles">
        <div><dt>ממתין לגבייה</dt><dd className="num">{ils(s.waiting)}</dd></div>
        <div><dt>צפוי, עוד לא סוכם</dt><dd className="num">{ils(s.expected)}</dd></div>
        <div><dt>ריטיינרים לחודש</dt><dd className="num">{ils(s.recurring)}</dd></div>
        <div><dt>הוצאות החודש</dt><dd className="num">{ils(s.spentMonth)}</dd></div>
        <div><dt>הוצאות השנה</dt><dd className="num">{ils(s.spentYear)}</dd></div>
        <div><dt>רווח החודש</dt><dd className="num">{money(s.profitMonth)}</dd></div>
      </dl>
      {waiting || foreign ? <p className="small muted">{waiting ? `${waiting} הוצאות ממתינות לאישור ועוד לא נספרות. ` : ''}{foreign ? `${foreign} הוצאות במטבע זר לא נספרות.` : ''}</p> : null}

      <section className="card card--pad rp-goal">
        <div className="between">
          <h3 className="h3">יעד החודש</h3>
          <Button size="sm" variant="line" onClick={() => setGoalOpen(true)}><Target aria-hidden />{goal ? 'שינוי היעד' : 'הגדרת יעד'}</Button>
        </div>
        {goal ? <>
          <p className="rp-goal__n"><b className="num">{done}%</b> <span>{ils(s.month)} מתוך {ils(goal)}{s.month < goal ? ` · חסרים ${ils(goal - s.month)}` : ' · היעד הושג'}</span></p>
          <div className="rp-goal__t" role="progressbar" aria-valuenow={Math.min(100, done)} aria-valuemin={0} aria-valuemax={100} aria-label="התקדמות ליעד החודשי"><i style={{ width: `${Math.min(100, done)}%` }} /></div>
        </> : <p className="small muted">קובעים כמה רוצים להכניס בחודש ורואים כאן את ההתקדמות.</p>}
      </section>

      <div className="between">
        <h2 className="h3">שנת {year}</h2>
        <div className="row">
          {(list.includes(now - 1) ? list : [...list, now - 1]).sort().map((y) => <button key={y} type="button" className={`cb cb--sm ${y === year ? 'cb--line' : 'cb--ghost'}`} aria-pressed={y === year} onClick={() => setYear(y)}>{y}</button>)}
          <Button size="sm" variant="primary" onClick={onAdd}><Plus aria-hidden />עסקה</Button>
        </div>
      </div>
      <Chart title="התקבל מול צפוי" at={at} setAt={setAt} series={[{ label: 'התקבל', tone: 'in', of: (i) => rows[i]!.received }, { label: 'עם מה שסוכם וצפוי', tone: 'soft', of: (i) => rows[i]!.received + rows[i]!.agreed + rows[i]!.expected }]} />
      <Chart title="הכנסות מול הוצאות" at={at} setAt={setAt} series={[{ label: 'הכנסות', tone: 'in', of: (i) => rows[i]!.received }, { label: 'הוצאות', tone: 'out', of: (i) => rows[i]!.out }]} />
      <Chart title={`${year} מול ${year - 1}`} at={at} setAt={setAt} series={[{ label: String(year - 1), tone: 'past', of: (i) => rows[i]!.previous }, { label: String(year), tone: 'in', of: (i) => rows[i]!.received }]} />
      <div className="rp-grid">
        <Split title="לפי תחום" rows={split(ledger, year, (e) => CATEGORIES[e.category])} />
        <Split title="לפי לקוח" rows={split(ledger, year, (e) => e.clientName ?? 'בלי לקוח')} />
        <Split title="לפי פרויקט" rows={split(ledger, year, (e) => e.projectTitle ?? 'בלי פרויקט')} />
      </div>

      <details className="card card--pad">
        <summary>טבלאות לפי חודשים ושנים</summary>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>חודש</th><th className="n">התקבל</th><th className="n">סוכם</th><th className="n">צפוי</th><th className="n">הוצאות</th><th className="n">נשאר</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}><td>{NAMES[i]}</td><td className="n">{ils(r.received)}</td><td className="n">{ils(r.agreed)}</td><td className="n">{ils(r.expected)}</td><td className="n">{ils(r.out)}</td><td className="n">{money(r.received - r.out)}</td></tr>)}</tbody>
        </table></div>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>שנה</th><th className="n">התקבל</th><th className="n">הוצאות</th><th className="n">נשאר</th></tr></thead>
          <tbody>{yearTotals(ledger, expenses).map((r) => <tr key={r.year}><td>{r.year}</td><td className="n">{ils(r.received)}</td><td className="n">{ils(r.out)}</td><td className="n">{money(r.received - r.out)}</td></tr>)}</tbody>
        </table></div>
      </details>
      {goalOpen ? <GoalDialog current={goal} onClose={() => setGoalOpen(false)} /> : null}
    </div>
  );
}

function GoalDialog({ current, onClose }: { current: number | null; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [value, setValue] = useState(current ? String(current / 100) : '');
  const agorot = value.trim() ? parseIls(value) : null;
  return (
    <Dialog open onClose={onClose} title="יעד הכנסות חודשי" footer={<><Button variant="primary" busy={pending} disabled={!!value.trim() && !agorot} onClick={() => run(() => setGoal(agorot), { ok: 'היעד נשמר', onOk: onClose })}>שמירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="cform">
        <Field label="סכום לחודש" hint="ריק = בלי יעד">{(a) => <Input {...a} dir="ltr" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />}</Field>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
