import { useEffect, useRef } from 'react'
import { gsap, ScrollTrigger, MQ_DESKTOP, MQ_MOBILE } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { TLink, scrollToHash } from '../../components/Transition'
import { Wordmark } from '../../components/Wordmark'
import { introDone, introPlayed } from '../../components/Intro'
import { scrambleIn } from '../../lib/scramble'
import { ArrowDown, ArrowUpRight } from '../../components/Icons'

/* ───────────────────────── Hero ───────────────────────── */

function Hero() {
  const art = useRef<HTMLDivElement>(null)

  // pause the idle float while the hero is off screen
  useEffect(() => {
    const el = art.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => el.classList.toggle('is-idle', e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="hero__inner">
        <div className="hero__slabs" aria-hidden="true">
          <span className="hero__slab" style={{ ['--d' as string]: 1 }} />
          <span className="hero__slab" style={{ ['--d' as string]: 2 }} />
          <span className="hero__slab" style={{ ['--d' as string]: 3 }} />
        </div>
        <div className="hero__grid">
          <div className="hero__copy">
            <p className="hero__brand" aria-label="RIMOV Technologies">
              <Wordmark className="hero__mark" title={null} />
              <span className="hero__tech" aria-hidden="true">Technologies</span>
            </p>
            <h1 id="hero-title" className="hero__title">
              <span className="hero__line"><span>אתרים שחושבים קדימה.</span></span>
              <span className="hero__line"><span>מערכות שעובדות בשבילכם.</span></span>
            </h1>
            <p className="hero__sub">עיצוב ופיתוח אתרים, חנויות ומערכות בהתאמה לעסק שלכם.</p>
            <TLink to="/#contact" className="btn hero__cta">
              <span className="btn__label">בואו נדבר</span>
              <span className="btn__dot"><ArrowUpRight /></span>
            </TLink>
          </div>
          <div className="hero__art" ref={art}>
            <div className="hero__float">
              <picture>
                <source srcSet="/media/brand/sculpture.avif" type="image/avif" />
                <img src="/media/brand/sculpture.webp" alt="" width={696} height={716} fetchPriority="high" decoding="async" />
              </picture>
            </div>
          </div>
        </div>
        <TLink to="/#work" className="hero__down" aria-label="גלילה לעבודות נבחרות">
          <ArrowDown />
        </TLink>
      </div>
    </section>
  )
}

/* ───────────────────────── Stage: hero → work ───────────────────────── */

export function HeroStage() {
  const root = useRef<HTMLDivElement>(null)

  useGsap(root, () => {
    const el = root.current!
    const mm = gsap.matchMedia()

    // Hero entrance — starts as the intro blinds open (ELEMENT)
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ paused: true, defaults: { ease: 'power4.out' } })
      tl.from('.hero__mark', { yPercent: 40, opacity: 0, duration: 1.1 })
        .from('.hero__tech', { x: -24, opacity: 0, duration: 0.9 }, '-=0.8')
        .add(scrambleIn(gsap.utils.toArray<HTMLElement>('.hero__line > span'), { duration: 0.45 }), '-=0.8')
        .from('.hero__sub', { y: 20, opacity: 0, duration: 0.8 }, '-=0.7')
        .from('.hero__cta', { y: 20, opacity: 0, duration: 0.8 }, '-=0.65')
      if (!introPlayed) tl.from('.hero__art', { opacity: 0, scale: 0.94, rotate: -3, duration: 1.6, ease: 'expo.out' }, 0.1)
      tl
        .from('.hero__down', { opacity: 0, y: -12, duration: 0.8 }, '-=0.9')
      introDone.then(() => tl.play())
    })

    // Desktop: the hero surface tilts back as it leaves (reference video f8e9…)
    mm.add(MQ_DESKTOP, () => {
      // ELEMENT: the hero holds while the next section slides up over it, darkening as it goes
      ScrollTrigger.create({ trigger: el, start: 'top top', end: '+=100%', pin: true, pinSpacing: false })
      gsap.fromTo('.hs__dim', { opacity: 0 }, { opacity: 0.55, ease: 'none', scrollTrigger: { trigger: el, start: 'top top', end: '+=100%', scrub: true } })
      gsap.to('.hero__inner', {
        rotateX: 38, yPercent: -8, scale: 0.86, opacity: 0.2, ease: 'power1.in',
        scrollTrigger: { trigger: el, start: 'top top', end: '+=100%', scrub: 0.7 },
      })
      gsap.to('.hero__slab', { opacity: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top top', end: '50% top', scrub: true } })
    })

    mm.add(MQ_MOBILE, () => {
      gsap.to('.hero__art', { yPercent: 16, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
    })

    // hash load (/#work) once pin spacing exists
    if (window.location.hash === '#work') requestAnimationFrame(() => { ScrollTrigger.refresh(); scrollToHash('#work', false) })
  })

  return (
    <div className="hs" ref={root}>
      <Hero />
      <span className="hs__dim" aria-hidden="true" />
    </div>
  )
}
