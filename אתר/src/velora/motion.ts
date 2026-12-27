import { useSyncExternalStore } from 'react'
import { gsap } from 'gsap'

/** Phones and tablets get their own layout (phone.css), not the scaled 1920 frame. */
const small = matchMedia('(max-width: 1180px)')
export const compact = () => small.matches
export const useCompact = () => useSyncExternalStore((cb) => { small.addEventListener('change', cb); return () => small.removeEventListener('change', cb) }, compact)

export const still = () => document.documentElement.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches

/** How a page arrives: the title is uncovered, the cards rise one after the other, then every chart draws what it measures. */
export function enter(root: HTMLElement) {
  if (still()) return () => {}
  const ctx = gsap.context((self) => {
    const q = self.selector!
    const tl = gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.7 } })
    // what floats over the page (the customer sheet on a phone) has its own way in
    const add = (sel: string, vars: gsap.TweenVars, t: number) => { const els = (q(sel) as HTMLElement[]).filter((e) => getComputedStyle(e).position !== 'fixed'); if (els.length) tl.from(els, vars, t) }
    add('[data-title]', { yPercent: 110, duration: 0.75, ease: 'power4.out' }, 0.08)
    add('[data-sub]', { opacity: 0, duration: 0.5 }, 0.2)
    add('[data-card]', { y: compact() ? 28 : 44, opacity: 0, stagger: 0.06, duration: 0.85, ease: 'power4.out', clearProps: 'transform,opacity' }, 0.18)
    add('[data-row]', { y: 16, opacity: 0, stagger: 0.035, duration: 0.55, clearProps: 'transform,opacity' }, 0.34)
    add('[data-wipe]', { attr: { width: 0 }, duration: 1.3, ease: 'power2.inOut' }, 0.4)
    add('[data-bar]', { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.03, duration: 0.8 }, 0.42)
    add('[data-grow]', { scaleX: 0, transformOrigin: '100% 50%', stagger: 0.05, duration: 0.9 }, 0.42)
    add('[data-soft]', { opacity: 0, duration: 0.7 }, 0.9)
    add('[data-pop]', { opacity: 0, duration: 0.4, stagger: 0.07 }, 1.45)
    q('[data-count]').forEach((el: HTMLElement) => {
      const d = Number(el.dataset.dec), o = { v: 0 }
      tl.to(o, { v: Number(el.dataset.count), duration: 1.2, onUpdate: () => { el.textContent = o.v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) } }, 0.3)
    })
  }, root)
  return () => ctx.revert()
}
