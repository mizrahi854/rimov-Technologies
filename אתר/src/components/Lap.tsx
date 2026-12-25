import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { gsap, prefersReducedMotion } from '../lib/gsap'
import { isTouch, scrub } from '../lib/film'
import { useGsap } from '../lib/useGsap'
import '../styles/lap.css'

/*
  How one section turns into the next. The section that is left holds still by itself (position: sticky, so the browser does
  it and nothing can shake) while the next one comes over it. On top of the held section lies a still sheet the size of the
  screen, where the colour of the next section arrives in one of these shapes:
    sheet  the next section slides over with round shoulders, the held one sinks back (mouse only)
    steps  a staircase of columns that levels out
    arc    a dome that rises and flattens
    slant  a diagonal edge that straightens
    iris   a circle opens from the middle until the room is dark, and only then the next section comes
  The page keeps its natural length: the hold and the overlap cancel out (iris adds a little less than one screen).
*/
export type Exit = 'sheet' | 'steps' | 'arc' | 'slant' | 'iris'

export function Lap({ exit, to, children }: { exit?: Exit; to?: string; children?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!exit) return
    const el = body.current!
    const fit = () => el.style.setProperty('--h', `${el.offsetHeight}px`)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [exit])
  useGsap(root, () => {
    if (!exit || prefersReducedMotion()) return
    const q = gsap.utils.selector(root)
    if (exit === 'sheet' && isTouch()) return
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } })
    if (exit === 'sheet') tl.fromTo(body.current!, { scale: 1 }, { scale: 0.93, duration: 1 })
    if (exit === 'steps') tl.fromTo(q('.lap__over i'), { yPercent: 101 }, { yPercent: 0, duration: (i) => [0.5, 0.72, 0.42, 0.86, 0.6, 0.78][i] }, 0).to({}, { duration: 0.14 })
    if (exit === 'arc' || exit === 'slant') {
      tl.fromTo(q('.lap__over b'), { yPercent: 100 }, { yPercent: 0, duration: 1 }, 0)
        .fromTo(q('.lap__over i'), { scaleY: 0 }, { scaleY: 1, duration: 0.42, ease: 'sine.out' }, 0).to(q('.lap__over i'), { scaleY: 0, duration: 0.58, ease: 'sine.in' }, 0.42)
    }
    // 30 of the 190 to look at what is held, 60 for the circle; from there on the next section rides over its own colour
    if (exit === 'iris') tl.fromTo(q('.lap__over i'), { scale: 0 }, { scale: 2, duration: 0.6, ease: 'power2.in' }, 0.3).to({}, { duration: 1 })

    // where we are is read from the page itself on every scroll, never from a measurement that can go stale when something
    // above it loads and changes height. Off screen it does not listen at all.
    const gap = q('.lap__gap')[0] as HTMLElement, soft = scrub() !== true
    const at = () => { const r = gap.getBoundingClientRect(); return gsap.utils.clamp(0, 1, (innerHeight - r.top) / r.height) }
    const read = () => { const p = at(); if (soft) gsap.to(tl, { progress: p, duration: 0.18, ease: 'power1.out', overwrite: true }); else tl.progress(p) }
    tl.progress(at())
    const io = new IntersectionObserver(([e]) => {
      removeEventListener('scroll', read)
      if (e.isIntersecting) addEventListener('scroll', read, { passive: true })
      read()
    }, { rootMargin: '20% 0px' })
    io.observe(gap)
    // a jump over the gap (a menu link, back to the top) tells it nothing, so the cover is set right again when the section comes back
    const back = new IntersectionObserver(([e]) => { if (e.isIntersecting) read() }, { rootMargin: '20% 0px' })
    back.observe(root.current!)
    return () => { io.disconnect(); back.disconnect(); removeEventListener('scroll', read); gsap.killTweensOf(tl) }
  }, [exit])
  return (
    <div className="lap" data-exit={exit} ref={root} style={to ? { ['--to' as string]: to } : undefined}>
      <div className="lap__body" ref={body}>{children}</div>
      {exit && exit !== 'sheet' && (
        <div className="lap__over" aria-hidden="true">{exit === 'steps' ? [0, 1, 2, 3, 4, 5].map((i) => <i key={i} />) : exit === 'iris' ? <i /> : <b><i /></b>}</div>
      )}
      {exit && <div className="lap__gap" aria-hidden="true" />}
    </div>
  )
}
