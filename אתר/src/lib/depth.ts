import { gsap, ScrollTrigger, prefersReducedMotion } from './gsap'

/*
  Page-wide scroll dynamics, on every page: headings come together word by word with the scroll, lists on the text pages
  slide into line. The way sections slide over each other is pure CSS (styles/depth.css).
*/
const HEADINGS = '.shd__title, .sa__title, .hd__t, .pp-title, .wx-h2, .ct-body h2, .px-next strong'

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

// layout is measured without the sinking of sections, whatever the scroll position is
let guarded = false
function guard() {
  if (guarded) return
  guarded = true
  const h = document.documentElement
  ScrollTrigger.addEventListener('refreshInit', () => h.classList.add('is-measuring'))
  ScrollTrigger.addEventListener('refresh', () => h.classList.remove('is-measuring'))
}

export function initDepth(main: HTMLElement) {
  if (prefersReducedMotion()) return () => {}
  guard()
  const wide = innerWidth >= 1024
  const ctx = gsap.context(() => {
    main.querySelectorAll<HTMLElement>(HEADINGS).forEach((h) => {
      const w = words(h)
      if (!w.length) return
      gsap.fromTo(w, { yPercent: 95, x: wide ? -46 : -16, rotation: (i) => (i % 2 ? -7 : 7), scale: 0.72, opacity: 0 }, {
        yPercent: 0, x: 0, rotation: 0, scale: 1, opacity: 1, ease: 'power3.out', stagger: 0.16,
        scrollTrigger: { trigger: h, start: 'top 100%', end: `top ${wide ? 62 : 70}%`, scrub: 0.35 },
      })
    })
    main.querySelectorAll<HTMLElement>('.ct-list li, .ct-steps li, .ct-table').forEach((el) => {
      gsap.fromTo(el, { x: wide ? -70 : -22, opacity: 0.1 }, { x: 0, opacity: 1, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 98%', end: 'top 74%', scrub: 0.35 } })
    })
  }, main)
  return () => ctx.revert()
}
