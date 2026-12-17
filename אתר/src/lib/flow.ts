import { gsap, ScrollTrigger, MQ_DESKTOP, prefersReducedMotion } from './gsap'
import { scrambleIn } from './scramble'

/*
  Page-wide scroll dynamics:
  • FORME (Dribbble 27094429): same-colour sections cross-fade through a heavy blur, headings
    assemble letter by letter, statement text fills word by word.
  • ELEMENT (Dribbble 26872787): vertical blinds when a dark section takes over.
*/

type Sec = { el: HTMLElement; dark: boolean; bg: string }

function bgOf(el: HTMLElement) {
  let n: HTMLElement | null = el
  while (n) {
    const c = getComputedStyle(n).backgroundColor
    const m = c.match(/[\d.]+/g)
    if (m && (m.length < 4 || +m[3] > 0.5)) return { c, dark: (+m[0] * 0.299 + +m[1] * 0.587 + +m[2] * 0.114) < 110 }
    n = n.parentElement
  }
  return { c: '#ffffff', dark: false }
}

function sections(main: HTMLElement): Sec[] {
  const list: HTMLElement[] = []
  const take = (root: Element) => [...root.children].forEach((c) => {
    if (c.classList.contains('sw') || c.classList.contains('fc') || c.classList.contains('pin-spacer')) take(c)
    else if (/^(SECTION|FOOTER|DIV)$/.test(c.tagName) && (c as HTMLElement).offsetHeight > 200 && !c.classList.contains('xband')) list.push(c as HTMLElement)
  })
  take(main)
  const foot = document.querySelector<HTMLElement>('.sw .site-footer')
  if (foot) list.push(foot)
  return list.map((el) => { const b = bgOf(el); return { el, dark: b.dark, bg: b.c } })
}

export function initFlow(main: HTMLElement) {
  if (prefersReducedMotion()) return () => {}
  const secs = sections(main)
  const mm = gsap.matchMedia()
  mm.add(MQ_DESKTOP, () => {
    // ELEMENT blinds into each dark section that follows a light one
    secs.forEach((s, k) => {
      const prev = secs[k - 1]
      if (s.el.hasAttribute('data-noflow')) return // sections with their own choreography (home v2) opt out
      if (!s.dark || !prev || prev.dark || s.el.classList.contains('site-footer')) return
      const host = document.createElement('div')
      host.className = 'blinds'
      host.style.setProperty('--blind', s.bg)
      host.innerHTML = Array.from({ length: 8 }, () => '<i></i>').join('')
      if (getComputedStyle(s.el).position === 'static') s.el.style.position = 'relative'
      s.el.prepend(host)
      const order = [3, 6, 1, 4, 7, 0, 5, 2]
      gsap.fromTo(host.children, { scaleY: 0 }, {
        scaleY: 1, ease: 'none', stagger: (i) => order[i] * 0.06,
        scrollTrigger: { trigger: s.el, start: 'top 70%', end: 'top 10%', scrub: 0.4 },
      })
    })

    // FORME blur cross-fade: content dissolves leaving the top, condenses entering
    secs.forEach((s) => {
      // data-noflow: a filter on the section would cut every backdrop-filter (Liquid Glass) inside it
      if (s.el.hasAttribute('data-noflow')) return
      if (s.el.closest('.fc') || s.el.classList.contains('site-footer') || s.el.classList.contains('projects') || s.el.classList.contains('hero') || s.el.offsetHeight > innerHeight * 2.4) return
      const inner = s.el.querySelector<HTMLElement>(':scope > .wrap, :scope > div:not(.blinds), :scope > .ott__panel')
      if (!inner) return
      gsap.fromTo(inner, { filter: 'blur(18px)', opacity: 0, y: 40 }, { filter: 'blur(0px)', opacity: 1, y: 0, ease: 'none', scrollTrigger: { trigger: s.el, start: 'top 98%', end: 'top 40%', scrub: true } })
      gsap.fromTo(inner, { filter: 'blur(0px)', opacity: 1 }, { filter: 'blur(18px)', opacity: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: s.el, start: 'bottom 45%', end: 'bottom 2%', scrub: true } })
    })

    // FORME letter assembly on headings
    document.querySelectorAll<HTMLElement>('[data-scramble]').forEach((h) => {
      const tw = scrambleIn(h, { paused: true })
      ScrollTrigger.create({ trigger: h, start: 'top 82%', onEnter: () => tw.restart(), onLeaveBack: () => tw.pause(0) })
    })

    // FORME statement text: words fill from grey to ink as you read
    document.querySelectorAll<HTMLElement>('[data-fill]').forEach((p) => {
      if (!p.dataset.split) {
        p.dataset.split = '1'
        p.innerHTML = p.textContent!.trim().split(/\s+/).map((w) => `<span class="fw">${w}</span>`).join(' ')
      }
      gsap.fromTo(p.querySelectorAll('.fw'), { opacity: 0.14, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0px)', stagger: 0.1, ease: 'none', scrollTrigger: { trigger: p, start: 'top 85%', end: 'bottom 45%', scrub: true } })
    })
  })
  ScrollTrigger.refresh()

  return () => {
    mm.revert()
    document.querySelectorAll('.blinds').forEach((b) => b.remove())
  }
}
