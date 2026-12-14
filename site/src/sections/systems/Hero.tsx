import { useRef } from 'react'
import { gsap, MQ_DESKTOP } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { Calendar, Chart, Check, Users } from '../../components/Icons'
import { Arcs, SxBtn, SxTitle } from './bits'
import { EventCard, NewLeadCard } from './LeadCard'

/* Layout position without transforms, so the flight can be measured at any moment. */
function box(el: HTMLElement) {
  let x = 0, y = 0
  for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop }
  return { x, y, w: el.offsetWidth }
}

export function SysHero() {
  const root = useRef<HTMLElement>(null)
  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
      tl.from('.hx__copy > *', { y: 22, opacity: 0, duration: 0.6, stagger: 0.07 })
        .from('.hx__robot', { y: 36, opacity: 0, duration: 0.9 }, 0.05)
        .from('.hx__item', { y: 24, opacity: 0, scale: 0.95, duration: 0.55, stagger: 0.09, clearProps: 'transform,opacity' }, 0.3)
    })
    mm.add(MQ_DESKTOP, () => {
      const q = gsap.utils.selector(root)
      const from = q('.hx__item--lead')[0] as HTMLElement | undefined
      const fly = q('.hx__fly')[0] as HTMLElement | undefined
      const to = document.querySelector<HTMLElement>('[data-lead-slot] .hx-card')
      const slot = document.querySelector<HTMLElement>('[data-lead-slot]')
      if (!from || !fly || !to || !slot) return
      gsap.set(to, { opacity: 0 })
      gsap.set(fly, { transformOrigin: '0 0' })
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root.current, start: 'top top', endTrigger: slot, end: 'center 62%',
          scrub: 0.45, invalidateOnRefresh: true,
          // once it lands, the board's own card takes over (and becomes clickable)
          onUpdate: (s) => slot.classList.toggle('is-landed', s.progress > 0.985),
        },
      })
      tl.to(fly, { x: () => box(to).x - box(from).x, ease: 'power2.inOut', duration: 1 }, 0)
        .to(fly, { y: () => box(to).y - box(from).y, ease: 'power1.inOut', duration: 1 }, 0)
        .to(fly, { scale: () => box(to).w / box(from).w, ease: 'power1.in', duration: 1 }, 0)
        .to(q('.hx__item:not(.hx__item--lead) .hx-card'), { opacity: 0.28, scale: 0.93, duration: 0.5, ease: 'none' }, 0.05)
        .to(to, { opacity: 1, duration: 0.05, ease: 'none' }, 0.95)
        .to(fly, { opacity: 0, duration: 0.02, ease: 'none' }, 0.98)
      return () => slot.classList.remove('is-landed')
    })
  })

  return (
    <section className="hx" ref={root} aria-labelledby="hx-title">
      <div className="hx__bg" aria-hidden="true"><Arcs variant="hero" /></div>
      <div className="sx-wrap hx__grid">
        <div className="hx__copy">
          <SxTitle as="h1" id="hx-title" boldFirst bold="כל העסק. מערכת אחת." light="בנויה בדיוק לדרך שבה אתם עובדים." className="hx__title" />
          <p className="hx__lead">
            אנחנו בונים מערכות <b>בהתאמה לעסק שלכם</b>: לידים שלא נופלים בין הכיסאות, תורים שנקבעים לבד ביומן,
            משימות צוות עם אחראי, וגבייה שרואים בה מי שילם ומי עוד לא.
          </p>
          <div className="hx__btns">
            <SxBtn to="#contact">לקביעת שיחת אפיון</SxBtn>
            <SxBtn to="#map" tone="light">לראות את המערכות בפעולה</SxBtn>
          </div>
        </div>

        <div className="hx__stage">
          <div className="hx__halo" aria-hidden="true" />
          <img className="hx__robot" src="/media/systems/robot.webp" alt="" width={1086} height={1448} fetchPriority="high" />
          <ul className="hx__cards" aria-label="אירועים לדוגמה שהמערכת קולטת">
            <li className="hx__item hx__item--lead"><span className="hx__fly"><NewLeadCard /></span></li>
            <li className="hx__item hx__item--appt"><EventCard icon={<Calendar />} title="תור נקבע" meta="יום ג׳ 11:00 · פגישת ייעוץ" /></li>
            <li className="hx__item hx__item--team"><EventCard icon={<Users />} title="משימת צוות" meta="התקנה · שובצה ליוסי" /></li>
            <li className="hx__item hx__item--pay"><EventCard tone="ink" icon={<Check />} title="תשלום התקבל" meta={<><span className="en">₪3,480</span> · גל שיווק</>} /></li>
            <li className="hx__item hx__item--sum">
              <EventCard icon={<Chart />} title="סיכום היום" meta="12 לידים · 5 תורים">
                <span className="hx-card__bars" aria-hidden="true">{[38, 55, 44, 70, 62, 100].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</span>
              </EventCard>
            </li>
          </ul>
          <span className="sx-demo hx__demo">נתוני המחשה</span>
        </div>
      </div>
    </section>
  )
}
