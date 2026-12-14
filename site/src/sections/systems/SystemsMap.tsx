import { useRef, useState, type KeyboardEvent } from 'react'
import { gsap, prefersReducedMotion } from '../../lib/gsap'
import { Arcs, DemoTag, SxBtn } from './bits'
import { BillingDemo, CalendarDemo, CrmDemo, OpsDemo, SiteDemo } from './Demos'
import { DataDemo } from './DataDemo'

const TABS = [
  {
    key: 'crm', label: 'CRM ולידים', title: 'כל פנייה, עם תיק ופעולה הבאה',
    problem: 'פניות שנשכחות בוואטסאפ ובפתקים, ואף אחד לא יודע מי חוזר למי.',
    points: ['פניות מהאתר ומערוצים נוספים', 'תיק לקוח עם היסטוריה', 'הצעת מחיר מתוך התיק'],
    hint: 'נסו: העבירו את דנה לוי ל״בטיפול״ ושלחו לה הצעה.',
    cta: { to: '/demo', label: 'לפתוח את דמו ה-CRM המלא' }, Demo: CrmDemo,
  },
  {
    key: 'cal', label: 'תורים ויומן', title: 'הלקוח קובע, היומן מתעדכן',
    problem: 'טלפונים והודעות רק כדי למצוא שעה, ותורים כפולים.',
    points: ['בחירת שירות ושעה מהטלפון', 'אישור מיידי ללקוח', 'יומן שבועי שכל הצוות רואה'],
    hint: 'נסו: בחרו שירות ושעה, אשרו, וראו את התור נכנס ליומן.',
    cta: { to: '#contact', label: 'לדבר על מערכת תורים' }, Demo: CalendarDemo,
  },
  {
    key: 'ops', label: 'תפעול וצוות', title: 'משימה מהפתיחה עד הסיום',
    problem: 'לא ברור מי בדרך, מי הגיע ומה כבר נסגר.',
    points: ['פתיחת משימה', 'שיבוץ לאיש צוות', 'יציאה, הגעה וסיום מהשטח'],
    hint: 'נסו: פתחו משימה, שבצו אותה וקדמו את הסטטוס.',
    cta: { to: '#contact', label: 'לדבר על מערכת תפעול' }, Demo: OpsDemo,
  },
  {
    key: 'bill', label: 'גבייה', title: 'רואים מי שילם ומה עוד פתוח',
    problem: 'כסף שמחכה בחוץ כי אף אחד לא עוקב אחרי מה שלא שולם.',
    points: ['יתרה פתוחה בזמן אמת', 'רישום תשלום', 'הפרדה בין ממתין לשולם'],
    hint: 'נסו: רשמו תשלום וראו את היתרה והגרף משתנים יחד.',
    cta: { to: '#contact', label: 'לדבר על מערכת גבייה' }, Demo: BillingDemo,
  },
  {
    key: 'site', label: 'ניהול אתר ותוכן', title: 'האתר מתעדכן ממסך ניהול',
    problem: 'כל תיקון קטן באתר מחכה למישהו שיעשה אותו.',
    points: ['בחירת אזור בעמוד', 'עריכת טקסט ותמונה', 'תצוגה מקדימה לפני פרסום'],
    hint: 'נסו: שנו כותרת או תמונה וראו את התצוגה המקדימה.',
    cta: { to: '#catalog', label: 'למערכות ניהול לאתרים' }, Demo: SiteDemo,
  },
  {
    key: 'data', label: 'דשבורד נתונים', title: 'המספרים של העסק במסך אחד',
    problem: 'נתונים שמפוזרים בגיליונות ולא עוזרים להחליט.',
    points: ['מגמה לאורך זמן', 'השוואה בין מקורות', 'חלוקה לפי סטטוס'],
    hint: 'נסו: החליפו טווח תאריכים וראו את הכול מתעדכן.',
    cta: { to: '#contact', label: 'לדבר על דשבורד לעסק' }, Demo: DataDemo,
  },
] as const

export function SystemsMap() {
  const [active, setActive] = useState(0)
  const [resets, setResets] = useState(() => TABS.map(() => 0))
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const panels = useRef<(HTMLDivElement | null)[]>([])

  const select = (i: number, focus = false) => {
    if (i === active) { if (focus) tabs.current[i]?.focus(); return }
    setActive(i)
    if (focus) tabs.current[i]?.focus()
    tabs.current[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    const p = panels.current[i]
    if (p && !prefersReducedMotion()) {
      gsap.fromTo(p.querySelectorAll('.sxm-anim'), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.42, stagger: 0.06, ease: 'power3.out', overwrite: true })
    }
  }

  // RTL tablist: the next tab sits to the LEFT, so ArrowLeft moves forward
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = TABS.length
    const map: Record<string, number> = { ArrowLeft: (active + 1) % n, ArrowRight: (active - 1 + n) % n, Home: 0, End: n - 1 }
    if (!(e.key in map)) return
    e.preventDefault()
    select(map[e.key], true)
  }

  return (
    <section className="sxm" id="map" aria-labelledby="sxm-title">
      <div className="sxm__band on-dark">
        <Arcs variant="band" />
        <div className="sx-wrap sxm__head">
          <h2 className="sx-t sx-t--c" id="sxm-title">
            <span className="sx-t__l">מה הייתם רוצים</span>
            <span className="sx-t__b sx-t__b--lime">לנהל טוב יותר?</span>
          </h2>
          <p className="sxm__q">בחרו תחום ונסו את מערכת הדמו שלו</p>
          <div className="sxm__tabs" role="tablist" aria-label="תחומי מערכות" onKeyDown={onKey}>
            {TABS.map((t, i) => (
              <button
                key={t.key}
                ref={(el) => { tabs.current[i] = el }}
                type="button"
                role="tab"
                id={`sxm-tab-${t.key}`}
                aria-selected={i === active}
                aria-controls={`sxm-panel-${t.key}`}
                tabIndex={i === active ? 0 : -1}
                className="sxm__tab"
                onClick={() => select(i)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="sx-wrap">
        <div className="sxm__panel">
          {TABS.map((t, i) => {
            const on = i === active
            const { Demo } = t
            return (
              <div
                key={t.key}
                ref={(el) => { panels.current[i] = el }}
                role="tabpanel"
                id={`sxm-panel-${t.key}`}
                aria-labelledby={`sxm-tab-${t.key}`}
                className={`sxm__pane${on ? ' is-on' : ''}`}
                inert={!on}
                tabIndex={on ? 0 : -1}
              >
                <div className="sxm__copy sxm-anim">
                  <h3 className="sxm__title"><span className="sx-mark">{t.title}</span></h3>
                  <p className="sxm__problem">{t.problem}</p>
                  <ul className="sxm__points">{t.points.map((p) => <li key={p}>{p}</li>)}</ul>
                  <p className="sxm__hint">{t.hint}</p>
                  <SxBtn to={t.cta.to} size="sm">{t.cta.label}</SxBtn>
                </div>
                <div className="sxm__demo sxm-anim">
                  <div className="sxm__demo-bar">
                    <DemoTag>מערכת דמו · נתוני דוגמה</DemoTag>
                    <button type="button" className="sxm__reset" onClick={() => setResets((r) => r.map((v, k) => (k === i ? v + 1 : v)))}>
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" /></svg>
                      איפוס הדמו
                    </button>
                  </div>
                  <Demo reset={resets[i]} />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
