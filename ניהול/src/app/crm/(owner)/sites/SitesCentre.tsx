'use client';

import { Search } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { dateShort, HEALTH, ils, relDay, time } from '@/lib/crm/format';
import { daysBetween } from '@/lib/crm/os';
import type { Site } from '@/lib/crm/types';
import '../../_components/os';

/** What needs a hand, in the order it hurts. */
function issues(s: Site, today: string) {
  const out: { level: 2 | 1; text: string }[] = [], soon = (d: string | null | undefined, n: number) => (d && daysBetween(today, d) <= n ? daysBetween(today, d) : null);
  const ssl = soon(s.sslExpiresOn, 14), dom = soon(s.domain?.renewOn ?? s.nextRenewal?.renewOn, 30);
  if (s.health === 'down') out.push({ level: 2, text: 'לא זמין' });
  else if (s.health === 'suspect') out.push({ level: 1, text: 'לבדוק זמינות' });
  if (ssl !== null) out.push({ level: ssl < 4 ? 2 : 1, text: ssl < 0 ? 'SSL פג' : `SSL נגמר בעוד ${ssl} ימים` });
  if (dom !== null) out.push({ level: dom < 8 ? 2 : 1, text: dom < 0 ? 'החידוש עבר' : `חידוש בעוד ${dom} ימים` });
  if (s.care?.state === 'late') out.push({ level: 2, text: 'תחזוקה לא שולמה' });
  if (s.plan !== 'none' && (!s.backupOn || daysBetween(s.backupOn, today) > 30)) out.push({ level: 1, text: s.backupOn ? 'גיבוי ישן' : 'אין גיבוי' });
  if (s.monitorEnabled && s.monitorStale && s.health !== 'down') out.push({ level: 1, text: 'לא נבדק לאחרונה' });
  return out;
}
const CARE = { paid: 'שולם', open: 'ממתין', late: 'באיחור' } as const;

export function SitesCentre({ sites, today }: { sites: Site[]; today: string }) {
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<'all' | 'fix' | 'down' | 'care'>('all');
  const rows = useMemo(() => sites.map((s) => ({ s, i: issues(s, today) })).sort((a, b) => Math.max(0, ...b.i.map((x) => x.level)) - Math.max(0, ...a.i.map((x) => x.level)) || b.i.length - a.i.length || a.s.name.localeCompare(b.s.name, 'he')), [sites, today]);
  const t = q.trim().toLowerCase();
  const list = rows.filter(({ s, i }) => (only === 'all' || (only === 'fix' ? i.length > 0 : only === 'down' ? s.health === 'down' : !!s.care)) && (!t || [s.name, s.url, s.clientName, s.hosting].some((x) => x?.toLowerCase().includes(t))));
  const timed = sites.filter((s) => s.avgMs), ms = timed.length ? Math.round(timed.reduce((n, s) => n + s.avgMs!, 0) / timed.length) : null;
  return (
    <>
      <dl className="os-tiles">
        <div><dt>אתרים</dt><dd className="num">{sites.length}</dd><p>{sites.filter((s) => s.monitorEnabled).length} בבדיקה אוטומטית</p></div><div><dt>לא זמינים</dt><dd className={`num ${sites.some((s) => s.health === 'down') ? 'os-err' : ''}`}>{sites.filter((s) => s.health === 'down').length}</dd></div>
        <div><dt>צריכים טיפול</dt><dd className="num">{rows.filter((r) => r.i.length).length}</dd></div><div><dt>תחזוקה חודשית</dt><dd className="num">{ils(sites.reduce((n, s) => n + (s.care?.monthlyAgorot ?? 0), 0))}</dd><p>{sites.filter((s) => s.care).length === 1 ? 'אתר אחד' : `${sites.filter((s) => s.care).length} אתרים`}</p></div><div><dt>זמן תגובה ממוצע</dt><dd className="num">{ms ? `${(ms / 1000).toFixed(1)}s` : '—'}</dd></div>
      </dl>
      <div className="os-bar"><div className="os-chips" role="group" aria-label="סינון" style={{ margin: 0 }}>{([['all', 'כולם'], ['fix', 'צריכים טיפול'], ['down', 'לא זמינים'], ['care', 'בתחזוקה']] as const).map(([k, l]) => <button key={k} type="button" className="os-chip os-chip--one" aria-pressed={only === k} onClick={() => setOnly(k)}>{l}</button>)}</div>
        {sites.length > 5 ? <label className="fl-search end" style={{ margin: 0 }}><Search size={18} aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="אתר, לקוח או ספק" aria-label="חיפוש אתר" /></label> : null}</div>
      <div className="card"><div className="tbl-wrap"><table className="tbl tbl--stack os-tbl">
        <thead><tr><th>אתר</th><th>מצב</th><th>זמינות ומהירות</th><th>SSL</th><th>חידוש</th><th>גיבוי</th><th>תחזוקה</th><th>פתוח</th></tr></thead>
        <tbody>{list.map(({ s, i }) => (
          <tr key={s.id}>
            <td><Link href={`/crm/sites/${s.id}`}><b>{s.name}</b><span className="small muted" style={{ display: 'block' }}><bdi dir="ltr">{s.url.replace(/^https?:\/\/(www\.)?|\/$/g, '')}</bdi> · {s.clientName}</span></Link></td>
            <td data-label="מצב"><span className="row" style={{ gap: 4 }}>{i.length ? i.map((x) => <span key={x.text} className={`bdg ${x.level === 2 ? 'bdg--err' : 'bdg--warn'}`}>{x.text}</span>) : <span className={`bdg ${s.health === 'up' ? 'bdg--ok' : 'bdg--line'}`}>{s.lifecycle === 'building' ? 'בהקמה' : s.lifecycle === 'paused' ? 'מושהה' : s.monitorEnabled ? HEALTH[s.health] : 'ללא בדיקה'}</span>}</span></td>
            <td data-label="זמינות" className="small">{s.checks ? <><span className="num">{s.uptime}%</span>{s.avgMs ? <> · <span className="num">{s.avgMs}ms</span></> : null}<span className="muted" style={{ display: 'block' }}>{relDay(s.lastProbeAt)} {time(s.lastProbeAt)}</span></> : <span className="muted">עוד לא נבדק</span>}</td>
            <td data-label="SSL" className="small">{s.sslExpiresOn ? dateShort(s.sslExpiresOn) : '—'}</td><td data-label="חידוש" className="small">{s.domain?.renewOn ?? s.nextRenewal?.renewOn ? dateShort(s.domain?.renewOn ?? s.nextRenewal?.renewOn) : 'אין תאריך'}{s.hosting ? <span className="muted" style={{ display: 'block' }}>{s.hosting}</span> : null}</td>
            <td data-label="גיבוי" className="small">{s.backupOn ? dateShort(s.backupOn) : '—'}</td><td data-label="תחזוקה" className="small">{s.care ? <><span className="num">{ils(s.care.monthlyAgorot)}</span>{s.care.state ? <span className={s.care.state === 'late' ? 'os-err' : 'muted'}> {CARE[s.care.state]}</span> : null}</> : '—'}</td>
            <td data-label="פתוח" className="small">{s.openTasks || s.ideas ? [s.openTasks ? s.openTasks === 1 ? 'משימה אחת' : `${s.openTasks} משימות` : '', s.ideas ? s.ideas === 1 ? 'רעיון אחד' : `${s.ideas} רעיונות` : ''].filter(Boolean).join(' · ') : '—'}</td>
          </tr>))}</tbody>
      </table></div>{!list.length ? <p className="muted" style={{ padding: 20 }}>אין אתרים כאלה</p> : null}</div>
    </>
  );
}
