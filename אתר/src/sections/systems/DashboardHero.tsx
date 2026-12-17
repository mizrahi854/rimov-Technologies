import { useRef, useState } from 'react'
import { gsap, MQ_DESKTOP } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { Calendar, Chart, Check, Form, Globe, Users } from '../../components/Icons'
import { SxBtn } from './bits'
import { CrmApp } from './CrmApp'
import { DemoStage } from './Walkthrough'

/* What a business can choose to run on its system: the principle "built around you", made tangible. */
const MODULES = [
  { key: 'leads', label: 'לידים ומכירות', icon: <Form /> },
  { key: 'cal', label: 'תורים ויומן', icon: <Calendar /> },
  { key: 'team', label: 'צוות ומשימות', icon: <Users /> },
  { key: 'bill', label: 'גבייה ותשלומים', icon: <Check /> },
  { key: 'site', label: 'אתר ותוכן', icon: <Globe /> },
  { key: 'data', label: 'דוחות ונתונים', icon: <Chart /> },
]

/*
  One message, one question, one product. A big two-line headline, a short line, then "what does your business
  need to run?" as selectable tiles; the answer is echoed back and leads to the call. The CRM window rises below.
*/
export function DashboardHero() {
  const root = useRef<HTMLElement>(null)
  const [picked, setPicked] = useState<string[]>(['leads', 'cal'])
  const toggle = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))
  const names = MODULES.filter((m) => picked.includes(m.key)).map((m) => m.label)

  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.dh__head > *', { y: 14, opacity: 0, duration: 0.45, stagger: 0.06, ease: 'power2.out', clearProps: 'transform,opacity' })
      gsap.from('.dh-chip', { scale: 0.6, opacity: 0, duration: 0.5, stagger: 0.12, delay: 0.5, ease: 'back.out(1.6)', clearProps: 'transform,opacity' })
    })
    mm.add(MQ_DESKTOP, () => {
      gsap.fromTo('.dh__main', { y: 40, scale: 0.97 }, { y: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '.dh__stage', start: 'top bottom', end: 'top 15%', scrub: 0.5 } })
    })
  })

  return (
    <section className="dh" ref={root} aria-labelledby="dh-title">
      {/* small live moments around the headline, like cursors in a shared workspace */}
      <div className="dh__chips" aria-hidden="true">
        <span className="dh-chip dh-chip--a"><i />ליד חדש · דנה לוי</span>
        <span className="dh-chip dh-chip--b"><i />תור אושר · <span className="en">11:00</span></span>
        <span className="dh-chip dh-chip--c"><i /><span className="en">₪3,480</span> התקבלו</span>
      </div>

      <div className="dh__head sx-wrap">
        <p className="dh__tag">מערכות CRM בהתאמה אישית</p>
        <h1 className="dh__title" id="dh-title">
          <span className="dh__l1">מערכת אחת</span>
          <span className="dh__l2">לכל מה שהעסק מנהל</span>
        </h1>
        <p className="dh__sub">אנחנו בונים לכם מערכת לפי הדרך שבה אתם עובדים, ולא להפך. הכול במקום אחד, ברור ומעודכן.</p>

        <fieldset className="dh__pick">
          <legend>מה העסק שלכם צריך לנהל?</legend>
          <div className="dh__tiles">
            {MODULES.map((m) => (
              <label key={m.key} className="dh-tile">
                <input type="checkbox" checked={picked.includes(m.key)} onChange={() => toggle(m.key)} />
                <span className="dh-tile__box" aria-hidden="true"><Check /></span>
                <span className="dh-tile__i" aria-hidden="true">{m.icon}</span>
                <span className="dh-tile__t">{m.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="dh__go">
          <SxBtn to="#contact" tone="lime">לבנות לי מערכת</SxBtn>
          <p className="dh__echo" aria-live="polite">
            {names.length ? <>נבנה לכם מערכת עם <b>{names.join(', ')}</b></> : 'בחרו מה לנהל, ונבנה סביב זה'}
          </p>
        </div>
      </div>

      <div className="dh__stage" id="crm">
        <div className="dh__main">
          <DemoStage name="crm" title="RIMOV CRM · לידים ומכירות"><CrmApp /></DemoStage>
        </div>
      </div>
    </section>
  )
}
