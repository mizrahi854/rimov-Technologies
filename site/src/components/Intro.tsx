import { useLayoutEffect, useRef, useState } from 'react'
import { gsap, prefersReducedMotion } from '../lib/gsap'
import { WORDMARK_PATH, WORDMARK_VIEWBOX } from '../assets/wordmark'

/*
  Site intro in RIMOV's own language (paper · ink · lime · chrome):
  the chrome sculpture condenses out of a blur over a soft lime glow while a counter runs
  to 100 and the wordmark rises in slices; then the sculpture flies to its place in the hero
  and the paper lifts away. Plays once per session; skipped for reduced motion.
*/

let resolveIntro: () => void = () => {}
export const introDone: Promise<void> = new Promise((r) => { resolveIntro = r })
export let introPlayed = false

const KEY = 'rimov-intro'
const SLICES = 6

function shouldPlay() {
  if (typeof window === 'undefined' || prefersReducedMotion() || window.location.pathname !== '/') return false
  try { return !sessionStorage.getItem(KEY) } catch { return true }
}

export function Intro() {
  const [on] = useState(shouldPlay)
  const root = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!on) { resolveIntro(); return }
    introPlayed = true
    try { sessionStorage.setItem(KEY, '1') } catch { /* private mode */ }
    const el = root.current!
    const lenis = (window as unknown as { lenis?: { stop(): void; start(): void } }).lenis
    lenis?.stop()
    document.documentElement.classList.add('is-intro')
    const heroArt = document.querySelector<HTMLElement>('.hero__art img')

    const ctx = gsap.context(() => {
      const count = { v: 0 }
      const num = el.querySelector<HTMLElement>('.intro__num')!
      const fig = el.querySelector<HTMLElement>('.intro__fig')!
      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        onComplete: () => {
          document.documentElement.classList.remove('is-intro')
          if (heroArt) heroArt.style.visibility = ''
          lenis?.start()
          el.style.display = 'none'
        },
      })
      if (heroArt) heroArt.style.visibility = 'hidden'
      tl.fromTo('.intro__glow', { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.4, ease: 'power2.out' }, 0)
        .fromTo(fig, { scale: 0.62, rotate: -14, opacity: 0, filter: 'blur(24px)' }, { scale: 1, rotate: 0, opacity: 1, filter: 'blur(0px)', duration: 1.3, ease: 'expo.out' }, 0.1)
        .to(count, { v: 100, duration: 2.0, ease: 'power2.inOut', onUpdate: () => { num.textContent = String(Math.round(count.v)).padStart(3, '0') } }, 0)
        .fromTo('.intro__bar i', { scaleX: 0 }, { scaleX: 1, duration: 2.0, ease: 'power2.inOut' }, 0)
        .fromTo('.intro__slice', { yPercent: 115 }, { yPercent: 0, duration: 0.8, stagger: 0.06, ease: 'power4.out' }, 0.55)
        .fromTo('.intro__meta > *', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.08 }, 0.3)
        // exit: everything but the sculpture slides away, the sculpture lands in the hero
        .to('.intro__slice', { yPercent: -115, duration: 0.55, stagger: 0.04, ease: 'power3.in' }, 2.05)
        .to('.intro__meta, .intro__glow', { opacity: 0, duration: 0.4, ease: 'power2.in' }, 2.05)
        .add(() => {
          if (!heroArt) return
          const a = fig.getBoundingClientRect(), b = heroArt.getBoundingClientRect()
          gsap.to(fig, {
            x: `+=${b.left + b.width / 2 - (a.left + a.width / 2)}`, y: `+=${b.top + b.height / 2 - (a.top + a.height / 2)}`,
            scale: b.width / a.width, duration: 1.0, ease: 'expo.inOut',
          })
        }, 2.15)
        .add(() => resolveIntro(), 2.55)
        .to('.intro__paper', { opacity: 0, duration: 0.7, ease: 'power2.inOut' }, 2.45)
        .to({}, { duration: 0.05 }, 3.15)
    }, el)
    return () => { ctx.revert(); document.documentElement.classList.remove('is-intro'); if (heroArt) heroArt.style.visibility = ''; lenis?.start() }
  }, [on])

  if (!on) return null
  return (
    <div className="intro" ref={root} aria-hidden="true">
      <div className="intro__paper" />
      <div className="intro__glow" />
      <div className="intro__stage">
        <picture className="intro__fig">
          <source srcSet="/media/brand/sculpture.avif" type="image/avif" />
          <img src="/media/brand/sculpture.webp" alt="" width={696} height={716} decoding="async" />
        </picture>
        <div className="intro__mark">
          {Array.from({ length: SLICES }, (_, k) => (
            <span key={k} className="intro__clip" style={{ clipPath: `inset(-10% ${100 - ((k + 1) * 100) / SLICES}% -10% ${(k * 100) / SLICES}%)` }}>
              <svg viewBox={WORDMARK_VIEWBOX} className="intro__slice"><path d={WORDMARK_PATH} /></svg>
            </span>
          ))}
        </div>
      </div>
      <div className="intro__meta en">
        <span className="intro__num">000</span>
        <span className="intro__bar"><i /></span>
        <span className="intro__tag">Technologies</span>
      </div>
    </div>
  )
}
