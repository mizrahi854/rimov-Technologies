'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Insta } from '@/app/crm/(owner)/goals/GoalsView';
import { Bars, HBars } from '@/app/crm/_components/os';
import { Button, Tabs } from '@/app/crm/_components/ui';
import { date, dateShort } from '@/lib/crm/format';
import { addDays, CHANNEL, daysBetween, type Growth } from '@/lib/crm/os';
import { SOURCE_LABEL } from '@/lib/site/types';

export function GrowthView({ g, days }: { g: Growth; days: number }) {
  const router = useRouter();
  const [insta, setInsta] = useState(false);
  const follow = g.metrics.filter((m) => m.metric === 'instagram_followers').sort((a, b) => a.day.localeCompare(b.day)), last = follow.at(-1);
  // long ranges are read week by week
  const size = days > 90 ? 30 : days > 30 ? 7 : 1;
  const by = new Map(g.days.map((d) => [d.day, d.n]));
  const bars = Array.from({ length: Math.ceil((daysBetween(g.from, g.to) + 1) / size) }, (_, i) => { const a = addDays(g.from, i * size), z = addDays(a, size - 1) > g.to ? g.to : addDays(a, size - 1); let value = 0; for (let d = a; d <= z; d = addDays(d, 1)) value += by.get(d) ?? 0; return { key: a, label: dateShort(a), full: size === 1 ? date(a) : `${dateShort(a)} עד ${dateShort(z)}`, value }; });
  const label = (s: string) => (SOURCE_LABEL as Record<string, string>)[s] ?? s;
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>צמיחה</h1></div><div className="page-head__end"><Button onClick={() => setInsta(true)}>עדכון עוקבים</Button></div></div>
      <div className="os-bar"><Tabs label="תקופה" value={String(days)} onChange={(v) => router.replace(`/marketing/growth?days=${v}`, { scroll: false })} items={[{ value: '7', label: 'שבוע' }, { value: '30', label: '30 יום' }, { value: '90', label: '3 חודשים' }, { value: '365', label: 'שנה' }]} /></div>
      <dl className="os-tiles">
        <div><dt>כניסות לאתר</dt><dd className="num">{g.visits.toLocaleString('he-IL')}</dd><p>{g.visitors.toLocaleString('he-IL')} אנשים שאישרו מדידה</p></div><div><dt>פניות</dt><dd className="num">{g.leads}</dd><p>{g.siteLeads} מהאתר</p></div><div><dt>הפכו ללקוחות</dt><dd className="num">{g.won}</dd><p>{g.leads ? `${Math.round((g.won / g.leads) * 1000) / 10}% מהפניות` : 'אין פניות בתקופה'}</p></div>
        <div><dt>תכנים שפורסמו</dt><dd className="num">{g.published}</dd><p>{g.reach ? `חשיפה ${g.reach.toLocaleString('he-IL')}, לפי מה שהזנת` : 'עוד לא הוזנה חשיפה'}</p></div><div><dt>עוקבים באינסטגרם</dt><dd className="num">{last ? last.value.toLocaleString('he-IL') : '—'}</dd><p>{last ? `נכון ל־${date(last.day)}` : 'מזינים ביד'}</p></div>
      </dl>
      <section className="card card--pad" style={{ marginBottom: 14 }}><h2 className="h3">כניסות לאתר</h2><Bars key={days} name="כניסות לאתר" items={bars} /></section>
      <div className="os-two"><section className="card card--pad"><h2 className="h3" style={{ marginBottom: 14 }}>מאיפה הגיעו לאתר</h2><HBars empty="אין עדיין כניסות בתקופה הזאת" rows={g.channels.map((c) => ({ name: CHANNEL[c.name] ?? c.name, value: c.n }))} /></section>
        <section className="card card--pad"><h2 className="h3" style={{ marginBottom: 14 }}>מאיפה הגיעו הפניות</h2><HBars empty="אין פניות בתקופה הזאת" rows={g.sources.map((s) => ({ name: label(s.name), value: s.n, note: s.won ? `${s.won} נסגרו` : undefined }))} /></section>
        {follow.length > 1 ? <section className="card card--pad"><h2 className="h3">עוקבים באינסטגרם</h2><Bars name="עוקבים" items={follow.slice(-20).map((m) => ({ key: m.day, label: dateShort(m.day), full: date(m.day), value: m.value }))} /></section> : null}</div>
      {insta ? <Insta today={g.today} last={last?.value ?? null} onClose={() => setInsta(false)} /> : null}
    </>
  );
}
