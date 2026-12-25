import { gsap, prefersReducedMotion } from '../../lib/gsap'

/*
  Scroll scenes shared by the home page and /systems. Everything here belongs to the visitor's scroll: it advances, waits
  and runs backwards with it. The finished state is what the CSS says, so without scripts or with reduced motion the page is
  simply complete. The entrance system (data-rv) owns opacity and y; these scenes use x, rotation, scale and clip-path.
*/
export function scrollScenes(root: HTMLElement) {
  if (prefersReducedMotion()) return () => {}
  const $ = (s: string) => [...root.querySelectorAll<HTMLElement>(s)]
  const wide = innerWidth >= 1024
  const run = (trigger: Element, start: string, end: string) =>
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger, start, end, scrub: 0.35 } })

  const ctx = gsap.context(() => {
    $('.shd__text').forEach((el) => { run(el, 'top 104%', 'top 62%').fromTo(el, { x: wide ? 110 : 24 }, { x: 0, ease: 'power2.out' }) })

    // work: the folders are dealt onto the table from both sides
    $('.sw2__item').forEach((el, i) => {
      const s = i % 2 ? -1 : 1
      run(el, 'top 108%', 'top 48%').fromTo(el, { yPercent: 26, rotation: s * (wide ? 7 : 4), scale: 0.84 }, { yPercent: 0, rotation: 0, scale: 1, ease: 'power2.out' })
    })

    // services: the sheet opens to full width while its rows close in like a fan
    $('.sa__sheet').forEach((el) => {
      run(el, 'top 100%', 'top 30%').fromTo(el, { clipPath: 'inset(0% 9% 0% 9% round 72px)' }, { clipPath: 'inset(0% 0% 0% 0% round 36px)' })
    })
    $('.sa__row').forEach((el, i) => {
      run(el, 'top 106%', 'top 64%').fromTo(el, { x: -(wide ? 90 + i * 34 : 34 + i * 8), rotation: wide ? -3.5 : -1.5 }, { x: 0, rotation: 0, ease: 'power2.out' })
    })

    // the dark rooms widen into the page (the bottom of the process stays open: its line runs on into the next section)
    $('.rb2__frame').forEach((el) => {
      run(el, 'top 100%', 'top 20%').fromTo(el, { clipPath: 'inset(0% 16% 0% 16% round 90px)' }, { clipPath: 'inset(0% 0% 0% 0% round 40px)' })
    })
    $('.pp').forEach((el) => {
      run(el, 'top 100%', 'top 12%').fromTo(el, { clipPath: 'inset(0% 11% -30% 11% round 90px)' }, { clipPath: 'inset(0% 0% -30% 0% round 0px)' })
    })

    // plans: three cards open like a hand of cards, the full package grows under them, the mark drifts behind
    const slots = $('.pl-slot')
    if (wide) slots.forEach((el, i) => {
      if (i === slots.length - 1) return void run(el, 'top 104%', 'top 40%').fromTo(el, { scale: 0.8 }, { scale: 1, ease: 'power2.out' })
      const side = 1 - i // first card is on the right
      run(el, 'top 106%', 'top 42%').fromTo(el, { xPercent: -side * 62, rotation: side * 9, scale: 0.86, transformOrigin: '50% 100%' }, { xPercent: 0, rotation: 0, scale: 1, ease: 'power2.out' })
    })
    $('.plans__r').forEach((el) => { run(el.parentElement!, 'top bottom', 'bottom top').fromTo(el, { yPercent: -18, rotation: -7 }, { yPercent: 34, rotation: 5 }) })

    // questions: the rows slide in one after the other
    $('.fq2__item').forEach((el, i) => {
      run(el, 'top 106%', 'top 74%').fromTo(el, { x: -(wide ? 120 + (i % 3) * 50 : 36), scale: 0.95 }, { x: 0, scale: 1, ease: 'power2.out' })
    })

    // about: words from one side, the badge keeps its own physics
    $('.ab3-role, .ab3-text').forEach((el) => { run(el, 'top 104%', 'top 66%').fromTo(el, { x: wide ? 130 : 36 }, { x: 0, ease: 'power2.out' }) })
  }, root)
  return () => ctx.revert()
}
