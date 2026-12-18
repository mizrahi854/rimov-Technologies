import { prefersReducedMotion } from './gsap'

/**
 * Pointer depth for one surface: it leans a few degrees toward the cursor and its light (--mx / --my) follows.
 * Mouse only. Runs a frame loop only while something is still moving, and returns its own cleanup.
 */
export function tilt(el: HTMLElement, { max = 4, host = el, lift = 0 }: { max?: number; host?: HTMLElement; lift?: number } = {}) {
  if (prefersReducedMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return () => {}
  let x = 0, y = 0, h = 0, tx = 0, ty = 0, th = 0, raf = 0, last = 0
  const loop = (now: number) => {
    raf = 0
    const k = 1 - Math.exp(-Math.min(0.05, (now - (last || now - 16)) / 1000) * 8)
    last = now
    x += (tx - x) * k; y += (ty - y) * k; h += (th - h) * k
    el.style.transform = `rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg) translate3d(0, ${(-h * lift).toFixed(2)}px, 0)`
    el.style.setProperty('--mx', `${(50 + x * 50).toFixed(1)}%`)
    el.style.setProperty('--my', `${(50 + y * 50).toFixed(1)}%`)
    if (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(th - h) > 0.002) raf = requestAnimationFrame(loop)
    else last = 0
  }
  const run = () => { if (!raf) raf = requestAnimationFrame(loop) }
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const r = host.getBoundingClientRect()
    tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1))
    ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1))
    th = 1
    run()
  }
  const leave = () => { tx = 0; ty = 0; th = 0; run() }
  host.addEventListener('pointermove', move, { passive: true })
  host.addEventListener('pointerleave', leave)
  return () => {
    cancelAnimationFrame(raf)
    host.removeEventListener('pointermove', move)
    host.removeEventListener('pointerleave', leave)
  }
}

/** Marks a section while it is on screen, so its idle loops only run when someone can see them. */
export function liveWhileVisible(el: HTMLElement, onChange?: (on: boolean) => void) {
  const io = new IntersectionObserver(([e]) => { el.classList.toggle('is-live', e.isIntersecting); onChange?.(e.isIntersecting) }, { threshold: 0.12 })
  io.observe(el)
  return () => io.disconnect()
}
