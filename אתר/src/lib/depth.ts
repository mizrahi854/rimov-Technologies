import { gsap, prefersReducedMotion } from './gsap'
import { film } from './film'
import { rise } from './rise'

/*
  Page-wide, on every page: a heading comes up as one piece, once, when it is first seen (lib/rise.ts); lists on the text pages step into
  line. How one section turns into the next is components/Lap.
*/
export const HEADINGS = '.shd__title, .sa__title, .hd__t, .pp-title, .wx-h2, .ct-body h2, .px-next strong'

export function initDepth(main: HTMLElement) {
  if (prefersReducedMotion()) return () => {}
  const off: (() => void)[] = []
  const ctx = gsap.context(() => {
    main.querySelectorAll<HTMLElement>(HEADINGS).forEach((h) => {
      off.push(film(h, (tl) => { tl.fromTo(h, rise.from, rise.to) }, { at: 0.2 }))
    })
    main.querySelectorAll<HTMLElement>('.ct-list li, .ct-steps li, .ct-table').forEach((el) => {
      off.push(film(el, (tl) => { tl.from(el, { x: -24, opacity: 0, clearProps: 'transform,opacity' }) }, { at: 0.2 }))
    })
  }, main)
  return () => { off.forEach((f) => f()); ctx.revert() }
}
