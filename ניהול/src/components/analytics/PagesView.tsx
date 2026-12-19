import { ArrowRight, Eye, FileText } from 'lucide-react';
import Link from 'next/link';
import {
  CHANNEL_COLOR, channelLabel, DEVICE_LABEL, EVENT_LABEL, filtersToQuery, fmt, fmtDur, pageName, pct, type Filters, type PageDetail, type PageRow,
} from '@/lib/site/analytics';
import { AreaChart, HBars } from './charts';

export function PagesView({ rows, filters }: { rows: PageRow[]; filters: Filters }) {
  const q = (path: string) => `/site/analytics?${filtersToQuery({ ...filters, v: 'pages', path })}`;
  if (!rows.length) {
    return (
      <section className="an-card"><div className="an-empty"><FileText strokeWidth={1.3} aria-hidden /><b>עוד אין צפיות בעמודים בטווח הזה</b><p>כשגולשים שאישרו מדידה יעברו בין עמודי האתר, יופיעו כאן הצפיות, זמן המעורבות, עומק הגלילה והלחיצות לכל עמוד.</p></div></section>
    );
  }
  return (
    <section className="an-card an-card--flush">
      <h2>כל העמודים <small>לחיצה על עמוד פותחת מסך מפורט</small></h2>
      <div className="an-tablewrap">
        <table className="an-table">
          <thead>
            <tr>
              <th>עמוד</th><th className="num">צפיות</th><th className="num">ביקורים</th><th className="num">זמן מעורבות</th><th>עומק גלילה</th>
              <th className="num">לחיצות</th><th className="num">יציאה</th><th className="num">פניות</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.path}>
                <td><Link href={q(r.path)}>{pageName(r.path)}</Link><small>{r.path}</small></td>
                <td className="num">{fmt(r.views)}</td>
                <td className="num">{fmt(r.visits)}</td>
                <td className="num">{fmtDur(r.engagedS)}</td>
                <td>
                  <span className="an-scroll" title={r.deepest ? `עומק ממוצע ${r.deepest}%` : 'אין נתוני גלילה'} aria-label={r.deepest ? `עומק גלילה ממוצע ${r.deepest} אחוז` : 'אין נתוני גלילה'}>
                    {[25, 50, 75, 100].map((m) => <i key={m} className={r.deepest >= m - 12 && r.deepest > 0 ? 'on' : ''} />)}
                  </span>{' '}
                  <small style={{ display: 'inline', marginInlineStart: 6, direction: 'rtl' }}>{r.deepest ? `${r.deepest}%` : '—'}</small>
                </td>
                <td className="num">{fmt(r.clicks)}</td>
                <td className="num">{r.visits ? `${r.exitRate}%` : '—'}</td>
                <td className="num">{r.leads || r.landingConverted ? <>{fmt(r.leads)}<small style={{ direction: 'rtl' }}>{r.landingConverted ? `${fmt(r.landingConverted)} נכנסו כאן` : ''}</small></> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function PageDetailView({ path, row, detail, filters }: { path: string; row: PageRow | null; detail: PageDetail; filters: Filters }) {
  const back = `/site/analytics?${filtersToQuery({ ...filters, v: 'pages' })}`;
  const dev = detail.devices.reduce((a, d) => a + d.n, 0);
  return (
    <div className="an-grid">
      <div style={{ gridColumn: '1 / -1' }}>
        <Link href={back} className="an-back"><ArrowRight size={16} aria-hidden /> חזרה לכל העמודים</Link>
        <h2 style={{ fontSize: 'clamp(22px,2.6vw,30px)', fontWeight: 600, marginTop: 4, display: 'block' }}>{pageName(path)}</h2>
        <p className="an-note" dir="ltr" style={{ textAlign: 'start' }}>{path}</p>
      </div>
      {row ? (
        <>
          <div className="an-kpi an-k4 an-kpi--hero"><span className="an-kpi__label"><Eye strokeWidth={1.6} aria-hidden />צפיות</span><span className="an-kpi__value">{fmt(row.views)}</span><span className="an-kpi__foot">{fmt(row.visitors)} מבקרים ייחודיים · {fmt(row.visits)} ביקורים</span></div>
          <div className="an-kpi an-k4"><span className="an-kpi__label">זמן מעורבות ממוצע</span><span className="an-kpi__value">{row.engagedS ? fmtDur(row.engagedS) : '—'}</span><span className="an-kpi__foot">לביקור בעמוד</span></div>
          <div className="an-kpi an-k4"><span className="an-kpi__label">עומק גלילה</span><span className="an-kpi__value">{row.deepest || '—'}<small>{row.deepest ? '%' : ''}</small></span><span className="an-kpi__foot">הגיעו ל־50%: {fmt(row.s50)} · ל־100%: {fmt(row.s100)}</span></div>
          <div className="an-kpi an-k4"><span className="an-kpi__label">שיעור יציאה</span><span className="an-kpi__value">{row.visits ? row.exitRate : '—'}<small>{row.visits ? '%' : ''}</small></span><span className="an-kpi__foot">{fmt(row.exits)} סיימו ביקור כאן</span></div>
          <div className="an-kpi an-k4"><span className="an-kpi__label">פניות משויכות</span><span className="an-kpi__value">{fmt(row.leads)}</span><span className="an-kpi__foot">נשלחו מהעמוד · {fmt(row.landingConverted)} נכנסו אליו והשאירו פרטים</span></div>
          <div className="an-kpi an-k4"><span className="an-kpi__label">לחיצות</span><span className="an-kpi__value">{fmt(row.clicks)}</span><span className="an-kpi__foot">כפתורים, שירותים ופרויקטים</span></div>
        </>
      ) : <section className="an-card" style={{ gridColumn: '1 / -1' }}><p className="an-empty-line">אין צפיות בעמוד הזה בטווח שנבחר.</p></section>}

      <section className="an-card an-c8">
        <h2>צפיות ומבקרים לאורך זמן</h2>
        <AreaChart points={detail.series.map((s) => ({ day: s.day, a: s.views, b: s.visitors }))} aLabel="צפיות" bLabel="מבקרים" height={230} />
      </section>
      <section className="an-card an-c4">
        <h2>מקורות התנועה לעמוד</h2>
        <HBars rows={detail.channels.map((c) => ({ label: channelLabel(c.channel), value: c.sessions, color: CHANNEL_COLOR[c.channel] ?? '#c9cbd1' }))} />
      </section>
      <section className="an-card an-c6">
        <h2>כפתורים שנלחצו בעמוד</h2>
        <HBars empty="עוד לא נמדדו לחיצות בעמוד הזה." rows={detail.clicks.map((c) => ({ label: c.target, value: c.n, sub: EVENT_LABEL[c.type] ?? c.type }))} />
      </section>
      <section className="an-card an-c6">
        <h2>עומק גלילה</h2>
        {row && row.visits ? (
          <HBars rows={[
            { label: 'עד 25%', value: row.s25, sub: `${pct(row.s25, row.visits)}% מהביקורים` },
            { label: 'עד 50%', value: row.s50, sub: `${pct(row.s50, row.visits)}% מהביקורים` },
            { label: 'עד 75%', value: row.s75, sub: `${pct(row.s75, row.visits)}% מהביקורים` },
            { label: 'עד 100%', value: row.s100, sub: `${pct(row.s100, row.visits)}% מהביקורים` },
          ]} />
        ) : <p className="an-empty-line">אין נתוני גלילה.</p>}
        {dev > 0 && <><h2 style={{ marginTop: 20 }}>מכשירים</h2><HBars rows={detail.devices.map((d) => ({ label: DEVICE_LABEL[d.device] ?? d.device, value: d.n }))} /></>}
        {detail.referrers.length > 0 && <><h2 style={{ marginTop: 20 }}>אתרים מפנים (כניסה לעמוד זה)</h2><HBars rows={detail.referrers.map((r) => ({ label: r.referrer, value: r.n }))} /></>}
      </section>
    </div>
  );
}
