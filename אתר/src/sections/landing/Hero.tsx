import { useEffect, useRef } from 'react'
import { gsap } from '../../lib/gsap'
import { isTouch, scrub } from '../../lib/film'
import { useGsap } from '../../lib/useGsap'
import { TLink } from '../../components/Transition'
import { introDone } from '../../components/Intro'
import { ArrowDown, ArrowUpLeft, Calendar, Cart, Chart, Form, Globe, Layers, Users } from '../../components/Icons'

/* The things RIMOV builds, orbiting the approved sculpture. */
const ORBIT = [
  { t: 'אתר תדמית', Icon: Globe },
  { t: 'חנות אונליין', Icon: Cart },
  { t: 'מערכת CRM', Icon: Users },
  { t: 'דף נחיתה', Icon: Form },
  { t: 'זימון תורים', Icon: Calendar },
  { t: 'דשבורד', Icon: Chart },
  { t: 'מערכת SaaS', Icon: Layers },
]

export function Hero() {
  const root = useRef<HTMLElement>(null)

  // the idle float and the chip marquee stop while the hero is off screen
  useEffect(() => {
    const el = root.current!
    const io = new IntersectionObserver(([e]) => el.classList.toggle('is-live', e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ paused: true, defaults: { ease: 'power4.out', duration: 1 } })
      tl.from('.lh__eyebrow', { y: 14, opacity: 0, duration: 0.7 })
        .from('.lh__line > span', { yPercent: 108, stagger: 0.12 }, '-=0.55')
        .from('.lh__sub, .lh__actions', { y: 22, opacity: 0, stagger: 0.08, duration: 0.8 }, '-=0.7')
        .from('.lh__orbit', { opacity: 0, y: 30, duration: 0.9 }, '-=0.6')
      tl.from('.lh__art', { opacity: 0, scale: 0.86, rotate: -8, duration: 1.5, ease: 'expo.out' }, 0.15)
      introDone.then(() => tl.play())

      // scrolling turns the sculpture and opens the rings (with a mouse: under a finger nothing may move against the page)
      if (isTouch()) return
      const st = { trigger: root.current, start: 'top top', end: 'bottom top', scrub: scrub() }
      gsap.to('.lh__spin', { rotate: 64, scale: 1.5, ease: 'none', scrollTrigger: st })
      gsap.to('.lh__stage', { yPercent: 16, ease: 'none', scrollTrigger: st })
      // the two lines part ways and the words let go, in the order they were read
      const away = gsap.timeline({ defaults: { ease: 'power1.in' }, scrollTrigger: { trigger: root.current, start: 'top top', end: () => `+=${innerHeight * 0.7}`, scrub: scrub() } })
      away.to('.lh__line:not(.lh__line--heavy)', { xPercent: 24, duration: 1 }, 0)
        .to('.lh__line--heavy', { xPercent: -20, duration: 1 }, 0)
        .to('.lh__copy', { scale: 0.86, autoAlpha: 0, duration: 0.7, ease: 'none' }, 0.3)
      gsap.to('.lh__rings i', { scale: (i: number) => 1.1 + i * 0.09, ease: 'none', stagger: 0, scrollTrigger: st })
    })
  })

  return (
    <section className="lh" id="top" ref={root} aria-labelledby="hero-title">
      <div className="lh__rings" aria-hidden="true"><i /><i /><i /></div>
      <div className="lh__copy">
        <h1 id="hero-title" className="lh__title">
          <span className="lh__eyebrow en"><span className="lh__he">רימוב טכנולוגיה</span> <i aria-hidden="true">/</i> <span dir="ltr">RIMOV Technologies</span></span>
          <span className="lh__line"><span>טכנולוגיה שנבנית</span></span>
          <span className="lh__line lh__line--heavy"><span>סביב העסק שלכם.</span></span>
        </h1>
        <p className="lh__sub">אתרי אינטרנט, מערכות ניהול ופתרונות דיגיטליים בהתאמה אישית. משלב הרעיון ועד לפרטים הקטנים ביותר.</p>
        <div className="lh__actions">
          <TLink to="/#contact" className="pill pill--orange">בואו נבנה משהו גדול<span className="pill__dot"><ArrowUpLeft /></span></TLink>
          <TLink to="/#work" className="pill pill--line">לפרויקטים שלנו<ArrowDown /></TLink>
        </div>
      </div>

      <div className="lh__stage">
        <div className="lh__orbit" aria-hidden="true">
          <div className="lh__track">
            {[0, 1].map((half) => (
              <ul key={half}>
                {ORBIT.map(({ t, Icon }) => (
                  <li key={t}><Icon />{t}</li>
                ))}
              </ul>
            ))}
          </div>
        </div>
        <div className="lh__art" aria-hidden="true">
          <div className="lh__spin">
            <picture>
              <source srcSet="/media/brand/sculpture.avif" type="image/avif" />
              <img src="/media/brand/sculpture.webp" alt="פסל תלת־ממד מופשט, הסמל של רימוב טכנולוגיה" width={696} height={716} fetchPriority="high" decoding="async" />
            </picture>
          </div>
        </div>
      </div>
    </section>
  )
}
