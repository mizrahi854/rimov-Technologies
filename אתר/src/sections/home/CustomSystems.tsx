import { useRef } from 'react'
import { gsap, MQ_DESKTOP, MQ_MOBILE } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { RMark } from '../../components/RMark'
import { Bell, Bolt, Calendar, Chart, Check, Form, Layers, Search, Users } from '../../components/Icons'
import { SectionHead } from './SectionHead'

/* Illustration data only — not a customer's numbers. Labelled on screen. */
const KPI = [
  { k: 'הכנסות החודש', v: '₪48,250', d: '+12%' },
  { k: 'לידים חדשים', v: '36', d: '+8' },
  { k: 'משימות פתוחות', v: '14', d: '3 היום' },
  { k: 'פגישות השבוע', v: '9', d: '2 מחר' },
]
const ROWS = [
  { a: 'נ', n: 'נועה כהן', s: 'חדש', c: 's0', v: '₪4,800', t: 'לפני 5 דק׳' },
  { a: 'א', n: 'אבי מזרחי', s: 'בשיחה', c: 's1', v: '₪12,400', t: 'היום' },
  { a: 'ש', n: 'שירן לוי', s: 'הצעה נשלחה', c: 's2', v: '₪7,900', t: 'אתמול' },
  { a: 'מ', n: 'משה פרץ', s: 'נסגר', c: 's3', v: '₪15,600', t: 'יום א׳' },
  { a: 'ד', n: 'דנה אלון', s: 'בשיחה', c: 's1', v: '₪3,250', t: 'יום א׳' },
]
const PIPE = [{ t: 'חדש', n: 12 }, { t: 'בשיחה', n: 8 }, { t: 'הצעה', n: 5 }, { t: 'נסגר', n: 11 }]
const POPS = [
  { k: 'lead', i: <Form />, t: 'ליד חדש התקבל', s: 'טופס באתר · נועה כהן' },
  { k: 'task', i: <Check />, t: 'משימה עודכנה', s: 'הצעת מחיר · הושלמה' },
  { k: 'meet', i: <Calendar />, t: 'פגישה נקבעה', s: 'יום ג׳ · 10:30' },
  { k: 'auto', i: <Bolt />, t: 'תהליך אוטומטי הושלם', s: 'תזכורת נשלחה ללקוח' },
]
const BENEFITS = [
  { t: 'התאמה מלאה לתהליכי העסק', s: 'שדות, שלבים, הרשאות ומסכים לפי הדרך שבה אתם עובדים.' },
  { t: 'כל המידע במקום אחד', s: 'לקוחות, משימות, מסמכים ונתונים במסך אחד במקום חמישה כלים.' },
  { t: 'פחות עבודה ידנית', s: 'תזכורות, עדכונים והעברת מידע שקורים לבד.' },
  { t: 'מערכת שגדלה איתכם', s: 'אפשר להוסיף מודולים ויכולות כשהעסק צריך אותם.' },
]

// revenue line, 12 points, drawn once
const REV = [22, 28, 26, 34, 31, 40, 38, 47, 44, 55, 52, 63]
const revPath = REV.map((v, i) => `${i === 0 ? 'M' : 'L'}${(i / (REV.length - 1)) * 300},${100 - v * 1.3}`).join(' ')

function CrmWindow() {
  return (
    <div className="cs-app" aria-hidden="true">
      <aside className="cs-side">
        <span className="cs-logo"><RMark /></span>
        {[['ראשי', <Layers key="a" />], ['לידים', <Form key="b" />], ['לקוחות', <Users key="c" />], ['משימות', <Check key="d" />], ['יומן', <Calendar key="e" />], ['דוחות', <Chart key="f" />]].map(([t, ic], i) => (
          <span key={t as string} className={`cs-nav${i === 0 ? ' is-on' : ''}`}>{ic}<small>{t}</small></span>
        ))}
        <span className="cs-me">ר</span>
      </aside>
      <div className="cs-main">
        <div className="cs-top">
          <b>סקירה כללית</b>
          <span className="cs-search"><Search />חיפוש לקוח, ליד או משימה</span>
          <span className="cs-bell"><Bell /><i /></span>
        </div>
        <div className="cs-kpis">
          {KPI.map((k) => (
            <div key={k.k} className="cs-kpi cs-load">
              <small>{k.k}</small>
              <b className="en">{k.v}</b>
              <em className="en">{k.d}</em>
            </div>
          ))}
        </div>
        <div className="cs-mid">
          <div className="cs-card cs-rev cs-load">
            <p className="cs-h">הכנסות · 12 חודשים</p>
            <svg viewBox="0 0 300 100" preserveAspectRatio="none">
              <defs><linearGradient id="cs-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff6800" stopOpacity=".22" /><stop offset="1" stopColor="#ff6800" stopOpacity="0" /></linearGradient></defs>
              {[25, 50, 75].map((y) => <line key={y} x1="0" x2="300" y1={y} y2={y} className="cs-grid" />)}
              <path d={`${revPath} L300,100 L0,100 Z`} fill="url(#cs-area)" className="cs-area" />
              <path d={revPath} className="cs-line" pathLength={1} />
            </svg>
          </div>
          <div className="cs-card cs-pipe cs-load">
            <p className="cs-h">צינור לידים</p>
            <ul>
              {PIPE.map((p) => (
                <li key={p.t}><span>{p.t}</span><i><i style={{ width: `${(p.n / 12) * 100}%` }} /></i><b className="en">{p.n}</b></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="cs-bottom">
          <div className="cs-card cs-table cs-load">
            <p className="cs-h">לקוחות אחרונים</p>
            <div className="cs-tr cs-th"><span>לקוח</span><span>סטטוס</span><span>שווי</span><span>פעילות</span></div>
            {ROWS.map((r) => (
              <div key={r.n} className="cs-tr cs-row">
                <span className="cs-who"><i>{r.a}</i>{r.n}</span>
                <span><em className={`cs-st ${r.c}`}>{r.s}</em></span>
                <span className="en">{r.v}</span>
                <span className="cs-t">{r.t}</span>
              </div>
            ))}
          </div>
          <div className="cs-card cs-tasks cs-load">
            <p className="cs-h">משימות להיום</p>
            {[['לחזור לנועה כהן', true], ['לשלוח הצעה לשירן', true], ['לעדכן חוזה · משה', false], ['פגישת צוות 16:00', false]].map(([t, d]) => (
              <p key={t as string} className={`cs-task${d ? ' is-done' : ''}`}><i>{d && <Check />}</i>{t}</p>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/*
  Custom business systems. White room, one large system window. As it scrolls in, the frame lands, the sidebar
  slides in, the numbers and the chart load, the table fills row by row, and four glass notifications come out of the
  window to show what the system does on its own. Scrubbed on desktop (no pin); a short reveal on phones.
*/
export function CustomSystems() {
  const root = useRef<HTMLElement>(null)
  useGsap(root, () => {
    const q = gsap.utils.selector(root)
    const mm = gsap.matchMedia()
    const build = (scrub: number | boolean, start: string, end: string) => {
      const tl = gsap.timeline({ defaults: { ease: 'power2.out' }, scrollTrigger: { trigger: q('.cs-stage')[0], start, end, scrub } })
      tl.fromTo(q('.cs-app'), { y: 70, rotateX: 14, scale: 0.94, autoAlpha: 0 }, { y: 0, rotateX: 0, scale: 1, autoAlpha: 1, duration: 1.2 }, 0)
        .fromTo(q('.cs-side'), { xPercent: 100, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1, duration: 0.8 }, 0.6)
        .fromTo(q('.cs-load'), { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, stagger: 0.12 }, 0.9)
        .fromTo(q('.cs-line'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.1, ease: 'none' }, 1.3)
        .fromTo(q('.cs-area'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 }, 1.6)
        .fromTo(q('.cs-pipe li > i > i'), { scaleX: 0 }, { scaleX: 1, duration: 0.7, stagger: 0.08 }, 1.4)
        .fromTo(q('.cs-row'), { x: -14, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.4, stagger: 0.1 }, 1.7)
        .fromTo(q('.cs-pop'), { x: (i: number) => (i % 2 ? -60 : 60), y: 30, scale: 0.8, autoAlpha: 0 }, { x: 0, y: 0, scale: 1, autoAlpha: 1, duration: 0.8, stagger: 0.32, ease: 'back.out(1.4)' }, 2.3)
      return tl
    }
    mm.add(MQ_DESKTOP, () => { build(0.6, 'top 88%', 'center 50%') })
    mm.add(MQ_MOBILE, () => { build(false, 'top 75%', 'bottom top') })
  })

  return (
    <section className="h2s cs2" id="systems-home" ref={root} aria-labelledby="cs2-title" data-noflow>
      <div className="wrap">
        <SectionHead
          id="cs2-title"
          eyebrow="Custom business systems"
          title={<>העסק שלכם. <strong>המערכת שלכם.</strong></>}
          text={<>לא כל עסק עובד באותה צורה. אז למה כולם צריכים להתאים את עצמם לאותה תוכנה?<br /><br />אנחנו מפתחים מערכות ניהול שמותאמות לתהליכים, לצוות ולצרכים של העסק שלכם. הכל במקום אחד, בצורה פשוטה, ברורה ונוחה לעבודה.</>}
          link={{ to: '/systems', label: 'לכל המערכות שלנו' }}
        />
        <div className="cs-stage">
          <CrmWindow />
          {POPS.map((p) => (
            <div key={p.k} className={`cs-pop cs-pop--${p.k}`} aria-hidden="true">
              <span className="cs-pop__i">{p.i}</span>
              <span><b>{p.t}</b><small>{p.s}</small></span>
            </div>
          ))}
          <p className="cs-demo">ממשק להמחשה · נתוני דמה</p>
        </div>
        <ul className="cs-benefits">
          {BENEFITS.map((b, i) => (
            <li key={b.t} data-rv="item">
              <span className="en">0{i + 1}</span>
              <b>{b.t}</b>
              <p>{b.s}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
