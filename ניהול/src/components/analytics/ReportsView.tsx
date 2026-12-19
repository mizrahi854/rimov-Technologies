'use client';

import { Check, Copy, Download, FileText } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { BASE_PATH } from '@/config/base-path';
import {
  channelLabel, dayLong, delta, filtersToQuery, fmt, fmtDur, pageName, type Filters, type Overview, type PageRow, type Report,
} from '@/lib/site/analytics';

const GROUPS = [{ id: 'day', label: 'יומי' }, { id: 'week', label: 'שבועי' }, { id: 'month', label: 'חודשי' }] as const;

function periodLabel(day: string, group: string) {
  if (group === 'month') return new Date(`${day}T12:00:00Z`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  if (group === 'week') return `שבוע מ־${new Date(`${day}T12:00:00Z`).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', timeZone: 'UTC' })}`;
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit', timeZone: 'UTC' });
}
const q = (s: string) => `"${String(s).replace(/"/g, '""')}"`;

export function ReportsView({ report, overview, pages, filters }: { report: Report; overview: Overview; pages: PageRow[]; filters: Filters }) {
  const [copied, setCopied] = useState(false);
  const { cur, prev } = overview;
  const metrics: { label: string; c: number; p: number; fmtv?: (n: number) => string }[] = [
    { label: 'מבקרים ייחודיים', c: cur.visitors, p: prev.visitors },
    { label: 'ביקורים', c: cur.sessions, p: prev.sessions },
    { label: 'צפיות בעמודים', c: cur.pageviews, p: prev.pageviews },
    { label: 'משך ביקור ממוצע', c: cur.avgDurationS, p: prev.avgDurationS, fmtv: fmtDur },
    { label: 'פניות חדשות', c: cur.leads, p: prev.leads },
    { label: 'לחיצות לוואטסאפ', c: cur.whatsapp, p: prev.whatsapp },
    { label: 'לחיצות לטלפון', c: cur.phone, p: prev.phone },
    { label: 'לחיצות למייל', c: cur.email, p: prev.email },
    { label: 'שיעור המרה (%)', c: cur.conversionRate, p: prev.conversionRate },
  ];
  const href = (g: string) => `/site/analytics?${filtersToQuery({ ...filters, v: 'reports', group: g })}`;
  const pdf = `${BASE_PATH}/api/admin/analytics/report?${filtersToQuery({ ...filters, group: report.group })}`;

  const csv = () => {
    const rows: string[] = ['\uFEFF' + q('דוח אנליטיקה RIMOV'), `${q('טווח')},${q(`${filters.from} עד ${filters.to}`)}`, `${q('תקופה קודמת')},${q(`${overview.range.prevFrom} עד ${overview.range.prevTo}`)}`, ''];
    rows.push([q('מדד'), q('תקופה נוכחית'), q('תקופה קודמת'), q('שינוי באחוזים')].join(','));
    for (const m of metrics) { const d = delta(m.c, m.p); rows.push([q(m.label), m.c, m.p, d.pct == null ? '' : d.pct].join(',')); }
    rows.push('', [q('תקופה'), q('מבקרים'), q('ביקורים'), q('צפיות'), q('משך ממוצע (שניות)'), q('פניות'), q('וואטסאפ'), q('טלפון'), q('מייל')].join(','));
    for (const r of report.rows) rows.push([q(r.period), r.visitors, r.sessions, r.pageviews, r.avgS, r.leads, r.whatsapp, r.phone, r.email].join(','));
    rows.push('', [q('עמוד'), q('כתובת'), q('צפיות'), q('ביקורים'), q('זמן מעורבות (שניות)'), q('עומק גלילה ממוצע (%)'), q('לחיצות'), q('שיעור יציאה (%)'), q('פניות')].join(','));
    for (const p of pages) rows.push([q(pageName(p.path)), q(p.path), p.views, p.visits, p.engagedS, p.deepest, p.clicks, p.exitRate, p.leads].join(','));
    rows.push('', [q('מקור'), q('ביקורים'), q('מבקרים'), q('פניות')].join(','));
    for (const c of overview.channels) rows.push([q(channelLabel(c.channel)), c.sessions, c.visitors, c.leads].join(','));
    const blob = new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `rimov-analytics-${filters.from}_${filters.to}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const summary = () => {
    const line = (m: (typeof metrics)[number]) => {
      const d = delta(m.c, m.p);
      const f = m.fmtv ?? fmt;
      return `• ${m.label}: ${f(m.c)}${d.pct == null ? '' : ` (${d.pct > 0 ? '+' : ''}${d.pct}% לעומת התקופה הקודמת)`}`;
    };
    const top = pages.slice(0, 3).map((p) => `${pageName(p.path)} (${fmt(p.views)} צפיות)`).join(', ');
    return [`סיכום אתר RIMOV · ${dayLong(filters.from)} עד ${dayLong(filters.to)}`, ...metrics.map(line), top ? `• עמודים מובילים: ${top}` : '', 'נתונים ממדידה פנימית, של גולשים שאישרו מדידה. מספר הפניות מלא.'].filter(Boolean).join('\n');
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(summary()); setCopied(true); window.setTimeout(() => setCopied(false), 2200); } catch { /* clipboard unavailable */ }
  };

  return (
    <div className="an-grid">
      <section className="an-card an-c8 an-card--flush">
        <h2 style={{ flexWrap: 'wrap' }}>
          דוח לפי תקופה
          <span className="an-seg" role="group" aria-label="חלוקה">
            {GROUPS.map((g) => <Link key={g.id} href={href(g.id)} className={report.group === g.id ? 'is-on' : ''} aria-current={report.group === g.id ? 'true' : undefined}>{g.label}</Link>)}
          </span>
        </h2>
        {report.rows.length === 0 ? <p className="an-empty-line" style={{ padding: '0 20px 20px' }}>אין עדיין מדידות בטווח הזה.</p> : (
          <div className="an-tablewrap">
            <table className="an-table">
              <thead><tr><th>תקופה</th><th className="num">מבקרים</th><th className="num">ביקורים</th><th className="num">צפיות</th><th className="num">משך ממוצע</th><th className="num">פניות</th><th className="num">וואטסאפ</th><th className="num">טלפון</th></tr></thead>
              <tbody>
                {report.rows.slice().reverse().map((r) => (
                  <tr key={r.period}><td>{periodLabel(r.period, report.group)}</td><td className="num">{fmt(r.visitors)}</td><td className="num">{fmt(r.sessions)}</td><td className="num">{fmt(r.pageviews)}</td><td className="num">{fmtDur(r.avgS)}</td><td className="num">{fmt(r.leads)}</td><td className="num">{fmt(r.whatsapp)}</td><td className="num">{fmt(r.phone)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="an-card an-c4">
        <h2>ייצוא וסיכום</h2>
        <div style={{ display: 'grid', gap: 10 }}>
          <button type="button" className="an-btn" onClick={csv}><Download size={16} aria-hidden />ייצוא CSV (אקסל)</button>
          <a className="an-btn an-btn--line" href={pdf} target="_blank" rel="noopener"><FileText size={16} aria-hidden />דוח PDF עם הלוגו</a>
          <button type="button" className="an-btn an-btn--line" onClick={copy}>{copied ? <><Check size={16} aria-hidden />הסיכום הועתק</> : <><Copy size={16} aria-hidden />העתקת סיכום תקופתי</>}</button>
        </div>
        <p className="an-note" style={{ marginTop: 12 }}>הסיכום מוכן להדבקה בוואטסאפ או במייל. שליחה אוטומטית במייל תתאפשר אחרי חיבור שירות דואר למערכת.</p>
      </section>

      <section className="an-card an-card--flush" style={{ gridColumn: '1 / -1' }}>
        <h2>השוואה לתקופה קודמת <small>{overview.range.prevFrom} עד {overview.range.prevTo}</small></h2>
        <div className="an-tablewrap">
          <table className="an-table" style={{ minWidth: 520 }}>
            <thead><tr><th>מדד</th><th className="num">תקופה נוכחית</th><th className="num">תקופה קודמת</th><th className="num">שינוי</th></tr></thead>
            <tbody>
              {metrics.map((m) => {
                const d = delta(m.c, m.p);
                const f = m.fmtv ?? fmt;
                return (
                  <tr key={m.label}>
                    <td>{m.label}</td><td className="num">{f(m.c)}</td><td className="num">{f(m.p)}</td>
                    <td className="num"><span className={`an-delta ${d.pct == null ? 'is-none' : d.dir === 'down' ? 'is-down' : d.dir === 'flat' ? 'is-flat' : ''}`}>{d.pct == null ? 'חדש' : `${d.pct > 0 ? '+' : ''}${d.pct}%`}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
