import { MessageCircle, Mail, MousePointerClick, Phone, Sparkles } from 'lucide-react';
import { DEVICE_LABEL, fmt, pct, type Behavior } from '@/lib/site/analytics';
import { HBars } from './charts';

export function BehaviorView({ b }: { b: Behavior }) {
  const total = b.byType.reduce((a, t) => a + t.n, 0);
  const empty = total === 0;
  return (
    <div className="an-grid">
      {empty && (
        <section className="an-card" style={{ gridColumn: '1 / -1' }}>
          <div className="an-empty"><MousePointerClick strokeWidth={1.3} aria-hidden /><b>עוד אין התנהגות מדודה בטווח הזה</b><p>כשגולשים שאישרו מדידה יפתחו שירותים, יפתחו פרויקטים ויקליקו על כפתורי יצירת קשר, תראו כאן מה מעורר בהם את ההתעניינות הגדולה ביותר.</p></div>
        </section>
      )}
      <section className="an-card an-c6">
        <h2><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Sparkles size={17} strokeWidth={1.6} aria-hidden />שירותים שמעניינים ביותר</span><small>פתיחות של שירות בעמוד הבית</small></h2>
        <HBars empty="עוד לא נפתח שירות על ידי גולש שנמדד." rows={b.services.map((s) => ({ label: s.target, value: s.n, sub: `${fmt(s.visitors)} מבקרים` }))} />
      </section>
      <section className="an-card an-c6">
        <h2>פרויקטים שנפתחו <small>תיקיות העבודות</small></h2>
        <HBars empty="עוד לא נפתח פרויקט על ידי גולש שנמדד." rows={b.projects.map((s) => ({ label: s.target, value: s.n, sub: `${fmt(s.visitors)} מבקרים` }))} />
      </section>
      <section className="an-card an-c6">
        <h2>כפתורי יצירת קשר <small>CTA</small></h2>
        <HBars empty="עוד לא נלחץ כפתור יצירת קשר." rows={b.ctas.map((s) => ({ label: s.target, value: s.n, sub: `${fmt(s.visitors)} מבקרים` }))} />
      </section>
      <section className="an-card an-c6">
        <h2>לחיצות אחרות</h2>
        <HBars empty="אין לחיצות נוספות." rows={b.clicks.map((s) => ({ label: s.target, value: s.n }))} />
      </section>
      <section className="an-card an-c4">
        <h2>פניות ישירות <small>כוונה, לא פנייה</small></h2>
        <ul className="an-split" style={{ display: 'grid', gap: 14 }}>
          <li style={{ display: 'flex', gap: 10, alignItems: 'center' }}><MessageCircle size={18} strokeWidth={1.6} aria-hidden />וואטסאפ<b style={{ marginInlineStart: 'auto' }}>{fmt(b.contacts.whatsapp)}</b></li>
          <li style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Phone size={18} strokeWidth={1.6} aria-hidden />טלפון<b style={{ marginInlineStart: 'auto' }}>{fmt(b.contacts.phone)}</b></li>
          <li style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Mail size={18} strokeWidth={1.6} aria-hidden />מייל<b style={{ marginInlineStart: 'auto' }}>{fmt(b.contacts.email)}</b></li>
        </ul>
        <p className="an-note" style={{ marginTop: 12 }}>לחיצה אינה בהכרח פנייה: היא מופרדת מפניות שהתקבלו בפועל במסד הנתונים.</p>
      </section>
      <section className="an-card an-c4">
        <h2>גלילה בעמודים <small>מתוך {fmt(b.scroll.sessions)} ביקורים</small></h2>
        <HBars rows={[
          { label: '25%', value: b.scroll.s25, sub: `${pct(b.scroll.s25, b.scroll.sessions)}% מהביקורים` },
          { label: '50%', value: b.scroll.s50, sub: `${pct(b.scroll.s50, b.scroll.sessions)}% מהביקורים` },
          { label: '75%', value: b.scroll.s75, sub: `${pct(b.scroll.s75, b.scroll.sessions)}% מהביקורים` },
          { label: '100%', value: b.scroll.s100, sub: `${pct(b.scroll.s100, b.scroll.sessions)}% מהביקורים` },
        ]} />
      </section>
      <section className="an-card an-c4">
        <h2>טופס יצירת קשר</h2>
        <HBars rows={[
          { label: 'הטופס הופיע במסך', value: b.form.viewed },
          { label: 'התחילו למלא', value: b.form.started },
          { label: 'נטישה משוערת', value: b.form.abandoned, color: '#ff9a73' },
          { label: 'שלחו בהצלחה', value: b.form.submitted, color: '#34d27b' },
        ]} />
        <p className="an-note" style={{ marginTop: 12 }}>נטישה = התחילו למלא ולא שלחו. לא נשמר שום תוכן שהוקלד.</p>
        <h2 style={{ marginTop: 18 }}>מכשירים</h2>
        <HBars rows={b.devices.map((d) => ({ label: DEVICE_LABEL[d.device] ?? d.device, value: d.n }))} />
      </section>
    </div>
  );
}
