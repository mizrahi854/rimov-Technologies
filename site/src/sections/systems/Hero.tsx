import { useRef } from 'react'
import { gsap, MQ_DESKTOP } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { Arcs, SxBtn, SxTitle } from './bits'

/* Illustrative numbers only — the badge on the composition says so. */
const DEALS = [
  { label: 'פניות חדשות', n: 12, c: 'var(--sx-ink)' },
  { label: 'בטיפול', n: 9, c: 'var(--lime-deep)' },
  { label: 'הצעה נשלחה', n: 6, c: '#8d9093' },
  { label: 'נסגרו', n: 3, c: '#d6d8d4' },
]
const TOTAL = DEALS.reduce((a, d) => a + d.n, 0)

function Donut() {
  const R = 15.915 // circumference 100
  let acc = 0
  return (
    <svg className="sxh-donut" viewBox="0 0 42 42" aria-hidden="true">
      <circle cx="21" cy="21" r={R} fill="none" stroke="#efefec" strokeWidth="7" />
      {DEALS.map((d) => {
        const len = (d.n / TOTAL) * 100
        const el = <circle key={d.label} cx="21" cy="21" r={R} fill="none" stroke={d.c} strokeWidth="7" strokeDasharray={`${len - 0.8} ${100 - len + 0.8}`} strokeDashoffset={25 - acc} />
        acc += len
        return el
      })}
      <text x="21" y="20.5" textAnchor="middle" className="sxh-donut__n">{TOTAL}</text>
      <text x="21" y="26.5" textAnchor="middle" className="sxh-donut__s">עסקאות</text>
    </svg>
  )
}

export function SysHero() {
  const root = useRef<HTMLElement>(null)
  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // short, readable entrance: copy rises, cards settle within ~1s; nothing blocks the CTAs
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      tl.from('.sxh__copy > *', { y: 22, opacity: 0, duration: 0.6, stagger: 0.07 })
        .from('.sxh-card', { y: 28, opacity: 0, scale: 0.97, duration: 0.55, stagger: 0.1, clearProps: 'transform' }, 0.15)
        .from('.sxh-donut circle + circle', { strokeDasharray: '0 100', duration: 0.7, stagger: 0.06, ease: 'power2.out' }, 0.35)
    })
    mm.add(MQ_DESKTOP, () => {
      const st = { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true }
      gsap.to('.sxh-card--lead', { yPercent: -18, ease: 'none', scrollTrigger: st })
      gsap.to('.sxh-card--todo', { yPercent: -34, ease: 'none', scrollTrigger: st })
    })
  })

  return (
    <section className="sxh" ref={root} aria-labelledby="sxh-title">
      <Arcs variant="hero" />
      <div className="sx-wrap sxh__grid">
        <div className="sxh__copy">
          <SxTitle as="h1" id="sxh-title" boldFirst bold="כל העסק. מערכת אחת." light="בנויה בדיוק לדרך שבה אתם עובדים." className="sxh__title" />
          <p className="sxh__lead">
            הליד נכנס, <b>מישהו בצוות מקבל אחריות</b>, הצעת המחיר נשלחת ואתם יודעים <b>בדיוק מה הצעד הבא</b>.
            אנחנו בונים מערכות CRM, מערכות ניהול לאתרים וכלי תפעול שמחברים את העבודה הזאת למקום אחד.
          </p>
          <div className="sxh__btns">
            <SxBtn to="#contact">לקביעת שיחת אפיון</SxBtn>
            <SxBtn to="#map" tone="light">לראות את המערכות בפעולה</SxBtn>
          </div>
        </div>

        <div className="sxh__stage" role="img" aria-label="המחשת ממשק עם נתוני דוגמה: מצב עסקאות, פנייה חדשה מהאתר ותזכורת לחזור ללקוח מחר בעשר">
          <div className="sxh-card sxh-card--deals" aria-hidden="true">
            <div className="sxh-card__h"><b>מצב עסקאות</b><span>החודש</span></div>
            <div className="sxh-deals">
              <Donut />
              <ul className="sxh-legend">
                {DEALS.map((d) => (
                  <li key={d.label}><i style={{ background: d.c }} /><span>{d.label}</span><b className="en">{d.n}</b></li>
                ))}
              </ul>
            </div>
          </div>

          <div className="sxh-card sxh-card--lead" aria-hidden="true">
            <span className="sxh-lead__dot" />
            <div className="sxh-lead__top"><small>פנייה חדשה מהאתר</small><em>לפני 4 דק׳</em></div>
            <div className="sxh-lead__who"><span className="sxh-ava">ד</span><span><b>דנה לוי</b><small>סטודיו לעיצוב פנים</small></span></div>
            <dl className="sxh-lead__meta">
              <div><dt>מקור</dt><dd>טופס צור קשר</dd></div>
              <div><dt>סטטוס</dt><dd><span className="sx-chip sx-chip--new">חדש · ממתין לשיוך</span></dd></div>
            </dl>
          </div>

          <div className="sxh-card sxh-card--todo" aria-hidden="true">
            <span className="sxh-todo__ico"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg></span>
            <span><b>לחזור ללקוח מחר ב־<span className="en">10:00</span></b><small>דנה לוי · שיחת המשך</small></span>
          </div>

          <span className="sx-demo sxh__demo">נתוני המחשה</span>
        </div>
      </div>
    </section>
  )
}
