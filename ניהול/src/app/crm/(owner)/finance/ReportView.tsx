'use client';

import { useState } from 'react';
import { ils } from '@/lib/crm/format';
import type { Expense, Finance } from '@/lib/crm/types';
import { monthly, topVendors } from '@/lib/crm/report';
import './report.css';

const NAMES = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];

/** Money in against money out, month by month. Only shekels are summed; only approved expenses count. */
export function ReportView({ fin, expenses, onYear }: { fin: Finance; expenses: Expense[]; onYear: (y: number) => void }) {
  const rows = monthly(fin.year, fin.months, expenses);
  const income = rows.reduce((s, r) => s + r.income, 0);
  const out = rows.reduce((s, r) => s + r.out, 0);
  const max = Math.max(1, ...rows.flatMap((r) => [r.income, r.out]));
  const vendors = topVendors(fin.year, expenses);
  const busiest = rows.reduce((best, r, i) => (r.income + r.out ? i : best), new Date().getMonth());
  const [at, setAt] = useState(busiest);
  const waiting = expenses.filter((x) => x.status === 'pending').length;
  const foreign = expenses.filter((x) => x.status === 'approved' && x.currency !== 'ILS' && x.issuedOn.startsWith(String(fin.year))).length;
  const cur = rows[at]!;

  return (
    <div className="stack">
      <div className="between">
        <h2 className="h3">הכנסות מול הוצאות · {fin.year}</h2>
        <div className="row">
          <button type="button" className="cb cb--ghost cb--sm" onClick={() => onYear(fin.year - 1)}>{fin.year - 1}</button>
          <button type="button" className="cb cb--ghost cb--sm" onClick={() => onYear(fin.year + 1)}>{fin.year + 1}</button>
        </div>
      </div>
      <dl className="rp-tot">
        <div><dt><i className="rp-key rp-key--in" />הכנסות</dt><dd className="num">{ils(income)}</dd></div>
        <div><dt><i className="rp-key rp-key--out" />הוצאות</dt><dd className="num">{ils(out)}</dd></div>
        <div><dt>נשאר</dt><dd className="num" data-neg={income < out || undefined}><bdi dir="ltr">{income < out ? '−' : ''}{ils(Math.abs(income - out))}</bdi></dd></div>
      </dl>
      {waiting ? <p className="small muted">{waiting} הוצאות ממתינות לאישור ועוד לא נספרות.</p> : null}
      {foreign ? <p className="small muted">{foreign} הוצאות במטבע זר לא נספרות. אפשר לערוך אותן לסכום בשקלים.</p> : null}

      <section className="card card--pad">
        <p className="rp-read" aria-live="polite"><b>{NAMES[at]}</b><span><i className="rp-key rp-key--in" />{ils(cur.income)}</span><span><i className="rp-key rp-key--out" />{ils(cur.out)}</span></p>
        <div className="rp-chart">
          {rows.map((r, i) => (
            <button key={i} type="button" className="rp-m" aria-pressed={i === at} aria-label={`${NAMES[i]}: הכנסות ${ils(r.income)}, הוצאות ${ils(r.out)}`} onClick={() => setAt(i)} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)}>
              <span className="rp-bars">
                <i className="rp-b rp-b--in" style={{ height: `${(r.income / max) * 100}%` }} />
                <i className="rp-b rp-b--out" style={{ height: `${(r.out / max) * 100}%` }} />
              </span>
              <small>{NAMES[i]}</small>
            </button>
          ))}
        </div>
      </section>

      {vendors.length ? (
        <section className="card card--pad stack">
          <h3 className="h3">לאן הולך הכסף</h3>
          <ul className="rp-v">{vendors.map((v) => (
            <li key={v.name}><span>{v.name}</span><span className="rp-v__t"><i style={{ width: `${(v.total / vendors[0]!.total) * 100}%` }} /></span><b className="num">{ils(v.total)}</b></li>
          ))}</ul>
        </section>
      ) : null}

      <details className="card card--pad">
        <summary>טבלה לפי חודשים</summary>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>חודש</th><th className="n">הכנסות</th><th className="n">הוצאות</th><th className="n">נשאר</th></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}><td>{NAMES[i]}</td><td className="n">{ils(r.income)}</td><td className="n">{ils(r.out)}</td><td className="n"><bdi dir="ltr">{r.income < r.out ? '−' : ''}{ils(Math.abs(r.income - r.out))}</bdi></td></tr>)}</tbody>
        </table></div>
      </details>
    </div>
  );
}
