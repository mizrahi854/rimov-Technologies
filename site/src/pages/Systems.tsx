import { Fragment, useRef } from 'react'
import { usePageMeta } from '../lib/meta'
import { gsap, MQ_DESKTOP } from '../lib/gsap'
import { useGsap } from '../lib/useGsap'
import { Dashboard } from '../sections/crm/Dashboard'
import { LeadJourney, PipeVisual, TaskVisual } from '../sections/crm/CrmSequence'
import { SectionHead, PrimaryCta, Steps } from '../components/PageBits'
import { TLink } from '../components/Transition'
import { Faq, type QA } from '../components/Faq'
import { Wordmark } from '../components/Wordmark'
import { Bolt, Camera, Chart, Users } from '../components/Icons'

function SysHero() {
  const root = useRef<HTMLElement>(null)
  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ defaults: { ease: 'power4.out' } })
      tl.from('.sysh__badge', { y: 16, opacity: 0, duration: 0.7 })
        .from('.sysh__title .crm__word', { yPercent: 110, duration: 1, stagger: 0.05 }, '-=0.4')
        .from('.sysh__sub, .sysh__btns', { y: 20, opacity: 0, duration: 0.8, stagger: 0.08 }, '-=0.6')
        .from('.sysh__laptop', { y: 80, rotateX: 18, opacity: 0, duration: 1.4, ease: 'expo.out' }, '-=0.6')
        .from('.sysh__pop', { scale: 0.8, opacity: 0, duration: 0.9, stagger: 0.12, ease: 'back.out(1.4)' }, '-=0.8')
    })
    mm.add(MQ_DESKTOP, () => {
      gsap.to('.sysh__pop--a', { y: -60, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } })
      gsap.to('.sysh__pop--b', { y: -110, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } })
      gsap.to('.sysh__pop--c', { y: -30, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } })
    })
  })
  const words = (s: string) => s.split(' ').map((w, i) => (<Fragment key={i}><span className="crm__wm"><span className="crm__word">{w}</span></span>{' '}</Fragment>))
  return (
    <section className="sysh" ref={root} aria-labelledby="sysh-title">
      <div className="sysh__bg" aria-hidden="true" />
      <div className="wrap sysh__intro">
        <span className="sysh__badge"><span className="tag-lime">CRM</span> מערכות בהתאמה אישית לעסקים</span>
        <h1 className="sysh__title h-display" id="sysh-title">
          <span className="crm__ln">{words('כל הלקוחות, המכירות')}</span>
          <span className="crm__ln">{words('והמשימות במקום אחד')}</span>
        </h1>
        <p className="sysh__sub lead">מערכת CRM שנבנית סביב תהליך העבודה שלכם: לידים, צנרת מכירה, משימות ודוחות, בממשק נקי שנוח לעבוד בו כל יום.</p>
        <div className="sysh__btns">
          <PrimaryCta>מתחילים לאפיין</PrimaryCta>
          <TLink to="#demo" className="btn-ghost">להדגמה החיה</TLink>
        </div>
      </div>
      <div className="wrap">
        <div className="sysh__stage" aria-hidden="true">
          <div className="sysh__laptop">
            <div className="sysh__screen">
              <div className="sysh__app">
                <div className="sysh__nav"><Wordmark title={null} /><span /><span /><span /><em /></div>
                <p className="sysh__hl">ניהול לידים ומכירות<br />במקום אחד</p>
                <div className="sysh__row">
                  <div className="sysh__card"><small>לידים חדשים</small><b className="en">24</b><i /></div>
                  <div className="sysh__card sysh__card--chart">{[5, 7, 4, 8, 6, 9, 7].map((h, i) => <span key={i} style={{ height: `${h * 10}%` }} />)}</div>
                  <div className="sysh__card"><small>משימות היום</small><b className="en">7</b><i /></div>
                </div>
              </div>
            </div>
            <div className="sysh__base" />
          </div>
          <div className="sysh__pop sysh__pop--a"><small>שיעור סגירה</small><b className="en">18%</b><span className="sysh__chip en">+1.4%</span></div>
          <div className="sysh__pop sysh__pop--b"><span className="sysh__ava">ד</span><span><b>דנה לוי</b><small>ליד חדש · טופס באתר</small></span></div>
          <div className="sysh__pop sysh__pop--c"><small>צנרת</small><div className="sysh__mini">{[4, 3, 2, 1].map((n, i) => <span key={i} style={{ flex: n }} />)}</div></div>
          <span className="sysh__demo demo-badge">נתוני דוגמה</span>
        </div>
      </div>
    </section>
  )
}

const CONTACTS = [
  ['דנה לוי', 'סטודיו לעיצוב פנים', 'טופס באתר', 'ליד חדש'],
  ['נועה ברק', 'קליניקה', 'טופס באתר', 'בשיחה'],
  ['יוסי מזרחי', 'חנות כלי בית', 'הפניה', 'הצעת מחיר'],
  ['רון אלון', 'חברת הסעות', 'שיחה', 'לקוח'],
]

function ContactsVisual() {
  return (
    <div className="ctv" role="img" aria-label="רשימת אנשי קשר לדוגמה">
      <div className="ctv__h"><span>שם</span><span>עסק</span><span>מקור</span><span>סטטוס</span></div>
      {CONTACTS.map(([n, b, s, st], i) => (
        <div className="ctv__r" key={n}>
          <span className="ctv__n"><i>{n[0]}</i>{n}</span><span>{b}</span><span>{s}</span>
          <span className={`ctv__st${i === 3 ? ' is-won' : ''}`}>{st}</span>
        </div>
      ))}
    </div>
  )
}

const AUTOMATIONS = [
  { when: 'נכנס ליד מטופס באתר', then: 'נפתח כרטיס ליד ונשלחת התראה לצוות' },
  { when: 'ליד לא טופל 24 שעות', then: 'נוצרת תזכורת לאחראי' },
  { when: 'עסקה עברה ל"נסגר"', then: 'נפתחת משימת קליטה ללקוח' },
]

function ReportsVisual() {
  return (
    <div className="rpv" role="img" aria-label="דוחות לדוגמה: מקורות לידים, שלבי צנרת ופעילות חודשית">
      <div className="rpv__card">
        <p>מקורות לידים</p>
        <div className="rpv__donut"><svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="15.9" fill="none" stroke="#efefed" strokeWidth="6" /><circle cx="21" cy="21" r="15.9" fill="none" stroke="#101010" strokeWidth="6" strokeDasharray="46 54" strokeDashoffset="25" /><circle cx="21" cy="21" r="15.9" fill="none" stroke="#b8e81a" strokeWidth="6" strokeDasharray="30 70" strokeDashoffset="79" /></svg></div>
        <ul><li><i style={{ background: '#101010' }} />טופס באתר</li><li><i style={{ background: '#b8e81a' }} />הפניות</li><li><i style={{ background: '#d9d9d6' }} />אחר</li></ul>
      </div>
      <div className="rpv__card rpv__card--wide">
        <p>משפך מכירה</p>
        {[['ליד חדש', 100], ['בשיחה', 64], ['הצעת מחיר', 38], ['נסגר', 18]].map(([l, w]) => (
          <div className="rpv__fun" key={l as string}><span>{l}</span><i style={{ width: `${w}%` }} /></div>
        ))}
      </div>
    </div>
  )
}

const SYS_FAQ: QA[] = [
  { q: 'במה מערכת מותאמת שונה ממערכת מדף?', a: 'מערכת מדף מגיעה עם מבנה קבוע שצריך להתאים את העסק אליו. מערכת מותאמת נבנית סביב השלבים, השדות והתהליכים שלכם. לפעמים הפתרון הנכון הוא דווקא התאמה של כלי קיים, ואת זה בודקים יחד באפיון.' },
  { q: 'אפשר להעביר נתונים ממערכת קיימת או מאקסל?', a: 'ברוב המקרים כן. בודקים את מבנה הנתונים הקיים ומתכננים העברה מסודרת כחלק מהפרויקט.' },
  { q: 'האם המערכת עובדת גם בנייד?', a: 'כן. הממשק מתוכנן כך שאפשר לעבוד איתו גם מהטלפון, למשל לעדכן ליד או לסמן משימה בדרך.' },
  { q: 'אילו חיבורים אפשר לעשות?', a: 'זה תלוי בכלים שאתם משתמשים בהם. טפסים באתר הם החיבור הנפוץ ביותר. חיבורים לערוצים נוספים נבדקים לפי האפשרויות של כל פלטפורמה ומוגדרים בכל פרויקט בנפרד.' },
]

export default function Systems() {
  usePageMeta('מערכות CRM בהתאמה אישית | RIMOV Technologies', 'מערכות CRM וניהול מותאמות לעסקים: לידים ואנשי קשר, צנרת מכירה, משימות ותזכורות, אוטומציות ודוחות. הדגמה עם נתוני דוגמה.')
  return (
    <>
      <SysHero />

      <section className="section sys-demo" id="demo" aria-labelledby="demo-title">
        <div className="wrap">
          <SectionHead eyebrow="Live demo" id="demo-title" title="נסו את הממשק בעצמכם" lead="לחצו על ליד כדי לפתוח את הכרטיס שלו, העבירו אותו לשלב הבא או סמנו משימה. זו הדגמה מקומית עם נתוני דוגמה: שום דבר לא נשמר ואין חיבור למערכת אמיתית." center />
          <div className="crm__frame sys-demo__frame" data-rv="visual">
            <div className="crm__glow" aria-hidden="true" />
            <Dashboard interactive id="sys-dash" />
          </div>
        </div>
      </section>

      <section className="section bento-sec" aria-labelledby="features-title">
        <div className="wrap">
          <SectionHead eyebrow="Features" id="features-title" title="מה המערכת מנהלת בשבילכם" lead="ארבעה בסיסים שכמעט כל עסק צריך. כל אחד מהם נבנה לפי האופן שבו אתם עובדים." />
          <div className="bento" data-rv-group>
            <article className="bento__cell bento__cell--wide" data-rv="visual">
              <div className="bento__copy"><span className="bento__ico"><Users /></span><h3 className="h-3">לידים ואנשי קשר</h3><p>כל הפרטים, ההיסטוריה וההערות של כל לקוח במקום אחד, עם חיפוש וסינון מהירים.</p></div>
              <ContactsVisual />
            </article>
            <article className="bento__cell" data-rv="visual">
              <div className="bento__copy"><span className="bento__ico"><Chart /></span><h3 className="h-3">צנרת מכירה</h3><p>שלבים שמתאימים לתהליך שלכם, ותמונה ברורה של כל עסקה פתוחה.</p></div>
              <PipeVisual />
            </article>
            <article className="bento__cell" data-rv="visual">
              <div className="bento__copy"><span className="bento__ico"><Bolt /></span><h3 className="h-3">משימות ותזכורות</h3><p>לכל ליד צעד הבא. תזכורות כדי לחזור בזמן, בלי לנהל רשימות בצד.</p></div>
              <TaskVisual />
            </article>
            <article className="bento__cell bento__cell--wide bento__cell--dark on-dark" data-rv="visual">
              <div className="bento__copy"><span className="bento__ico"><Bolt /></span><h3 className="h-3">אוטומציות לדוגמה</h3><p>פעולות שחוזרות על עצמן קורות לבד. כל אוטומציה מוגדרת לפי הצרכים של הפרויקט.</p></div>
              <ul className="auto">
                {AUTOMATIONS.map((a) => (
                  <li key={a.when}><span className="auto__k">כאשר</span><b>{a.when}</b><span className="auto__arrow" aria-hidden="true" /><span className="auto__k">אז</span><b>{a.then}</b></li>
                ))}
              </ul>
            </article>
          </div>
        </div>
      </section>

      <section className="section sys-journey" aria-labelledby="journey-title">
        <div className="wrap sys-journey__grid">
          <SectionHead eyebrow="Website → CRM" id="journey-title" title="מהטופס באתר ישר לצנרת" lead="כשהאתר והמערכת מחוברים, פנייה מהאתר נפתחת כליד חדש עם משימה לחזור ללקוח. החיבור מוגדר בכל פרויקט, לפי המערכות שבשימוש." />
          <div className="sys-journey__stage" data-rv="visual"><LeadJourney /></div>
          <aside className="social-note" data-rv="item">
            <span className="social-note__ico"><Camera /></span>
            <div>
              <b>ופניות מרשתות חברתיות?</b>
              <p>אפשר לתכנן גם קליטה של פניות מאינסטגרם, פייסבוק או וואטסאפ. האפשרות תלויה בפלטפורמה ובחשבון העסקי, ולכן היא נבדקת בכל פרויקט לגופו.</p>
            </div>
          </aside>
        </div>
      </section>

      <section className="section sys-reports" aria-labelledby="reports-title">
        <div className="wrap sys-reports__grid">
          <SectionHead eyebrow="Reports" id="reports-title" title="דוחות שעונים על שאלות אמיתיות" lead="מאיפה מגיעים הלידים? איפה עסקאות נתקעות? דשבורד שמראה את מה שחשוב לכם, בלי לייצא לאקסל." />
          <div data-rv="visual"><span className="demo-badge" style={{ marginBottom: 14 }}>נתוני דוגמה</span><ReportsVisual /></div>
        </div>
      </section>

      <section className="section sys-steps" aria-labelledby="sys-steps-title">
        <div className="wrap">
          <SectionHead eyebrow="How we tailor it" id="sys-steps-title" title="איך בונים מערכת שמתאימה לכם" />
          <Steps items={[
            { t: 'מיפוי התהליך', d: 'יושבים יחד וממפים איך פנייה הופכת ללקוח אצלכם היום, ומה מעכב.' },
            { t: 'אפיון מסכים', d: 'מגדירים שלבים, שדות, הרשאות ודוחות, ומציגים את המסכים לפני הפיתוח.' },
            { t: 'בנייה והטמעה', d: 'בונים, מחברים את מה שצריך ומעבירים נתונים קיימים.' },
            { t: 'הדרכה ושיפור', d: 'מדריכים את הצוות וממשיכים לשפר לפי השימוש בפועל.' },
          ]} />
        </div>
      </section>

      <Faq items={SYS_FAQ} title="שאלות על מערכות" id="sys-faq" />
    </>
  )
}
