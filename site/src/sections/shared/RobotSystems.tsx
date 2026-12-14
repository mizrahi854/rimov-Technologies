import { useRef, type ReactNode } from 'react'
import { gsap, MQ_DESKTOP, MQ_MOBILE } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { TLink } from '../../components/Transition'
import { Calendar, Chart, Check, Form, Globe, Users } from '../../components/Icons'
import { EventCard } from '../systems/LeadCard'
import '../../styles/robot.css'

/* One card per system group the /systems page really demonstrates; `key` is its tab there. */
const SERVICES = [
  { key: 'crm', title: 'CRM ומכירות', state: 'ליד חדש: דנה לוי', icon: <Form />, tone: 'accent' as const },
  { key: 'cal', title: 'תורים ויומן', state: 'תור נקבע ל־11:00', icon: <Calendar /> },
  { key: 'ops', title: 'פרויקטים וצוות', state: 'משימה שובצה לאבי', icon: <Users /> },
  { key: 'bill', title: 'גבייה', state: 'תשלום התקבל ₪3,480', icon: <Check />, tone: 'ink' as const },
  { key: 'site', title: 'ניהול אתר ותוכן', state: 'עמוד עודכן', icon: <Globe /> },
  { key: 'data', title: 'דוחות ונתונים', state: '12 לידים חדשים היום', icon: <Chart /> },
]

/** The robot alone first; the systems come out from behind it as you scroll. Shared by home and /systems. */
export function RobotSystems({ heading, linkBase = '', short = false, children }: { heading: ReactNode; linkBase?: string; short?: boolean; children?: ReactNode }) {
  const root = useRef<HTMLElement>(null)

  useGsap(root, () => {
    const q = gsap.utils.selector(root)
    const track = q('.rs__track')[0] as HTMLElement
    const stage = q('.rs__stage')[0] as HTMLElement
    const items = q('.rs__item') as HTMLElement[]
    const mm = gsap.matchMedia()

    mm.add(MQ_DESKTOP, () => {
      const top = () => parseFloat(getComputedStyle(stage).top) || 0
      // the point behind the upper torso that every card starts from
      const dx = (el: HTMLElement) => stage.offsetWidth / 2 - (el.offsetLeft + el.offsetWidth / 2)
      const dy = (el: HTMLElement) => stage.offsetHeight * 0.56 - (el.offsetTop + el.offsetHeight / 2)
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: track, start: () => `top ${top()}px`, end: () => `+=${track.offsetHeight - stage.offsetHeight}`,
          scrub: 0.4, invalidateOnRefresh: true,
        },
      })
      tl.fromTo(q('.rs__robot'), { y: 10 }, { y: 0, duration: 2 }, 0)
      items.forEach((el, i) => {
        const at = 2.2 + Math.floor(i / 2) * 1.5 + (i % 2) * 0.22
        const side = i % 2 ? -1 : 1
        tl.fromTo(el,
          { x: () => dx(el), y: () => dy(el), scale: 0.76, rotation: 6 * side, filter: 'blur(6px)' },
          { x: 0, y: 0, scale: 1, rotation: 0, filter: 'blur(0px)', duration: 1.3, ease: 'power2.out' }, at)
          .fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, at)
      })
      tl.set({}, {}, 10) // 0–2.2 robot alone · 2.2–7.7 three pairs · → 10 held, then the section scrolls on
    })

    mm.add(MQ_MOBILE, () => {
      // no pinning on touch: each card slides down from behind the robot as its row arrives
      items.forEach((el) => {
        gsap.fromTo(el, { y: -110, scale: 0.8, autoAlpha: 0 }, {
          y: 0, scale: 1, autoAlpha: 1, ease: 'power2.out',
          scrollTrigger: { trigger: el.parentElement, start: () => `top+=${el.offsetTop} 94%`, end: '+=190', scrub: 0.3, invalidateOnRefresh: true },
        })
      })
    })
  })

  return (
    <section className={`rs${short ? ' rs--short' : ''}`} ref={root} aria-labelledby="rs-title">
      <header className="rs__head">{heading}</header>
      <div className="rs__track">
        <div className="rs__stage">
          <img className="rs__robot" src="/media/systems/robot.webp" alt="" width={1086} height={1448} loading="lazy" decoding="async" />
          <ul className="rs__cards">
            {SERVICES.map((s) => (
              <li className={`rs__item rs__item--${s.key}`} key={s.key}>
                <TLink to={`${linkBase}#${s.key === 'crm' ? 'crm' : `map-${s.key}`}`} className="rs__link">
                  <EventCard icon={s.icon} tone={s.tone} title={s.title} meta={s.state} />
                </TLink>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {children}
    </section>
  )
}
