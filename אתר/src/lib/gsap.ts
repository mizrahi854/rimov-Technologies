import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)
gsap.defaults({ ease: 'power3.out', duration: 0.7 })
ScrollTrigger.config({ ignoreMobileResize: true })

export { gsap, ScrollTrigger }

export const prefersReducedMotion = () => {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true
  try { return !!JSON.parse(localStorage.getItem('rimov_a11y') || '{}').calm } catch { return false } // floating accessibility panel
}

/** Desktop = wide enough + fine pointer: the only place we pin and use deep perspective. */
export const MQ_DESKTOP = '(min-width: 1024px) and (prefers-reduced-motion: no-preference)'
export const MQ_MOBILE = '(max-width: 1023px) and (prefers-reduced-motion: no-preference)'
