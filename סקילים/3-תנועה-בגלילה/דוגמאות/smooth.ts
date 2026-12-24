import Lenis from 'lenis'
import { gsap, ScrollTrigger, prefersReducedMotion } from './gsap'

/*
  Smooth but quick: the page answers the wheel at once and settles within about a quarter of a second. Each wheel step is
  clamped and limited to one viewport ahead, so a hard flick cannot run through a whole scene.
*/
const expo = (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t))

export function startSmoothScroll() {
  if (prefersReducedMotion()) return () => {}
  const lenis: Lenis = new Lenis({
    lerp: 0.17, wheelMultiplier: 1.25, smoothWheel: true, syncTouch: false, touchMultiplier: 1.5,
    anchors: { offset: 0, duration: 1.1, easing: expo },
    virtualScroll: (d) => {
      if (!d.event || d.event.type !== 'wheel') return true
      d.deltaY = Math.max(-140, Math.min(140, d.deltaY))
      const ahead = lenis.targetScroll - lenis.animatedScroll, cap = innerHeight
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
