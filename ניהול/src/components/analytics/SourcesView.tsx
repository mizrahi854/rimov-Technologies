import { Globe2 } from 'lucide-react';
import { CHANNEL_COLOR, channelLabel, fmt, fmtDur, pageName, pct, type Sources } from '@/lib/site/analytics';
import { Donut, HBars } from './charts';

export function SourcesView({ s }: { s: Sources }) {
  const total = s.channels.reduce((a, c) => a + c.sessions, 0);
  if (!total) {
    return <section className="an-card"><div className="an-empty"><Globe2 strokeWidth={1.3} aria-hidden /><b>עוד אין ביקורים מדודים בטווח הזה</b><p>כשגולשים שאישרו מדידה יגיעו מגוגל, מרשתות חברתיות, מקישור ישיר או מקמפיין, תראו כאן מאיפה הם באו וכמה מהם השאירו פרטים.</p></div></section>;
  }
  return (
    <div className="an-grid">
      <section className="an-card an-c5">
        <h2>חלוקה לפי מקור</h2>
        <div className="an-split">
          <Donut total={total} label="ביקורים" rows={s.channels.map((c) => ({ label: channelLabel(c.channel), n: c.sessions, color: CHANNEL_COLOR[c.channel] ?? '#c9cbd1' }))} />
          <ul>{s.channels.map((c) => <li key={c.channel}><i style={{ background: CHANNEL_COLOR[c.channel] ?? '#c9cbd1' }} />{channelLabel(c.channel)}<b>{fmt(c.sessions)}</b><small>{pct(c.sessions, total)}%</small></li>)}</ul>
        </div>
      </section>
      <section className="an-card an-card--flush an-c7">
        <h2>ביצועים לפי מקור</h2>
        <div className="an-tablewrap">
          <table className="an-table">
            <thead><tr><th>מקור</th><th className="num">ביקורים</th><th className="num">מבקרים</th><th className="num">עמודים לביקור</th><th className="num">משך ממוצע</th><th className="num">פניות</th><th className="num">המרה</th></tr></thead>
            <tbody>
              {s.channels.map((c) => (
                <tr key={c.channel}>
                  <td><span className="an-chip"><i style={{ background: CHANNEL_COLOR[c.channel] ?? '#c9cbd1' }} />{channelLabel(c.channel)}</span></td>
                  <td className="num">{fmt(c.sessions)}</td><td className="num">{fmt(c.visitors)}</td><td className="num">{c.pages ?? '—'}</td>
                  <td className="num">{fmtDur(c.avgS)}</td><td className="num">{fmt(c.leads)}</td><td className="num">{pct(c.leads, c.sessions)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="an-card an-card--flush an-c6">
        <h2>קמפיינים וקישורי UTM</h2>
        {s.campaigns.length === 0 ? <p className="an-empty-line" style={{ padding: '0 20px 20px' }}>עוד לא הגיעו ביקורים דרך קישור עם פרמטרי UTM. להוספה: ‎?utm_source=instagram&amp;utm_medium=social&amp;utm_campaign=שם_הקמפיין‎ בסוף כתובת האתר.</p> : (
          <div className="an-tablewrap">
            <table className="an-table" style={{ minWidth: 480 }}>
              <thead><tr><th>קמפיין</th><th>מקור / מדיום</th><th className="num">ביקורים</th><th className="num">פניות</th></tr></thead>
              <tbody>{s.campaigns.map((c, i) => <tr key={i}><td>{c.campaign || '—'}</td><td>{[c.source, c.medium].filter(Boolean).join(' / ') || '—'}</td><td className="num">{fmt(c.sessions)}</td><td className="num">{fmt(c.leads)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>
      <section className="an-card an-c6">
        <h2>עמודי נחיתה</h2>
        <HBars rows={s.landings.map((l) => ({ label: pageName(l.path), value: l.sessions, sub: `${fmt(l.leads)} פניות · ${l.path}` }))} />
        {s.referrers.length > 0 && <><h2 style={{ marginTop: 22 }}>אתרים מפנים</h2><HBars rows={s.referrers.map((r) => ({ label: r.host, value: r.sessions }))} /></>}
      </section>
    </div>
  );
}
