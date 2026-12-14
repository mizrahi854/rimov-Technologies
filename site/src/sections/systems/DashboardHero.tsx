import { useRef } from 'react'
import { gsap, MQ_DESKTOP } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { SxBtn } from './bits'
import { CrmApp } from './CrmApp'
import { DemoStage } from './Walkthrough'

/*
  Product-first opening (pacing after Raycast, staging after Attio): one headline, one line, the buttons,
  and the CRM window already rising into the bottom of the first screen. Scroll moves the same windows into
  place at slightly different speeds; nothing is pinned, so the page simply continues afterwards.
*/
export function DashboardHero() {
  const root = useRef<HTMLElement>(null)
  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.dh__head > *', { y: 12, opacity: 0, duration: 0.42, stagger: 0.06, ease: 'power2.out', clearProps: 'transform,opacity' })
    })
    mm.add(MQ_DESKTOP, () => {
      const st = { trigger: '.dh__stage', start: 'top bottom', end: 'top 12%', scrub: 0.5 }
      gsap.fromTo('.dh__main', { y: 22, scale: 0.97 }, { y: 0, scale: 1, ease: 'none', scrollTrigger: st })
      gsap.fromTo('.dh-win--feed', { y: 190 }, { y: 0, ease: 'none', scrollTrigger: st })
      gsap.fromTo('.dh-win--next', { y: 260 }, { y: 0, ease: 'none', scrollTrigger: st })
      gsap.fromTo('.dh__lines', { opacity: 0.35 }, { opacity: 1, ease: 'none', scrollTrigger: st })
    })
  })

  return (
    <section className="dh" ref={root} aria-labelledby="dh-title">
      <div className="dh__head sx-wrap">
        <h1 className="dh__title" id="dh-title">כל העסק. <span className="sx-mark">מערכת אחת.</span></h1>
        <p className="dh__sub">לידים, תורים, משימות וגבייה במערכת שבנויה לפי הדרך שבה אתם עובדים.</p>
        <div className="dh__btns">
          <SxBtn to="#contact">לקביעת שיחת אפיון</SxBtn>
          <SxBtn to="#map" tone="light">לראות את המערכות בפעולה</SxBtn>
        </div>
      </div>

      <div className="dh__stage" id="crm">
        <div className="dh__lines" aria-hidden="true" />
        <aside className="dh-win dh-win--feed" aria-label="פניות אחרונות, נתוני דוגמה">
          <p className="dh-win__h"><b>פניות אחרונות</b><span className="en">3</span></p>
          <ul>
            <li><i>ד</i><span><b>דנה לוי</b><small>טופס באתר · עיצוב סלון</small></span><em className="en">09:12</em></li>
            <li><i>א</i><span><b>אורי בן דוד</b><small>הפניה · שיפוץ מטבח</small></span><em>אתמול</em></li>
            <li><i>ר</i><span><b>רון אלון</b><small>שיחה נכנסת · ייעוץ</small></span><em>יום א׳</em></li>
          </ul>
        </aside>
        <aside className="dh-win dh-win--next" aria-label="מעקבים קרובים, נתוני דוגמה">
          <p className="dh-win__h"><b>מעקבים קרובים</b></p>
          <ul>
            <li><span><b>רון אלון</b><small>שיחת המשך</small></span><em className="en">10:00</em></li>
            <li><span><b>מיכל שגיא</b><small>הצגת הצעה</small></span><em className="en">15:00</em></li>
          </ul>
        </aside>
        <div className="dh__main">
          <DemoStage name="crm" title="RIMOV CRM · לידים ומכירות"><CrmApp /></DemoStage>
        </div>
      </div>
    </section>
  )
}
