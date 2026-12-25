import { gsap, prefersReducedMotion } from './gsap'
import { film } from './film'

/*
  Page-wide, on every page: a heading comes up word by word, once, when it is first seen; lists on the text pages step into
  line. How one section turns into the next is components/Lap.
*/
export const HEADINGS = '.shd__title, .sa__title, .hd__t, .pp-title, .wx-h2, .ct-body h2, .px-next strong'

/** Wraps every word of a heading in a span; spaces, line breaks and inner tags stay as they are. */
function words(el: HTMLElement) {
  if (el.dataset.words) return [...el.querySelectorAll<HTMLElement>('.kw')]
  el.dataset.words = '1'
  const out: HTMLElement[] = []
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), texts: Text[] = []
  while (walk.nextNode()) texts.push(walk.currentNode as Text)
  texts.forEach((t) => {
    if (!t.data.trim()) return
    const f = document.createDocumentFragment()
    t.data.split(/(\s+)/).forEach((w) => {
      if (!w.trim()) return void f.append(w)
      const s = document.createElement('span')
      s.className = 'kw'; s.textContent = w
      f.append(s); out.push(s)
    })
    t.replaceWith(f)
  })
  return out
}

export function initDepth(main: HTMLElement) {
  if (prefersReducedMotion()) return () => {}
  const off: (() => void)[] = []
  const ctx = gsap.context(() => {
    main.querySelectorAll<HTMLElement>(HEADINGS).forEach((h) => {
      const w = words(h)
      if (!w.length) return
      off.push(film(h, (tl) => { tl.fromTo(w, { yPercent: 70, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8, ease: 'expo.out', stagger: Math.min(0.06, 0.36 / w.length), clearProps: 'transform,opacity' }) }, { at: 0.2 }))
    })
    main.querySelectorAll<HTMLElement>('.ct-list li, .ct-steps li, .ct-table').forEach((el) => {
      off.push(film(el, (tl) => { tl.from(el, { x: -24, opacity: 0, clearProps: 'transform,opacity' }) }, { at: 0.2 }))
    })
  }, main)
  return () => { off.forEach((f) => f()); ctx.revert() }
}
