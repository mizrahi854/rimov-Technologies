import Lenis from 'lenis'
import { gsap, ScrollTrigger, prefersReducedMotion } from './gsap'
import { isTouch } from './film'

/*
  One smoothing, in one place. With a mouse, Lenis turns the wheel's steps into an even glide and every scroll scene follows
  that exactly (scrub: true), so nothing trails behind the page. With a finger the phone's own scroll is already perfect:
  no Lenis, no touch listeners, nothing between the thumb and the page.
*/
export function startSmoothScroll() {
  if (prefersReducedMotion() || isTouch()) return () => {}
  const lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1, smoothWheel: true, syncTouch: false })
  ;(window as unknown as { lenis: Lenis }).lenis = lenis
  lenis.on('scroll', ScrollTrigger.update)
  const tick = (t: number) => lenis.raf(t * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  return () => { gsap.ticker.remove(tick); lenis.destroy() }
}
