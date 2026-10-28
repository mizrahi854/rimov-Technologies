import { useRef } from 'react'
import { gsap, MQ_DESKTOP } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { TLink } from '../../components/Transition'
import { ArrowUpRight } from '../../components/Icons'

export function About() {
  const root = useRef<HTMLElement>(null)
  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add(MQ_DESKTOP, () => {
      const st = { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true }
      gsap.fromTo('.about__form', { yPercent: 14, rotate: 18 }, { yPercent: -14, rotate: 28, ease: 'none', scrollTrigger: st })
      gsap.fromTo('.about__outline', { xPercent: -6 }, { xPercent: 4, ease: 'none', scrollTrigger: st })
    })
  })
  return (
    <section className="about" id="about" ref={root} aria-labelledby="about-title">
      <div className="about__visual" aria-hidden="true">
        <picture>
          <source srcSet="/media/brand/sculpture.avif" type="image/avif" />
          <img className="about__form" src="/media/brand/sculpture.webp" alt="" width={696} height={716} loading="lazy" decoding="async" />
        </picture>
      </div>
      <div className="wrap about__grid">
        <div className="about__copy">
          <p className="about__outline en" aria-hidden="true">ABOUT</p>
          <span className="about__kicker" data-rv="text">מי אנחנו</span>
          <h2 className="about__title" id="about-title" data-scramble>מאחורי כל מסך יש עסק שרוצה להתקדם.</h2>
          <p className="about__text" data-fill>
            ברימוב אנחנו מחברים בין חשיבה עסקית, עיצוב וטכנולוגיה כדי לבנות אתרים ומערכות שמתאימים לאנשים
            שעובדים איתם וללקוחות שמשתמשים בהם.
          </p>
          <div data-rv="text">
            <TLink to="/#contact" className="btn btn--sm"><span className="btn__label">בואו להכיר אותנו</span><span className="btn__dot"><ArrowUpRight /></span></TLink>
          </div>
        </div>
      </div>
    </section>
  )
}
