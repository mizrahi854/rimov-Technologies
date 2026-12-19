'use client';

import { Ban, Check, Database, Link2Off, ShieldCheck, Trash2, X } from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';
import { purgeAnalytics, saveAnalyticsSettings } from '@/app/site/analytics/actions';
import { BUSINESS_TYPES, fmt, type AnalyticsSettings } from '@/lib/site/analytics';

const RETENTION = [
  { d: 90, l: '3 חודשים' }, { d: 180, l: '6 חודשים' }, { d: 395, l: '13 חודשים (ברירת מחדל)' }, { d: 730, l: 'שנתיים' }, { d: 1825, l: '5 שנים' },
];

export function SettingsView({ settings, admin, consent }: { settings: AnalyticsSettings; admin: boolean; consent: { accept: number; reject: number } }) {
  const [s, setS] = useState(settings);
  const [retention, setRetention] = useState(settings.retentionDays);
  const [business, setBusiness] = useState(settings.businessType);
  const [before, setBefore] = useState('');
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [notrack, setNotrack] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setNotrack(localStorage.getItem('rimov_notrack') === '1'), 0);
    return () => window.clearTimeout(t);
  }, []);
  const toggleNotrack = () => { const n = !notrack; if (n) localStorage.setItem('rimov_notrack', '1'); else localStorage.removeItem('rimov_notrack'); setNotrack(n); };
  const biz = BUSINESS_TYPES.find((b) => b.id === business) ?? BUSINESS_TYPES[0]!;
  const flash = (ok: boolean, text: string) => { setMsg({ ok, text }); window.setTimeout(() => setMsg(null), 4000); };

  const save = () => start(async () => {
    const r = await saveAnalyticsSettings(retention, business);
    if (r.ok) { setS(r.data); flash(true, 'ההגדרות נשמרו'); } else flash(false, r.error);
  });
  const purgeBefore = () => start(async () => {
    if (!before) return;
    const r = await purgeAnalytics(before, false);
    if (r.ok) { flash(true, `נמחקו ${fmt(r.data.events)} אירועים ו־${fmt(r.data.sessions)} ביקורים`); setBefore(''); setS({ ...s, events: Math.max(0, s.events - r.data.events), sessions: Math.max(0, s.sessions - r.data.sessions) }); } else flash(false, r.error);
  });
  const purgeAll = () => start(async () => {
    const r = await purgeAnalytics(null, true);
    if (r.ok) { flash(true, 'כל נתוני המדידה נמחקו'); setConfirm(''); setS({ ...s, events: 0, sessions: 0, oldest: null }); } else flash(false, r.error);
  });

  return (
    <div className="an-grid">
      <section className="an-card an-c6">
        <h2><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><ShieldCheck size={18} strokeWidth={1.6} aria-hidden />מה נמדד ומה לא</span></h2>
        <ul className="an-list">
          <li><Check aria-hidden />נמדדים רק גולשים שאישרו מדידה בבאנר העוגיות. דחייה או סגירה של הבאנר אינן הסכמה.</li>
          <li><Check aria-hidden />נשמרים: עמוד, מקור הגעה, מכשיר (מובייל/מחשב), גלילה, זמן מעורבות ולחיצות על כפתורים.</li>
          <li className="no"><Ban aria-hidden />לא נשמרים: כתובת IP, סוג דפדפן, הקלדות, סיסמאות, או כל תוכן של טופס.</li>
          <li className="no"><Ban aria-hidden />אין זיהוי סמוי. גולש שלא השאיר פרטים הוא תמיד אנונימי, ומזהה המדידה שלו נמחק כשהוא מבטל הסכמה.</li>
          <li><Check aria-hidden />בוטים וכלי בדיקה (דפדפנים אוטומטיים, סורקים) מסוננים ולא נספרים.</li>
          <li><Check aria-hidden />פרטי פניות זמינים רק למשתמשים מורשים בצוות (מנהל ומכירות). לכל טבלה ב־Supabase מופעל RLS, ואין גישה ישירה מהאתר.</li>
        </ul>
        <p className="an-note" style={{ marginTop: 14 }}>הסכמה בתקופה שנבחרה: {fmt(consent.accept)} אישרו, {fmt(consent.reject)} דחו.</p>
      </section>

      <section className="an-card an-c6">
        <h2><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Link2Off size={18} strokeWidth={1.6} aria-hidden />מקורות נתונים</span></h2>
        <ul className="an-list">
          <li><Check aria-hidden /><span><b>מדידה פנימית של RIMOV</b>: המקור היחיד המוצג כאן. הנתונים נאספים ישירות במסד הנתונים של האתר.</span></li>
          <li className="no"><Ban aria-hidden /><span><b>Google Analytics 4 ו־Search Console</b>: לא מחוברים. הם לא נטענים באתר, ולכן אין ספירה כפולה. אם יחוברו בעתיד, הנתונים יוצגו בנפרד ובסימון מקור, ולא יחוברו למספרים כאן.</span></li>
        </ul>
        <h2 style={{ marginTop: 22 }}>מכשיר זה</h2>
        <label className="an-field" style={{ minHeight: 48, borderRadius: 18, width: '100%', justifyContent: 'space-between' }}>
          <span style={{ color: 'var(--a-ink)', fontWeight: 600 }}>אל תמדוד את הביקורים שלי במכשיר הזה</span>
          <input type="checkbox" checked={notrack} onChange={toggleNotrack} aria-label="השבתת מדידה במכשיר הזה" style={{ width: 22, height: 22, accentColor: '#121411' }} />
        </label>
        <p className="an-note" style={{ marginTop: 8 }}>מומלץ להפעיל בכל מכשיר שלכם, כדי שבדיקות שלכם באתר לא יתערבבו עם גולשים אמיתיים.</p>
      </section>

      <section className="an-card an-c6">
        <h2><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Database size={18} strokeWidth={1.6} aria-hidden />שמירת נתונים וסוג עסק</span></h2>
        <div className="an-form">
          <label>תקופת שמירה של נתוני גלם
            <select value={retention} onChange={(e) => setRetention(Number(e.target.value))} disabled={!admin}>
              {RETENTION.some((r) => r.d === retention) ? null : <option value={retention}>{retention} ימים</option>}
              {RETENTION.map((r) => <option key={r.d} value={r.d}>{r.l}</option>)}
            </select>
            <small>אירועים וביקורים ישנים יותר נמחקים אוטומטית בכל לילה. סיכום היומי (ספירה בלבד, בלי פרטי גולשים) נשמר להשוואות לאורך זמן.</small>
          </label>
          <label>סוג העסק
            <select value={business} onChange={(e) => setBusiness(e.target.value)} disabled={!admin}>
              {BUSINESS_TYPES.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
            </select>
            <small>מדדים פעילים: {biz.modules.join(' · ')}. {biz.id !== 'services' ? 'האתר הנוכחי הוא אתר שירותים, ולכן עבור סוג זה עוד לא נאספים אירועים ייעודיים.' : 'מודולים שאינם רלוונטיים לאתר שירותים (סל קניות, הזמנות, נכסים) לא מוצגים.'}</small>
          </label>
          {admin ? <button type="button" className="an-btn" onClick={save} disabled={pending}>שמירה</button> : <p className="an-note">רק מנהל יכול לשנות הגדרות.</p>}
        </div>
        <p className="an-note" style={{ marginTop: 14 }}>במסד כרגע: {fmt(s.events)} אירועים, {fmt(s.sessions)} ביקורים{s.oldest ? `, החל מ־${new Date(s.oldest).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' })}` : ''}.</p>
      </section>

      <section className="an-card an-c6">
        <h2><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Trash2 size={18} strokeWidth={1.6} aria-hidden />מחיקת נתונים</span></h2>
        {admin ? (
          <div className="an-form">
            <label>מחיקת מדידות לפני תאריך
              <input type="date" value={before} onChange={(e) => setBefore(e.target.value)} max={new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' })} />
            </label>
            <button type="button" className="an-btn an-btn--line" disabled={!before || pending} onClick={purgeBefore}>מחיקת הנתונים שלפני התאריך</button>
            <label style={{ marginTop: 10 }}>מחיקת כל נתוני המדידה
              <input type="text" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="להקלדה: מחיקה" />
              <small>פעולה בלתי הפיכה: נמחקים כל האירועים, הביקורים והסיכום היומי. פניות ב־CRM נשארות, ורק הקישור שלהן לגולש נמחק.</small>
            </label>
            <button type="button" className="an-btn an-btn--danger" disabled={confirm.trim() !== 'מחיקה' || pending} onClick={purgeAll}>מחיקת כל הנתונים</button>
          </div>
        ) : <p className="an-note">רק מנהל יכול למחוק נתוני מדידה.</p>}
      </section>
      {msg && <div className="an-toast" role="status">{msg.ok ? <Check size={16} aria-hidden style={{ verticalAlign: '-3px' }} /> : <X size={16} aria-hidden style={{ verticalAlign: '-3px' }} />} {msg.text}</div>}
    </div>
  );
}
