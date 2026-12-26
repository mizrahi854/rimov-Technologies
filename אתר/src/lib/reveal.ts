import { gsap, ScrollTrigger, prefersReducedMotion } from './gsap'
import { HEADINGS } from './depth'
import { rise } from './rise'

/** Entrance system. Elements opt in with data-rv; all of them arrive the same quiet way (lib/rise.ts). */
export function initReveals(root: HTMLElement) {
  if (prefersReducedMotion()) return 0
  const els = Array.from(root.querySelectorAll<HTMLElement>('[data-rv]:not([data-rv-bound])')).filter((el) => {
    if (!el.matches(HEADINGS)) return true
    el.style.opacity = '1' // headings are brought in by lib/depth.ts
    return false
  })
  if (!els.length) return 0
  els.forEach((el) => {
    el.dataset.rvBound = '1'
    const groupParent = el.closest<HTMLElement>('[data-rv-group]')
    const index = groupParent ? Array.from(groupParent.querySelectorAll('[data-rv]')).indexOf(el) : 0
    const extra = Number(el.dataset.rvDelay || 0)
    gsap.fromTo(el, rise.from, { ...rise.to, delay: index * 0.07 + extra, scrollTrigger: { trigger: el, start: 'top 90%', once: true } })
  })
  return els.length
}

let queued = 0
/** Debounced refresh so bursts of mounts (lazy routes) measure once. */
export function queueRefresh() {
  cancelAnimationFrame(queued)
  queued = requestAnimationFrame(() => ScrollTrigger.refresh(true)) // true: not in the middle of a swipe
}
