import { gsap, prefersReducedMotion } from '../../lib/gsap'
import { film, isTouch, scrub } from '../../lib/film'

/*
  Entrances shared by the home page and /systems. Each plays once, the first time its rows are seen, and then stands still.
  The entrance system (data-rv) owns opacity and y; these use x, rotation and scale. How sections change: components/Lap.
*/
export function scrollScenes(root: HTMLElement) {
  if (prefersReducedMotion()) return () => {}
  const $ = (s: string) => [...root.querySelectorAll<HTMLElement>(s)]
  const wide = innerWidth >= 1024
  const off: (() => void)[] = []
  const once = (el: Element, from: gsap.TweenVars, at = 0.12) => { off.push(film(el, (tl) => { tl.from(el, { duration: 0.95, ease: 'expo.out', clearProps: 'transform', ...from }) }, { at })) }

  const ctx = gsap.context(() => {
    // work: the folders are dealt onto the table from both sides
    $('.sw2__item').forEach((el, i) => once(el, { yPercent: wide ? 22 : 12, rotation: wide ? (i % 2 ? -6 : 6) : 0, scale: wide ? 0.86 : 0.94, duration: 1.1 }))
    if (wide) {
      // plans: the cards open like a hand of cards, the full package grows under them
      const slots = $('.pl-slot')
      slots.forEach((el, i) => {
        const side = 1 - i // first card is on the right
        once(el, i === slots.length - 1 ? { scale: 0.86 } : { xPercent: -side * 46, rotation: side * 8, scale: 0.88, transformOrigin: '50% 100%', duration: 1.15 })
      })
      $('.sa__row').forEach((el, i) => once(el, { x: -40 - i * 14 }))
      $('.fq2__item').forEach((el, i) => once(el, { x: -50 - (i % 3) * 20 }))
    }
    // the big mark behind the plans drifts slowly; with a finger it stays put
    if (!isTouch()) $('.plans__r').forEach((el) => gsap.fromTo(el, { yPercent: -18, rotation: -7 }, { yPercent: 34, rotation: 5, ease: 'none', scrollTrigger: { trigger: el.parentElement!, start: 'top bottom', end: 'bottom top', scrub: scrub() } }))
  }, root)
  return () => { off.forEach((f) => f()); ctx.revert() }
}
