import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { useGsap } from '../../lib/useGsap'
import { gsap, prefersReducedMotion } from '../../lib/gsap'
import { film, scrub } from '../../lib/film'
import { R_PATH } from '../../components/RMark'
import { LiquidCta } from '../../components/LiquidCta'
import { scrollToHash } from '../../components/Transition'

/* Shared pieces of the /systems page: scenes, scaled drawings, line icons and small app marks. */

export type Pick = <T extends Element = HTMLElement>(s: string) => T[]
/** A timeline tied to the scroll: `from` and `to` are ScrollTrigger positions of `trigger`. */
export type Reel = (trigger: Element, from: string, to: string | (() => string), fluid?: boolean) => gsap.core.Timeline

/** A short film (lib/film.ts): plays once, by itself, when `el` is on screen. */
export type Film = (el: Element, build: (tl: gsap.core.Timeline) => void, o?: { at?: number; delay?: number }) => void

/**
 * Motion of one section. `reel` is a scene on the visitor's scroll (only inside a stage that holds still), `film` plays once.
 * Everything is written in its finished state, so without scripts or with reduced motion the picture is simply complete.
 */
export function useScroll(root: RefObject<HTMLElement | null>, build: (reel: Reel, $: Pick, film: Film, el: HTMLElement) => void | (() => void), deps: unknown[] = []) {
  useGsap(root, () => {
    if (prefersReducedMotion()) return
    const el = root.current!, off: (() => void)[] = []
    el.classList.add('is-reel')
    const reel: Reel = (trigger, start, end, invalidateOnRefresh = false) => gsap.timeline({ defaults: { ease: 'power2.out' }, scrollTrigger: { trigger, start, end, scrub: scrub(), invalidateOnRefresh } })
    const undo = build(reel, ((s: string) => [...el.querySelectorAll(s)]) as Pick, (...a) => { off.push(film(...a)) }, el)
    return () => { off.forEach((f) => f()); undo?.(); el.classList.remove('is-reel') }
  }, deps)
}

/** The first time a group of cards is reached they all rise together, one after the other. Afterwards they stand still. */
export function rise(film: Film, grid: Element, cards: Element[]) {
  const phone = innerWidth < 761
  film(grid, (tl) => {
    tl.from(cards, { y: phone ? 80 : (i) => 150 + (i % 3) * 50, rotate: phone ? 0 : (i) => ((i % 3) - 1) * 4, scale: phone ? 0.96 : 0.9, opacity: 0, duration: phone ? 0.8 : 1.05, ease: 'expo.out', stagger: 0.08, clearProps: 'transform,opacity' })
  }, { at: 0.06 })
}

/** A number that counts up to what is written in the element. The words around it stay. */
export function count(tl: gsap.core.Timeline, el: HTMLElement, at: gsap.Position = 0, duration = 0.9) {
  const node = [...el.childNodes].find((n) => n.nodeType === 3 && /\d/.test(n.textContent || '')) as Text | undefined
  if (!node) return
  const full = node.data, to = Number(full.replace(/[^\d]/g, '')), v = { n: 0 }
  tl.fromTo(v, { n: 0 }, { n: to, duration, ease: 'power2.out', onUpdate: () => { node.data = v.n >= to ? full : full.replace(/\d[\d,]*/, Math.round(v.n).toLocaleString('en-US')) } }, at)
}

/** The scroll position of one moment (0 to 1) inside a held section. */
export function goTo(track: HTMLElement, p: number) {
  const top = track.getBoundingClientRect().top + scrollY
  window.scrollTo({ top: top + (track.offsetHeight - innerHeight) * p, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

/** A drawing made at one size and scaled down (never up past `max`) to the width it gets. */
export function Stage({ w, h, className = '', min = 0, max = 1, children }: { w: number; h: number; className?: string; min?: number; max?: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!
    const fit = () => el.style.setProperty('--fit', String(Math.max(min, Math.min(max, el.clientWidth / w))))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [w, min, max])
  return (
    <div ref={ref} className={`y-stage ${className}`} style={{ '--w': `${w}px`, '--h': `${h}px` } as CSSProperties} aria-hidden="true">
      <div className="y-stage__in">{children}</div>
    </div>
  )
}

/** Draws strokes. Give the paths pathLength={1}. */
export const drawLines = (tl: gsap.core.Timeline, els: Element[], at: gsap.Position = 0, duration = 0.8, stagger = 0.06) =>
  tl.fromTo(els, { strokeDasharray: '0 2' }, { strokeDasharray: '1 2', duration, stagger, ease: 'sine.inOut' }, at)

/** CSS matrix3d that lays a w×h box on four corners: top left, top right, bottom right, bottom left. */
export function quad(w: number, h: number, [a, b, c, d]: [number, number][]) {
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], dx3 = a[0] - b[0] + c[0] - d[0]
  const dy1 = b[1] - c[1], dy2 = d[1] - c[1], dy3 = a[1] - b[1] + c[1] - d[1]
  const det = dx1 * dy2 - dx2 * dy1
  const g = (dx3 * dy2 - dx2 * dy3) / det, k = (dx1 * dy3 - dx3 * dy1) / det
  const m = [
    (b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w,
    (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h,
    0, 0, 1, 0, a[0], a[1], 0, 1,
  ]
  return `matrix3d(${m.map((n) => +n.toFixed(7)).join(',')})`
}

/* ───────── line icons, 24px grid ───────── */
const D = {
  bulb: 'M9 17.5h6M10 20.5h4M12 6.5a5 5 0 0 0-3 9c.6.5 1 1.2 1 2h4c0-.8.4-1.5 1-2a5 5 0 0 0-3-9zM12 2v1.5M4.5 5l1 1M19.5 5l-1 1M2.5 11.5H4M20 11.5h1.5',
  bolt: 'M13 3 5.5 13.5H11L10 21l8-11h-5.5z',
  chat: 'M12 4c5 0 8.5 3 8.5 7.6S17 19.4 12 19.4H4l1.2-3.1C4 15 3.5 13.5 3.5 11.6 3.5 7 7 4 12 4zM8.5 10h7M8.5 13.5h4.5',
  cal: 'M4 6.5h16V20H4zM4 10.5h16M8 4v4M16 4v4M8 14h2M14 14h2M8 17h2',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c.6-4 3.7-6 7.5-6s6.9 2 7.5 6',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  x: 'M7 7l10 10M17 7 7 17',
  plus: 'M12 5v14M5 12h14',
  shield: 'M12 3.5 5 6v5.5c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6zM8.8 12l2.3 2.3 4.2-4.5',
  chart: 'M4 4v16h16M8 14l3.5-4 3 2.5L19 7',
  doc: 'M7 3.5h7L18.5 8v12.5H5.5v-17zM14 3.5V8h4.5M8.5 12.5h7M8.5 16h5',
  card: 'M3 6h18v12H3zM3 10h18M6.5 14.5h4',
  truck: 'M2.5 6.5h11v10h-11zM13.5 10h4l3.5 3.5v3h-7.5M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  phone: 'M5 4h4l1.5 5-2.3 1.5c1 2.5 2.8 4.3 5.3 5.3L15 13.5l5 1.5v4c0 .6-.4 1-1 1C11 20 4 13 4 5c0-.6.4-1 1-1z',
  brush: 'M4 20c3 0 5-1 5-3.5S7 14 6 14.5 5 18 4 20zM9.5 14.5 19 4.5c1-.8 1.8 0 1 1L11.5 16',
  box: 'M12 3.5 20 8v8.5L12 21l-8-4.5V8zM4 8l8 4.5L20 8M12 12.5V21',
  calc: 'M6 3.5h12v17H6zM9 7h6M9 11.5h.01M12 11.5h.01M15 11.5h.01M9 15.5h.01M12 15.5h.01M15 15.5h.01',
  wrench: 'M14.5 6.5a4 4 0 0 1 5-2l-2.5 2.5 1 1 2.5-2.5a4 4 0 0 1-5.5 5L7 18.5a1.8 1.8 0 0 1-2.5-2.5L12.5 8.5',
  mega: 'M4 10v4h3l8 4V6L7 10zM18 9c1.3 1.8 1.3 4.2 0 6M8 14l1 5h2.5l-1-3.8',
  store: 'M4 9.5 5.5 4h13L20 9.5c0 3-4 3-4 0 0 3-4 3-4 0 0 3-4 3-4 0 0 3-4 3-4 0zM5.5 12v8h13v-8M10 20v-5h4v5',
  gear: 'M10 3.2h4l.6 2.5 1.7 1 2.5-.8 2 3.5-1.9 1.7v2l1.9 1.7-2 3.5-2.5-.8-1.7 1-.6 2.5h-4l-.6-2.5-1.7-1-2.5.8-2-3.5 1.9-1.7v-2L3.200 9.400l2-3.5 2.5.8 1.7-1zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20.5 20.5',
  send: 'M20.5 3.5 3.5 10l7 3 3 7.5zM10.5 13 20.5 3.5',
  down: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14',
  home: 'M4 11 12 4l8 7v9h-5.5v-5h-5v5H4z',
  list: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01',
  mail: 'M3.5 6h17v12h-17zM3.5 6.5 12 13l8.5-6.5',
  back: 'M14.5 6 8.5 12l6 6',
  arrow: 'M19 12H5M11 6l-6 6 6 6',
  spark: 'M10 4c.8 4.5 2.5 6.2 7 7-4.5.8-6.2 2.5-7 7-.8-4.5-2.5-6.2-7-7 4.5-.8 6.2-2.5 7-7zM18.5 3c.3 1.7 1 2.4 2.5 2.7-1.5.3-2.2 1-2.5 2.7-.3-1.7-1-2.4-2.5-2.7 1.5-.3 2.2-1 2.5-2.7z',
  branch: 'M6 12h5M18 6l-7 6 7 6M18 7.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM18 19.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM5 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  mic: 'M12 14a3 3 0 0 0 3-3V7a3 3 0 1 0-6 0v4a3 3 0 0 0 3 3zM6 11a6 6 0 0 0 12 0M12 17v3.5',
  building: 'M5 20.5V8l7-4v16.5M12 9h7v11.5M3.5 20.5h17M8 10v.01M8 13.5v.01M8 17v.01M15.5 12.5v.01M15.5 16v.01',
}
export type IconName = keyof typeof D
export const I = ({ n, s = 1.5, className = '' }: { n: IconName; s?: number; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`y-i ${className}`} style={{ strokeWidth: s }} aria-hidden="true"><path d={D[n]} /></svg>
)

export const R = ({ className = '' }: { className?: string }) => <svg viewBox="0 0 926 734" className={className} aria-hidden="true"><path fill="currentColor" d={R_PATH} /></svg>

/* ───────── marks of the tools a system can talk to ───────── */
const petals = Array.from({ length: 12 }, (_, i) => <path key={i} d="M12 3.2v5.3" transform={`rotate(${i * 30} 12 12)`} />)
export const APPS = {
  whatsapp: { name: 'WhatsApp', sub: 'הודעות מלקוחות', bg: '#25d366', art: <g fill="none" stroke="#fff" strokeWidth="1.7" strokeLinejoin="round"><path d="M4.5 19.5 5.7 15.7a7.8 7.8 0 1 1 2.9 2.8z" /><path fill="#fff" stroke="none" d="M9.5 8c-.8.3-1.2 1.2-1 2.2.5 2.5 2.9 4.9 5.4 5.4 1 .2 1.9-.3 2.2-1.1l.1-.7-2.2-1.1-1 1.1c-1.3-.5-2.3-1.5-2.8-2.8l1-1-1-2.1z" /></g> },
  gmail: { name: 'Gmail', sub: 'מיילים ללקוחות', bg: '#fff', art: <g><path fill="#4285f4" d="M3.5 18.5V8.2l3.8 2.9v7.4z" /><path fill="#34a853" d="M16.7 18.5v-7.4l3.8-2.9v10.3z" /><path fill="#fbbc04" d="m16.7 6.6 1.7-1.2c1-.6 2.1.1 2.1 1.3v1.5l-3.8 2.9z" /><path fill="#c5221f" d="M7.3 11.1 3.5 8.2V6.7c0-1.2 1.1-1.9 2.1-1.3l1.7 1.2z" /><path fill="#ea4335" d="m7.3 6.6 4.7 3.5 4.7-3.5v4.5L12 14.7l-4.7-3.6z" /></g> },
  calendar: { name: 'Google Calendar', sub: 'תורים ופגישות', bg: '#fff', art: <g><path fill="#fff" d="M6 6h12v12H6z" /><path fill="#4285f4" d="M6 3.5h12V7H6z" /><path fill="#1967d2" d="M18 3.5c1.5 0 2.5 1 2.5 2.5V7H17V3.5z" /><path fill="#fbbc04" d="M17 7h3.5v10H17z" /><path fill="#34a853" d="M7 17h10v3.5H7z" /><path fill="#ea4335" d="M17 17h3.5L17 20.5z" /><path fill="#4285f4" d="M3.5 6A2.5 2.5 0 0 1 6 3.5h1V18H3.5z" /><path fill="#188038" d="M3.5 17H7v3.5H6A2.5 2.5 0 0 1 3.5 18z" /><text x="12" y="15" textAnchor="middle" fontSize="8" fontWeight="600" fill="#1a73e8" fontFamily="Arial">31</text></g> },
  slack: { name: 'Slack', sub: 'עדכונים לצוות', bg: '#fff', art: <g fill="none" strokeWidth="3.6" strokeLinecap="round"><path stroke="#36c5f0" d="M9.9 5.5v0M5.5 9.9h4.4" /><path stroke="#2eb67d" d="M18.5 9.9v0M14.1 5.5v4.4" /><path stroke="#ecb22e" d="M14.1 18.5v0M18.5 14.1h-4.4" /><path stroke="#e01e5a" d="M5.5 14.1v0M9.9 18.5v-4.4" /></g> },
  sheets: { name: 'Google Sheets', sub: 'טבלאות ודוחות', bg: '#fff', art: <g><path fill="#0f9d58" d="M6.5 3H14l4.5 4.5V21h-12z" /><path fill="#87ceac" d="M14 3v4.5h4.5z" /><path fill="none" stroke="#fff" strokeWidth="1.2" d="M9 11.5h7v6H9zM9 14.5h7M12.5 11.5v6" /></g> },
  monday: { name: 'monday', sub: 'ניהול משימות', bg: '#fff', art: <g strokeWidth="3.8" strokeLinecap="round" fill="none"><path stroke="#ff3d57" d="M5 15.5 8 9" /><path stroke="#ffcb00" d="M11 15.5 14 9" /><path stroke="#00d647" d="M18.5 15.2v0" /></g> },
  drive: { name: 'Google Drive', sub: 'קבצים ומסמכים', bg: '#fff', art: <g><path fill="#0066da" d="m5.6 19.5 3.2-5.6H21l-3.2 5.6z" transform="translate(-.3)" /><path fill="#00ac47" d="M8.7 4.5 2.7 14l3 5.5 6-10.3z" /><path fill="#ffba00" d="M8.7 4.5h6.6L21 13.9h-6.5z" /></g> },
  make: { name: 'Make', sub: 'אוטומציות', bg: '#6d3bff', art: <g stroke="#fff" strokeWidth="3" strokeLinecap="round"><path d="M5.5 17 9 7M11.5 17 15 7M18.5 17V7" /></g> },
  star: { name: 'CRM', sub: 'לקוחות ועסקאות', bg: '#fff', art: <g stroke="#635bff" strokeWidth="2.4" strokeLinecap="round">{petals}</g> },
} satisfies Record<string, { name: string; sub: string; bg: string; art: ReactNode }>
export type AppName = keyof typeof APPS
export const App = ({ n, className = '' }: { n: AppName; className?: string }) => (
  <i className={`y-app ${className}`} style={{ background: APPS[n].bg }}><svg viewBox="0 0 24 24" aria-hidden="true">{APPS[n].art}</svg></i>
)

/** Text typed one letter at a time: hidden letters keep their place, so nothing jumps. */
export function Typed({ children }: { children: string }) {
  return <>{children.split(' ').flatMap((w, i) => [i ? ' ' : '', <span key={i} className="y-tw">{[...w].map((c, k) => <i key={k} className="y-ch">{c}</i>)}</span>])}</>
}
export const type = (tl: gsap.core.Timeline, els: Element[], at: gsap.Position = 0, each = 0.022) =>
  tl.fromTo(els, { opacity: 0 }, { opacity: 1, duration: 0.05, stagger: each, ease: 'none' }, at)

/**
 * The page's heading, in the voice of its opening: a small tag, large even lines, a plain sentence and the site's own
 * button (pill and joined circle). It comes up once, when it is first seen.
 */
export function Hd({ id, chip, icon = 'spark', lines, text, cta, side = false, dark = false, children }: { id: string; chip?: string; icon?: IconName; lines: string[]; text?: ReactNode; cta?: string; side?: boolean; dark?: boolean; children?: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  // the words of the heading itself: lib/depth.ts
  useScroll(ref, (_, $, film, el) => film(el, (tl) => {
    tl.from($('.op-chip'), { y: 40, opacity: 0, duration: 0.9 }, 0).from($('.hd__p, .hd__a'), { y: 40, opacity: 0, duration: 0.9, stagger: 0.1 }, 0.1)
  }, { at: 0.25 }))
  return (
    <header className={`hd${side ? ' hd--side' : ''}${dark ? ' hd--dark' : ''}`} ref={ref}>
      {chip && <p className="op-chip"><I n={icon} s={1.7} />{chip}</p>}
      <h2 className="hd__t" id={id}>{lines.map((l) => <span key={l}>{l} </span>)}</h2>
      {text && <p className="hd__p">{text}</p>}
      {cta && <div className="hd__a"><LiquidCta tone={dark ? 'light' : 'dark'} onClick={() => scrollToHash('#contact')}>{cta}</LiquidCta></div>}
      {children}
    </header>
  )
}
