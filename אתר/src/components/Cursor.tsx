import { useEffect, useRef } from 'react'
import { gsap, prefersReducedMotion } from '../lib/gsap'

/* FORME cursor: a solid dot that trails the pointer and swells over links (fine pointers only). */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (prefersReducedMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const el = dot.current!
    document.documentElement.classList.add('has-cursor')
    const xTo = gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3.out' })
    const yTo = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3.out' })
    const move = (e: PointerEvent) => { xTo(e.clientX); yTo(e.clientY); el.style.opacity = '1' }
    const over = (e: PointerEvent) => {
      const t = (e.target as Element).closest('a, button, [role="tab"], input, label, .f-pill')
      el.classList.toggle('is-hot', !!t)
    }
    const leave = () => { el.style.opacity = '0' }
    addEventListener('pointermove', move, { passive: true })
    addEventListener('pointerover', over, { passive: true })
    document.addEventListener('pointerleave', leave)
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerover', over); document.removeEventListener('pointerleave', leave); document.documentElement.classList.remove('has-cursor') }
  }, [])
  // the layer clips the dot to the viewport: at the screen edge (and at 0,0 before the first move) half of it would
  // otherwise hang outside and give the RTL page a sideways scroll
  return <div className="cursor-layer" aria-hidden="true"><div ref={dot} className="cursor"><i /></div></div>
}
