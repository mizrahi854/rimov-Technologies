import { gsap } from './gsap'

/*
  The two kinds of motion on the site.
  1. A film: plays once, by itself, the first time its element is really on screen. Short, and never tied to the finger.
  2. A scroll scene (scrub): only inside a stage that holds still, where the visitor needs to control the pace.
  Anything else that follows the scroll shakes on a phone: the finger moves the page on one thread, scripts answer on another.
*/

/** A finger, not a mouse: the page scrolls natively and nothing may move against it. */
export const isTouch = () => typeof matchMedia !== 'undefined' && matchMedia('(hover: none), (pointer: coarse)').matches

/** With a mouse Lenis has already smoothed the scroll, so a scene follows it exactly. A finger's scroll arrives in steps: soften them. */
export const scrub = (): number | true => (isTouch() ? 0.25 : true)

/** Calls back once, when `at` of the element (or half a screen of it) is visible. Works for sideways rows too. */
export function onSeen(el: Element, cb: () => void, at = 0.4) {
  const io = new IntersectionObserver((es) => {
    const e = es[es.length - 1]
    if (!e.isIntersecting || (e.intersectionRatio < at && e.intersectionRect.height < innerHeight * 0.5)) return
    io.disconnect()
    cb()
  }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7] })
  io.observe(el)
  return () => io.disconnect()
}

/** A short film: its first frame is set at once, it plays once when seen and stays on its last frame. Call inside a gsap context. */
export function film(el: Element, build: (tl: gsap.core.Timeline) => void, { at = 0.4, delay = 0 } = {}) {
  const tl = gsap.timeline({ paused: true, delay, defaults: { ease: 'power3.out', duration: 0.7 } })
  build(tl)
  return onSeen(el, () => tl.play(), at)
}
