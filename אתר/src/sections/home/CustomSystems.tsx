import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowLeft } from '../../components/Icons'
import { LiquidCta } from '../../components/LiquidCta'
import { TLink, scrollToHash } from '../../components/Transition'
import { gsap } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import '../../styles/nevo-section.css'

const NevoStage = lazy(() => import('./nevo/NevoStage'))

/*
  Custom business systems, shown by NEVO: a demo product that works in front of the visitor.
  The stage (markup, styles, timeline) is its own chunk, fetched when the section is about one screen away;
  its height is reserved in CSS so nothing below it moves. As the visitor scrolls, the demo opens up gradually
  (scale and rise, scrubbed to the scroll, no pinning). The buttons appear once the demo has been on screen for a while.
*/
export function CustomSystems() {
  const box = useRef<HTMLDivElement>(null)
  const section = useRef<HTMLElement>(null)
  const [near, setNear] = useState(false)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '900px 0px' })
    io.observe(box.current!)
    return () => io.disconnect()
  }, [])

  // the call to action waits until the demo has had a few seconds of the screen; a visitor who scrolls straight to
  // the buttons sees them at once
  const acts = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let timer = 0
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(timer)
      if (e.isIntersecting) timer = window.setTimeout(() => { setShown(true); io.disconnect(); reach.disconnect() }, 4500)
    }, { threshold: 0.2 })
    const reach = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); reach.disconnect() } }, { threshold: 0.5 })
    io.observe(box.current!)
    reach.observe(acts.current!)
    return () => { clearTimeout(timer); io.disconnect(); reach.disconnect() }
  }, [])

  useGsap(box, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(box.current!, { scale: 0.9, yPercent: 7, opacity: 0.55 }, {
        scale: 1, yPercent: 0, opacity: 1, ease: 'none', transformOrigin: '50% 0%',
        scrollTrigger: { trigger: box.current!, start: 'top 96%', end: 'top 42%', scrub: 0.6 },
      })
    })
  }, [])

  return (
    <section className="h2s nvs" id="systems-home" aria-labelledby="nvs-title" data-noflow ref={section}>
      <div className="wrap">
        <header className="shd shd--center nvs__head">
          <h2 className="shd__title" id="nvs-title" data-rv="title">העסק שלכם. <strong>המערכת שלכם.</strong></h2>
          <p className="shd__text" data-rv="text">אנחנו מאפיינים, מעצבים ומפתחים מערכות תוכנה שנבנות סביב הדרך שבה העסק שלכם עובד. מניהול לקוחות ומכירות ועד אוטומציות, בינה מלאכותית ותהליכים עסקיים מורכבים.</p>
          <div className="nvs__kicker" data-rv="text">
            <h3 className="nvs__sub">ככה נראה עסק שהטכנולוגיה עובדת בשבילו.</h3>
            <p>מליד חדש ועד לסגירת עסקה. צפו כיצד כל חלקי העסק מתחברים למערכת אחת.</p>
          </div>
        </header>
      </div>
      <div className="nvs__stage" ref={box}>{near && <Suspense fallback={null}><NevoStage /></Suspense>}</div>
      <div className={`nvs__acts${shown ? ' is-shown' : ''}`} ref={acts}>
        <TLink to="/systems" className="pill pill--line nvs__more">למערכות בהתאמה אישית<ArrowLeft /></TLink>
        <LiquidCta tone="dark" onClick={() => scrollToHash('#contact')}>בואו נבנה את המערכת שלכם</LiquidCta>
      </div>
      <p className="nvs__note">NEVO היא מערכת הדגמה המציגה את יכולות הפיתוח שלנו.</p>
    </section>
  )
}
