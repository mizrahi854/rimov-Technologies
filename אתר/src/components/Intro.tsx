import { useLayoutEffect, useRef, useState } from 'react'
import { gsap, prefersReducedMotion } from '../lib/gsap'
import { Lockup } from './Wordmark'

/*
  Site loader: a light, quiet screen. The official logo sits centred while a thin black
  bar fills; then the page lifts away. Plays once per session; skipped for reduced motion.
*/

let resolveIntro: () => void = () => {}
export const introDone: Promise<void> = new Promise((r) => { resolveIntro = r })
export let introPlayed = false

const KEY = 'rimov-intro'

function shouldPlay() {
  if (typeof window === 'undefined' || prefersReducedMotion() || window.location.pathname !== '/') return false
  try { return !sessionStorage.getItem(KEY) } catch { return true }
}

export function Intro() {
  const [on] = useState(shouldPlay)
  const root = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!on) { resolveIntro(); return }
    introPlayed = true
    try { sessionStorage.setItem(KEY, '1') } catch { /* private mode */ }
    const el = root.current!
    const lenis = (window as unknown as { lenis?: { stop(): void; start(): void } }).lenis
    lenis?.stop()
    document.documentElement.classList.add('is-intro')
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        onComplete: () => {
          document.documentElement.classList.remove('is-intro')
          lenis?.start()
          el.style.display = 'none'
        },
      })
      tl.fromTo('.intro__logo path', { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, stagger: 0.07 }, 0)
        .fromTo('.intro__bar i', { scaleX: 0 }, { scaleX: 1, duration: 0.75, ease: 'power2.inOut' }, 0.1)
        .to('.intro__stage', { y: -14, opacity: 0, duration: 0.3, ease: 'power2.in' }, 0.85)
        .add(() => resolveIntro(), 0.95)
        .to('.intro__paper', { opacity: 0, duration: 0.4, ease: 'power2.out' }, 1)
      tl.timeScale(1.8) // a glance, not a wait: the page is open after about half a second
    }, el)
    return () => { ctx.revert(); document.documentElement.classList.remove('is-intro'); lenis?.start() }
  }, [on])

  if (!on) return null
  return (
    <div className="intro" ref={root} aria-hidden="true">
      <div className="intro__paper" />
      <div className="intro__stage en">
        <div className="intro__logo"><Lockup className="intro__word" /></div>
        <span className="intro__bar"><i /></span>
      </div>
    </div>
  )
}
