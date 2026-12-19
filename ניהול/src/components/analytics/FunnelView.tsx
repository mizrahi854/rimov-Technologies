import { Info } from 'lucide-react';
import { fmt, pct, type Funnel } from '@/lib/site/analytics';

const STAGES: Record<string, { name: string; hint: string }> = {
  visit: { name: 'כניסה לאתר', hint: 'כל ביקור שנמדד' },
  service: { name: 'צפייה בשירות', hint: 'פתיחת שירות או כניסה לעמוד שירות' },
  cta: { name: 'לחיצה ליצירת קשר', hint: 'כפתור יצירת קשר או התקדמות מעבר לו' },
  form_open: { name: 'פתיחת טופס', hint: 'הטופס הופיע במסך או שהחלו למלא אותו' },
  lead: { name: 'השארת פרטים', hint: 'פנייה שנשמרה במסד הנתונים' },
  handled: { name: 'טיפול בפנייה', hint: 'סטטוס שונה מ״חדש״ ב־CRM' },
};
const ORDER = ['visit', 'service', 'cta', 'form_open', 'lead', 'handled'];

export function FunnelView({ f }: { f: Funnel }) {
  const by = Object.fromEntries(f.stages.map((s) => [s.key, s.n]));
  const top = Math.max(1, by.visit ?? 0);
  return (
    <div className="an-grid">
      <section className="an-card an-c8">
        <h2>משפך ההמרות <small>על בסיס ביקורים שנמדדו</small></h2>
        {(by.visit ?? 0) === 0 ? <p className="an-empty-line">עוד אין ביקורים מדודים בטווח הזה, ולכן אין משפך להציג.</p> : (
          <div className="an-funnel">
            {ORDER.map((k, i) => {
              const n = by[k] ?? 0;
              const prev = i === 0 ? n : by[ORDER[i - 1]!] ?? 0;
              const s = STAGES[k]!;
              return (
                <div key={k} style={{ display: 'contents' }}>
                  <div className="an-funnel__row">
                    <div className="an-funnel__name">{s.name}<small>{s.hint}</small></div>
                    <div className="an-funnel__bar"><span style={{ width: `${Math.max(n ? 6 : 0, (n / top) * 100)}%` }}>{fmt(n)}</span></div>
                  </div>
                  {i > 0 && (
                    <div className="an-funnel__step" aria-hidden>
                      <em>{pct(n, prev)}% התקדמו מהשלב הקודם</em>
                      <b>{prev - n > 0 ? `${fmt(prev - n)} נשרו (${pct(prev - n, prev)}%)` : 'ללא נשירה'}</b>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <p className="an-note" style={{ marginTop: 14 }}>כל שלב כולל גם מי שהגיע אליו בלי לעבור בשלב שלפניו (למשל מי שגלל ישר לטופס). לכן ההתקדמות לעולם אינה גדולה מ־100%. השלב האחרון נספר מסטטוס הפנייה ב־CRM.</p>
      </section>
      <section className="an-card an-c4">
        <h2>כוונה לעומת פנייה</h2>
        <div style={{ display: 'grid', gap: 14 }}>
          <div className="an-kpi"><span className="an-kpi__label">לחצו לוואטסאפ</span><span className="an-kpi__value">{fmt(f.whatsapp)}</span><span className="an-kpi__foot">ביקורים עם לחיצה</span></div>
          <div className="an-kpi"><span className="an-kpi__label">לחצו לטלפון</span><span className="an-kpi__value">{fmt(f.phone)}</span><span className="an-kpi__foot">ביקורים עם לחיצה</span></div>
          <div className="an-kpi"><span className="an-kpi__label">התחילו למלא טופס ולא שלחו</span><span className="an-kpi__value">{fmt(f.abandoned)}</span><span className="an-kpi__foot">מתוך {fmt(f.started)} שהתחילו (נטישה משוערת)</span></div>
        </div>
        <p className="an-note" style={{ marginTop: 12, display: 'flex', gap: 8 }}><Info size={16} aria-hidden style={{ flex: 'none', marginTop: 2 }} />לחיצה על וואטסאפ או טלפון נספרת בנפרד ואינה פנייה. פנייה נוצרת רק כשהטופס נשמר.</p>
      </section>
    </div>
  );
}
