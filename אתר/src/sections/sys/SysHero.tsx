import { lazy, Suspense, useRef } from 'react'
import { gsap } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { introDone } from '../../components/Intro'
import { Arcs, Chip, StudioBtn } from '../../components/Studio'
import { ArrowLeft, Calendar, Chart, Chat, Layers } from '../../components/Icons'
import '../../styles/nevo-section.css'

const NevoStage = lazy(() => import('../home/nevo/NevoStage'))

/*
  A short centred message, and the working system rising from the bottom edge of the first screen.
  As the page scrolls the window straightens up and fills the width. The window is the live NEVO demo.
*/
export function SysHero() {
  const root = useRef<HTMLElement>(null)
  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ paused: true, defaults: { ease: 'power4.out' } })
        .from('.sh-line > span', { yPercent: 110, duration: 1.1, stagger: 0.1 }, 0)
        .from('.sh-pill', { scaleX: 0.2, opacity: 0, duration: 0.9, transformOrigin: '100% 50%' }, 0.35)
        .from('.sh-tile', { y: -70, rotate: -40, opacity: 0, duration: 0.9, stagger: 0.09, ease: 'back.out(1.5)' }, 0.55)
        .from('.sh-sub, .sh-acts', { y: 20, opacity: 0, duration: 0.8, stagger: 0.08 }, 0.4)
        .from('.sh-rise', { y: 130, opacity: 0, duration: 1.3 }, 0.45)
      introDone.then(() => tl.play())
      gsap.fromTo('.sh-stage', { scale: 0.9, rotateX: 9 }, { scale: 1, rotateX: 0, ease: 'none', transformOrigin: '50% 0%', scrollTrigger: { trigger: '.sh-stage', start: 'top 80%', end: 'top 18%', scrub: 0.5 } })
    })
  }, [])
  return (
    <section className="sh" ref={root} aria-labelledby="sh-title" data-noflow>
      <Arcs />
      <div className="wrap sh-copy">
        <Chip icon={<Layers />}>מערכות בהתאמה אישית</Chip>
        <h1 className="sh-title" id="sh-title">
          <span className="sh-line"><span>מערכת אחת</span></span>
          <span className="sh-line sh-line--b">
            <span>לכל העסק
              <i className="sh-pill" aria-hidden="true"><b className="sh-tile"><Chat /></b><b className="sh-tile"><Calendar /></b><b className="sh-tile"><Chart /></b></i>
            </span>
          </span>
        </h1>
        <p className="sh-sub">לקוחות, מכירות, משימות ואוטומציות במקום אחד. אנחנו בונים את המערכת לפי הדרך שבה אתם כבר עובדים.</p>
        <div className="st-row sh-acts">
          <StudioBtn to="/systems#contact" icon={<ArrowLeft />}>בואו נאפיין מערכת</StudioBtn>
          <StudioBtn to="/demo" tone="light">לנסות דמו חי</StudioBtn>
        </div>
      </div>
      <div className="sh-rise"><div className="sh-persp"><div className="nvs__stage sh-stage"><Suspense fallback={null}><NevoStage /></Suspense></div></div></div>
      <p className="sh-notch"><span>NEVO, מערכת הדגמה שבנינו. כל הנתונים בה לדוגמה.</span></p>
    </section>
  )
}
