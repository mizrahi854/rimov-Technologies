import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)
gsap.defaults({ ease: 'power3.out', duration: 0.7 })
ScrollTrigger.config({ ignoreMobileResize: true })

export { gsap, ScrollTrigger }

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Desktop = wide enough + fine pointer: the only place we pin and use deep perspective. */
export const MQ_DESKTOP = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)'
export const MQ_MOBILE = '(max-width: 1023px) and (prefers-reduced-motion: no-preference)'
