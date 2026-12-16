import { useRef } from 'react'
import { gsap, MQ_DESKTOP, MQ_MOBILE } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { SectionHead } from './SectionHead'
import { GlassDefs, GlassObject } from './GlassObjects'
import { STEPS } from '../../data/home'

/*
  Our process. Dark room, six glass objects on one thin line.
  Desktop: the stage stays put for ~1.3 screens while the line fills from the first step to the last; each object lifts
  and lights as the line reaches it, and the current step takes a small orange mark. Phones: a vertical line that fills
  as you read. Reduced motion: every step shown, line full.
*/
export function ProcessTimeline() {
  const root = useRef<HTMLElement>(null)
  useGsap(root, () => {
    const q = gsap.utils.selector(root)
    const steps = q('.pt-step') as HTMLElement[]
    const setActive = (p: number) => {
      const idx = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999))
      steps.forEach((s, i) => { s.classList.toggle('is-done', i < idx); s.classList.toggle('is-on', i === idx) })
    }
    const mm = gsap.matchMedia()
    mm.add(MQ_DESKTOP, () => {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: q('.pt-track')[0], start: 'top top', end: 'bottom bottom', scrub: 0.5, onUpdate: (s) => setActive(s.progress) },
      })
      tl.fromTo(q('.pt-fill'), { scaleX: 0 }, { scaleX: 1, duration: 1 }, 0)
      steps.forEach((s, i) => {
        tl.fromTo(s.querySelector('.pt-obj'), { y: 30, autoAlpha: 0.25, scale: 0.86 }, { y: 0, autoAlpha: 1, scale: 1, duration: 0.18, ease: 'power2.out' }, Math.max(0, i / steps.length - 0.04))
      })
    })
    mm.add(MQ_MOBILE, () => {
      gsap.fromTo(q('.pt-fill'), { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: q('.pt-list')[0], start: 'top 70%', end: 'bottom 60%', scrub: 0.4, onUpdate: (s) => setActive(s.progress) } })
    })
    mm.add('(prefers-reduced-motion: reduce)', () => { steps.forEach((s) => s.classList.add('is-done')) })
  })

  return (
    <section className="h2s pt2 on-dark" id="process" ref={root} aria-labelledby="pt2-title" data-noflow>
      <GlassDefs />
      <div className="pt-track">
        <div className="pt-stage">
          <div className="wrap">
            <SectionHead
              id="pt2-title"
              dark
              eyebrow="Our process"
              title={<>מרעיון <strong>למציאות.</strong></>}
              text="תהליך מדויק שבו כל החלטה מתחילה בהבנת העסק ומסתיימת במוצר שעובד בפועל."
            />
            <div className="pt-line-wrap">
              <div className="pt-rail" aria-hidden="true"><span className="pt-fill" /></div>
              <ol className="pt-list">
                {STEPS.map((s) => (
                  <li key={s.key} className="pt-step">
                    <div className="pt-obj"><span className="pt-halo" aria-hidden="true" /><GlassObject k={s.key} /></div>
                    <span className="pt-dot" aria-hidden="true" />
                    <p className="pt-n en">{s.n}</p>
                    <h3>{s.title}</h3>
                    <p className="pt-t">{s.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
