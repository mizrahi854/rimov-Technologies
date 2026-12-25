import { gsap, ScrollTrigger, prefersReducedMotion } from './gsap'
import { HEADINGS } from './depth'

/**
 * Entrance system. Elements opt in with data-rv="title|text|visual|item".
 * Values follow the brief: titles 28px/0.7s, text 20px/+0.08s, visuals 32px + scale .97.
 * Groups (data-rv-group) stagger their children so sections don't all fade identically.
 */
const PRESETS: Record<string, gsap.TweenVars> = {
  title: { y: 28, duration: 0.7 },
  text: { y: 20, duration: 0.7, delay: 0.08 },
  visual: { y: 32, scale: 0.97, duration: 0.9 },
  item: { y: 24, duration: 0.6 },
  fade: { duration: 0.9 },
  mask: { yPercent: 105, duration: 0.9 },
}

export function initReveals(root: HTMLElement) {
  if (prefersReducedMotion()) return 0
  const els = Array.from(root.querySelectorAll<HTMLElement>('[data-rv]:not([data-rv-bound])')).filter((el) => {
    if (!el.matches(HEADINGS)) return true
    el.style.opacity = '1' // headings have their own entrance, word by word (lib/depth.ts)
    return false
  })
  if (!els.length) return 0
  els.forEach((el) => {
    el.dataset.rvBound = '1'
    const kind = el.dataset.rv || 'text'
    const preset = PRESETS[kind] ?? PRESETS.text
    const groupParent = el.closest<HTMLElement>('[data-rv-group]')
    const index = groupParent ? Array.from(groupParent.querySelectorAll('[data-rv]')).indexOf(el) : 0
    const extra = Number(el.dataset.rvDelay || 0)
    gsap.fromTo(
      el,
      { opacity: 0, ...preset, delay: undefined, duration: undefined },
      {
        // only what the entrance itself moved: other properties may belong to a scroll scene
        opacity: 1, ...('y' in preset && { y: 0 }), ...('yPercent' in preset && { yPercent: 0 }), ...('scale' in preset && { scale: 1 }),
        duration: preset.duration, ease: 'power3.out',
        delay: (Number(preset.delay) || 0) + index * 0.07 + extra,
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      },
    )
  })
  return els.length
}

let queued = 0
/** Debounced refresh so bursts of mounts (lazy routes) measure once. */
export function queueRefresh() {
  cancelAnimationFrame(queued)
  queued = requestAnimationFrame(() => ScrollTrigger.refresh(true)) // true: not in the middle of a swipe
}
