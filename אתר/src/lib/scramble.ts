import { gsap } from './gsap'

/** Split text into per-letter spans (spaces kept as text) — once per element. */
export function splitChars(el: HTMLElement) {
  if (!el.dataset.chars) {
    el.dataset.chars = '1'
    const label = el.textContent || ''
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', label.trim())
    el.innerHTML = [...label].map((c) => (c === ' ' ? ' ' : `<span class="ch" aria-hidden="true">${c}</span>`)).join('')
  }
  return el.querySelectorAll<HTMLElement>('.ch')
}

/**
 * FORME letter assembly: letters pop in at random, scattered, then settle.
 * Returns the tween so callers can place it on a timeline.
 */
export function scrambleIn(el: HTMLElement | HTMLElement[], vars: gsap.TweenVars = {}) {
  const chars = (Array.isArray(el) ? el : [el]).flatMap((e) => [...splitChars(e)])
  return gsap.fromTo(chars, { opacity: 0, y: () => gsap.utils.random(-10, 10), filter: 'blur(6px)' }, {
    opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.5, ease: 'power2.out',
    stagger: { each: 0.018, from: 'random' }, ...vars,
  })
}
