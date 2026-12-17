import { useRef, type ReactNode } from 'react'
import { gsap, MQ_DESKTOP, MQ_MOBILE } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { TLink } from '../../components/Transition'
import { Calendar, Chart, Check, Form, Globe, Users } from '../../components/Icons'
import '../../styles/robot.css'

/*
  One floating interface card per system the /systems page demonstrates: a dark frame with a label and a white
  panel inside, like a piece of the real screen. Numbers are the same demo numbers the chapters below start from.
*/
const SERVICES: { key: string; title: string; icon: ReactNode; body: ReactNode }[] = [
  {
    key: 'cal', title: 'תורים היום', icon: <Calendar />,
    body: <p className="rsc__panel rsc__slots"><span className="en">10:00</span><span className="en is-on">11:00</span><span className="en">12:30</span><span className="en">15:00</span></p>,
  },
  {
    key: 'data', title: 'לידים לפי מקור', icon: <Chart />,
    body: (
      <div className="rsc__panel">
        <p className="rsc__kpi"><b className="en">267</b><span>לידים ב־90 יום</span></p>
        <ul className="rsc__bars">
          {[['אתר', 140], ['וואטסאפ', 76], ['הפניה', 51]].map(([t, v]) => (
            <li key={t}><span>{t}</span><i><i style={{ width: `${(+v / 140) * 100}%` }} /></i><b className="en">{v}</b></li>
          ))}
        </ul>
      </div>
    ),
  },
  {
    key: 'crm', title: 'לידים חדשים', icon: <Form />,
    body: (
      <ul className="rsc__panel rsc__list">
        <li><i>ד</i><span><b>דנה לוי</b><small>טופס באתר</small></span><em>עכשיו</em></li>
        <li><i>א</i><span><b>אורי בן דוד</b><small>הפניה</small></span><em>אתמול</em></li>
        <li><i>ר</i><span><b>רון אלון</b><small>שיחה נכנסת</small></span><em>יום א׳</em></li>
      </ul>
    ),
  },
  {
    key: 'bill', title: 'גבייה', icon: <Check />,
    body: (
      <div className="rsc__panel">
        <p className="rsc__kpi"><b className="en">₪9,900</b><span>נגבה החודש · <span className="en">41%</span> מהיעד</span></p>
        <svg className="rsc__spark" viewBox="0 0 120 30" aria-hidden="true"><polyline points="0,24 20,22 40,19 60,17 80,13 100,9 120,6" /></svg>
      </div>
    ),
  },
  {
    key: 'ops', title: 'שיפוץ מטבח', icon: <Users />,
    body: (
      <div className="rsc__panel">
        <p className="rsc__row"><span>התקדמות</span><b className="en">42%</b></p>
        <i className="rsc__bar"><i style={{ width: '42%' }} /></i>
        <p className="rsc__note">משימה שובצה לאבי</p>
      </div>
    ),
  },
  {
    key: 'site', title: 'עמודי האתר', icon: <Globe />,
    body: (
      <ul className="rsc__panel rsc__table">
        <li><span>עמוד הבית</span><em>מפורסם</em></li>
        <li><span>פרויקטים</span><em className="is-draft">טיוטה</em></li>
        <li><span>שירותים</span><em>מפורסם</em></li>
      </ul>
    ),
  },
]

/**
  The robot chapter (home + /systems). On black: a headline, then the robot as a grey line drawing. Scrolling lifts it,
  lights its lines white while the system cards drift up around it at different depths, then it turns into the real robot.
  Scrubbed by scroll, so scrolling back retraces it. Phones: robot, then a stack of cards. Reduced motion: final state.
*/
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
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          // starts while the headline is still on screen, ends when the pinned stage lets go
          trigger: track, start: 'top 75%', end: () => `bottom ${top() + stage.offsetHeight}px`,
          scrub: 0.5, invalidateOnRefresh: true,
        },
      })
      // the robot is there from the start as a grey drawing; scrolling lifts it and lights its lines up white
      tl.fromTo(q('.rs__fig'), { yPercent: 10, scale: 0.9 }, { yPercent: 0, scale: 1, duration: 4.2, ease: 'power1.out' }, 0)
        .fromTo(q('.rs__lines'), { opacity: 0.38, filter: 'drop-shadow(0 0 0px rgba(255,255,255,0))' }, { opacity: 1, filter: 'drop-shadow(0 0 6px rgba(255,255,255,.35))', duration: 3.6 }, 0.2)
      // cards drift up into place at different speeds, so they sit at different depths
      items.forEach((el, i) => {
        const depth = [1, 0.7, 1.25, 0.85, 1.4, 1.1][i] ?? 1
        tl.fromTo(el, { y: 260 * depth, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 3.4, ease: 'power2.out' }, 0.4 + i * 0.22)
      })
      // then the drawing becomes the robot, in place
      tl.to(q('.rs__lines'), { autoAlpha: 0, duration: 1.4 }, 5.2)
        .fromTo(q('.rs__robot'), { autoAlpha: 0, scale: 0.985 }, { autoAlpha: 1, scale: 1, duration: 1.4 }, 5)
        .fromTo(q('.rs__glow'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.6 }, 5)
        .set({}, {}, 10) // 0–4.2 drawing and cards · 5–6.6 becomes the robot · → 10 held
    })

    mm.add(MQ_MOBILE, () => {
      // no pinning on touch: the drawing turns into the robot while it crosses the screen, cards rise as they arrive
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: q('.rs__fig')[0], start: 'top 85%', end: 'bottom 40%', scrub: 0.4 } })
        .fromTo(q('.rs__lines'), { opacity: 0.38 }, { opacity: 1, duration: 1.4 }, 0)
        .to(q('.rs__lines'), { autoAlpha: 0, duration: 0.8 }, 1.8)
        .fromTo(q('.rs__robot'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 }, 1.7)
        .fromTo(q('.rs__glow'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 }, 1.7)
      items.forEach((el) => {
        gsap.fromTo(el, { y: 28, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 96%', end: 'top 78%', scrub: 0.3 } })
      })
    })
  })

  return (
    <section className={`rs${short ? ' rs--short' : ''}`} ref={root} aria-labelledby="rs-title">
      <header className="rs__head">
        {heading}
        <p className="rs__sub">לידים, תורים, צוות, גבייה ותוכן. כל מה שקורה בעסק, במערכת אחת שנבנית לפי הדרך שלכם.</p>
        {!short && <TLink to="#map" className="rs__cta">לכל המערכות</TLink>}
      </header>
      <div className="rs__track">
        <div className="rs__stage">
          <div className="rs__fig">
            <span className="rs__glow" aria-hidden="true" />
            <img className="rs__lines" src="/media/systems/robot-lines.webp" alt="" width={1086} height={1448} loading="lazy" decoding="async" />
            <img className="rs__robot" src="/media/systems/robot.webp" alt="" width={1086} height={1448} loading="lazy" decoding="async" />
          </div>
          <ul className="rs__cards">
            {SERVICES.map((s) => (
              <li className={`rs__item rs__item--${s.key}`} key={s.key}>
                <TLink to={`${linkBase}#${s.key === 'crm' ? 'crm' : `map-${s.key}`}`} className="rsc">
                  <span className="rsc__h"><span className="rsc__i">{s.icon}</span><b>{s.title}</b></span>
                  {s.body}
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
