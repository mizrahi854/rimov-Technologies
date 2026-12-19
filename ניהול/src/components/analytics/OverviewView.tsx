'use client';

import {
  ArrowDownRight, ArrowUpRight, BarChart3, Clock3, Eye, FileCheck2, Inbox, Info, Mail, MessageCircle, MousePointerClick, Phone, Target, Users, UsersRound, Minus,
  FileText, Sparkles, FolderOpen, PenLine, Rocket, Link2,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { analyticsLive } from '@/app/site/analytics/actions';
import {
  CHANNEL_COLOR, channelLabel, delta, DEVICE_LABEL, EVENT_LABEL, fmt, fmtDur, pageName, pct, type Live, type LiveEvent, type Overview,
} from '@/lib/site/analytics';
import { ago } from '@/app/site/_components/format';
import { AreaChart, Donut, HBars, Spark } from './charts';

function Delta({ cur, prev, invert = false, suffix = '' }: { cur: number; prev: number; invert?: boolean; suffix?: string }) {
  const d = delta(cur, prev);
  if (d.pct == null) return <span className="an-delta is-none" title="אין נתונים בתקופה הקודמת להשוואה">חדש</span>;
  const good = invert ? d.dir === 'down' : d.dir === 'up';
  const cls = d.dir === 'flat' ? 'is-flat' : good ? '' : 'is-down';
  const Icon = d.dir === 'up' ? ArrowUpRight : d.dir === 'down' ? ArrowDownRight : Minus;
  return (
    <span className={`an-delta ${cls}`} title={`בתקופה הקודמת: ${fmt(prev)}${suffix}`}>
      <Icon size={13} aria-hidden />{Math.abs(d.pct)}%
    </span>
  );
}

function Kpi({ label, Icon, value, unit, cur, prev, hero, spark, foot, invert, href }: {
  label: string; Icon: typeof Users; value: string; unit?: string; cur: number; prev: number; hero?: boolean; spark?: number[]; foot?: string; invert?: boolean; href?: string;
}) {
  const body = (
    <>
      <span className="an-kpi__label"><Icon strokeWidth={1.6} aria-hidden />{label}</span>
      <span className="an-kpi__value">{value}{unit && <small>{unit}</small>}</span>
      <span className="an-kpi__foot">
        <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Delta cur={cur} prev={prev} invert={invert} />{foot && <span>{foot}</span>}</span>
        {spark && <Spark values={spark} />}
      </span>
    </>
  );
  const cls = `an-kpi an-k4${hero ? ' an-kpi--hero' : ''}`;
  return href ? <Link href={href} className={cls} style={{ textDecoration: 'none', color: 'inherit' }}>{body}</Link> : <div className={cls}>{body}</div>;
}

const FEED_ICON: Record<string, { Icon: typeof Eye; bg: string }> = {
  visit: { Icon: Users, bg: '#d7e3ff' },
  page_view: { Icon: Eye, bg: '#e9eaec' },
  click: { Icon: MousePointerClick, bg: '#e9eaec' },
  cta: { Icon: Target, bg: '#e6f2b6' },
  whatsapp: { Icon: MessageCircle, bg: '#d9f3e2' },
  phone: { Icon: Phone, bg: '#ffeccf' },
  email: { Icon: Mail, bg: '#ece4fb' },
  service_view: { Icon: Sparkles, bg: '#f8d9ec' },
  project_open: { Icon: FolderOpen, bg: '#cdeff0' },
  form_view: { Icon: FileText, bg: '#e9eaec' },
  form_start: { Icon: PenLine, bg: '#ffeccf' },
  form_abandon: { Icon: PenLine, bg: '#ffd9c7' },
  lead: { Icon: Rocket, bg: '#d5ff3f' },
};

function eventLine(e: LiveEvent) {
  const where = pageName(e.path);
  const t = e.target && !['contact_form', 'whatsapp', 'phone', 'email'].includes(e.target) ? ` · ${e.target.slice(0, 48)}` : '';
  return { title: EVENT_LABEL[e.type] ?? e.type, sub: `${where}${t}${e.device ? ` · ${DEVICE_LABEL[e.device] ?? e.device}` : ''}${e.channel ? ` · ${channelLabel(e.channel)}` : ''}` };
}

function Feed({ initial }: { initial: Live | null }) {
  const [live, setLive] = useState<Live | null>(initial);
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.visibilityState !== 'visible') return;
      const r = await analyticsLive();
      if (!stop && r.ok) setLive(r.data);
    };
    const id = window.setInterval(tick, 20_000);
    return () => { stop = true; window.clearInterval(id); };
  }, []);
  const ev = live?.events ?? [];
  if (!ev.length) return <p className="an-empty-line">עוד לא נמדדה פעילות. ברגע שגולש שאישר מדידה ייכנס לאתר, זה יופיע כאן.</p>;
  return (
    <ul className="an-feed" aria-live="off">
      {ev.slice(0, 30).map((e, i) => {
        const m = FEED_ICON[e.type] ?? FEED_ICON.click!;
        const l = eventLine(e);
        return (
          <li key={`${e.at}-${i}`}>
            <span className="an-feed__ico" style={{ background: m.bg }}><m.Icon strokeWidth={1.6} aria-hidden /></span>
            <span style={{ minWidth: 0 }}><b>{l.title}</b><small>{l.sub}</small></span>
            <time dateTime={e.at}>{ago(e.at)}</time>
          </li>
        );
      })}
    </ul>
  );
}

export function OverviewView({ data, live }: { data: Overview; live: Live | null }) {
  const { cur, prev, series } = data;
  const [metric, setMetric] = useState<'visitors' | 'pageviews'>('visitors');
  const sp = useMemo(() => ({
    visitors: series.map((s) => s.visitors), sessions: series.map((s) => s.sessions), pageviews: series.map((s) => s.pageviews),
    leads: series.map((s) => s.leads), contacts: series.map((s) => s.contacts),
  }), [series]);
  const points = useMemo(() => series.map((s) => ({ day: s.day, a: metric === 'visitors' ? s.visitors : s.pageviews, b: metric === 'visitors' ? s.sessions : s.visitors, marks: s.leads })), [series, metric]);
  const noSessions = cur.sessions === 0;
  const consent = data.consent;
  const consentTotal = consent.accept + consent.reject;
  const chTotal = data.channels.reduce((a, c) => a + c.sessions, 0);

  return (
    <div className="an-grid">
      {!data.hasData && (
        <section className="an-card" style={{ gridColumn: '1 / -1' }}>
          <div className="an-empty">
            <BarChart3 strokeWidth={1.3} aria-hidden />
            <b>עוד אין מדידות מהאתר</b>
            <p>המדידה פועלת רק אצל גולשים שאישרו מדידה בבאנר העוגיות. ברגע שיהיה גולש כזה, הכניסות, הלחיצות והפניות יופיעו כאן. פניות שהתקבלו מהטופס מוצגות גם בלי מדידה.</p>
          </div>
        </section>
      )}

      <Kpi hero label="מבקרים ייחודיים" Icon={Users} value={fmt(cur.visitors)} cur={cur.visitors} prev={prev.visitors} spark={sp.visitors} />
      <Kpi label="ביקורים באתר" Icon={UsersRound} value={fmt(cur.sessions)} cur={cur.sessions} prev={prev.sessions} spark={sp.sessions} />
      <Kpi label="צפיות בעמודים" Icon={Eye} value={fmt(cur.pageviews)} cur={cur.pageviews} prev={prev.pageviews} spark={sp.pageviews} />
      <Kpi label="משך ביקור ממוצע" Icon={Clock3} value={cur.avgDurationS ? fmtDur(cur.avgDurationS).replace(/ (שנ׳|דק׳)/, '') : '—'} unit={cur.avgDurationS ? (cur.avgDurationS < 60 ? 'שנ׳' : 'דק׳') : ''} cur={cur.avgDurationS} prev={prev.avgDurationS} />

      <Kpi label="פניות חדשות" Icon={Inbox} value={fmt(cur.leads)} cur={cur.leads} prev={prev.leads} spark={sp.leads} foot="כל הפניות שנכנסו" href="/site/leads?f=all" />
      <Kpi label="טפסים שהתקבלו" Icon={FileCheck2} value={fmt(cur.convertedSessions)} cur={cur.convertedSessions} prev={prev.convertedSessions} foot="מגולשים שנמדדו" />
      <Kpi label="לחיצות לוואטסאפ" Icon={MessageCircle} value={fmt(cur.whatsapp)} cur={cur.whatsapp} prev={prev.whatsapp} foot="לא בהכרח פנייה" />
      <Kpi label="לחיצות לטלפון" Icon={Phone} value={fmt(cur.phone)} cur={cur.phone} prev={prev.phone} foot="לא בהכרח שיחה" />

      <Kpi label="שיעור המרה" Icon={Target} value={cur.sessions ? String(cur.conversionRate) : '—'} unit={cur.sessions ? '%' : ''} cur={cur.conversionRate} prev={prev.conversionRate} foot="ביקורים שהשאירו פרטים" />
      <div className="an-kpi an-c6">
        <span className="an-kpi__label"><UsersRound strokeWidth={1.6} aria-hidden />מבקרים חדשים וחוזרים</span>
        <span className="an-kpi__value">{fmt(cur.newVisitors)}<small>חדשים</small> <span style={{ opacity: .35 }}>/</span> {fmt(cur.returningVisitors)}<small>חוזרים</small></span>
        <span className="an-hbars__track" aria-hidden><span style={{ display: 'block', height: '100%', width: `${pct(cur.newVisitors, cur.newVisitors + cur.returningVisitors)}%`, background: 'var(--a-acc)', borderRadius: 99 }} /></span>
        <span className="an-kpi__foot"><span>{cur.newVisitors + cur.returningVisitors ? `${pct(cur.newVisitors, cur.newVisitors + cur.returningVisitors)}% חדשים` : 'אין עדיין מדידות'} · בתקופה הקודמת {fmt(prev.newVisitors)} חדשים, {fmt(prev.returningVisitors)} חוזרים</span></span>
      </div>
      <Kpi label="לחיצות למייל" Icon={Mail} value={fmt(cur.email)} cur={cur.email} prev={prev.email} foot="לא בהכרח פנייה" />

      <section className="an-card an-c8" aria-label="פעילות לאורך זמן">
        <h2>
          פעילות לאורך זמן
          <span className="an-seg" role="group" aria-label="מדד בגרף">
            <button type="button" className={metric === 'visitors' ? 'is-on' : ''} onClick={() => setMetric('visitors')}>מבקרים</button>
            <button type="button" className={metric === 'pageviews' ? 'is-on' : ''} onClick={() => setMetric('pageviews')}>צפיות</button>
          </span>
        </h2>
        {noSessions && data.hasData ? <p className="an-empty-line">אין מדידות בטווח שנבחר. אפשר להרחיב את הטווח.</p> : (
          <>
            <AreaChart points={points} aLabel={metric === 'visitors' ? 'מבקרים ייחודיים' : 'צפיות בעמודים'} bLabel={metric === 'visitors' ? 'ביקורים' : 'מבקרים ייחודיים'} markLabel="פניות" />
            <div className="an-legend" style={{ marginTop: 8 }}>
              <span><i style={{ background: 'var(--a-line1)' }} />{metric === 'visitors' ? 'מבקרים ייחודיים' : 'צפיות בעמודים'}</span>
              <span><i style={{ background: 'var(--a-line2)' }} />{metric === 'visitors' ? 'ביקורים' : 'מבקרים ייחודיים'}</span>
              <span><i className="dot" style={{ background: 'var(--a-acc)', boxShadow: '0 0 0 2px var(--a-card), 0 0 0 3px rgba(18,20,17,.25)' }} />יום עם פנייה</span>
            </div>
          </>
        )}
      </section>

      <section className="an-card an-c4" aria-label="מקורות תנועה">
        <h2>מקורות תנועה <Link href="/site/analytics?v=sources" className="an-note" style={{ textDecoration: 'none' }}>לפירוט</Link></h2>
        {chTotal === 0 ? <p className="an-empty-line">אין עדיין ביקורים מדודים.</p> : (
          <div className="an-split">
            <Donut total={chTotal} label="ביקורים" rows={data.channels.map((c) => ({ label: channelLabel(c.channel), n: c.sessions, color: CHANNEL_COLOR[c.channel] ?? '#c9cbd1' }))} />
            <ul>
              {data.channels.map((c) => (
                <li key={c.channel}><i style={{ background: CHANNEL_COLOR[c.channel] ?? '#c9cbd1' }} />{channelLabel(c.channel)}<b>{fmt(c.sessions)}</b><small>{pct(c.sessions, chTotal)}%</small></li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="an-card an-c6" aria-label="עמודים פופולריים">
        <h2>עמודים פופולריים <Link href="/site/analytics?v=pages" className="an-note" style={{ textDecoration: 'none' }}>כל העמודים</Link></h2>
        <HBars rows={data.pages.map((p) => ({ label: pageName(p.path), value: p.views, sub: `${fmt(p.visitors)} מבקרים · ${p.path}` }))} />
      </section>

      <section className="an-card an-c6" aria-label="פעילות אחרונה באתר">
        <h2>פעילות אחרונה באתר <small>מתעדכן אוטומטית</small></h2>
        <Feed initial={live} />
      </section>

      <section className="an-source" style={{ gridColumn: '1 / -1' }}>
        <Info aria-hidden />
        <span>
          <b>מקור המדידה: מדידה פנימית של RIMOV בלבד</b> (טבלאות האירועים והסשנים במסד הנתונים של האתר). אין כאן חיבור ל־Google Analytics, ולכן אין ספירה כפולה.
          {consentTotal > 0 ? <> נמדדים רק גולשים שאישרו מדידה: בתקופה זו {fmt(consent.accept)} אישרו ו־{fmt(consent.reject)} דחו ({pct(consent.accept, consentTotal)}% הסכמה), כך שהמספרים הם אומדן שנמוך מהתנועה בפועל. מספר הפניות נספר מהטפסים עצמם ולכן מלא.</> : <> נמדדים רק גולשים שאישרו מדידה, ולכן המספרים הם אומדן שנמוך מהתנועה בפועל. מספר הפניות נספר מהטפסים עצמם ולכן מלא.</>}
          {data.firstDataAt && <> המדידה הראשונה נרשמה ב־{new Date(data.firstDataAt).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' })}.</>}
        </span>
      </section>
      <p className="an-note" style={{ gridColumn: '1 / -1', display: 'flex', gap: 6, alignItems: 'center' }}><Link2 size={14} aria-hidden /> לחיצה על וואטסאפ, טלפון או מייל היא כוונה בלבד. פנייה נספרת רק כשהטופס נשמר במסד הנתונים.</p>
    </div>
  );
}
