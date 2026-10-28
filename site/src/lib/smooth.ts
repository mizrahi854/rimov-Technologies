import Lenis from 'lenis'
import { gsap, ScrollTrigger, prefersReducedMotion } from './gsap'

/*
  Smooth scrolling as on saraweizman.co.il (smooth-scroll.js, SW_TRY.scrollMode = "float"):
  Lenis lerp .075, wheel ×.9, each wheel step clamped and limited to ~0.7 viewport ahead.
*/
const expo = (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t))

export function startSmoothScroll() {
  if (prefersReducedMotion()) return () => {}
  const lenis: Lenis = new Lenis({
    lerp: 0.075, wheelMultiplier: 0.9, smoothWheel: true, syncTouch: false, touchMultiplier: 1.5,
    anchors: { offset: 0, duration: 1.6, easing: expo },
    virtualScroll: (d) => {
      if (!d.event || d.event.type !== 'wheel') return true
      d.deltaY = Math.max(-120, Math.min(120, d.deltaY))
      const ahead = lenis.targetScroll - lenis.animatedScroll, cap = innerHeight * 0.7
      if (Math.sign(d.deltaY) === Math.sign(ahead)) d.deltaY *= Math.max(0, 1 - Math.abs(ahead) / cap)
      return true
    },
  })
  ;(window as unknown as { lenis: Lenis }).lenis = lenis
  lenis.on('scroll', ScrollTrigger.update)
  const tick = (t: number) => lenis.raf(t * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  return () => { gsap.ticker.remove(tick); lenis.destroy() }
}
