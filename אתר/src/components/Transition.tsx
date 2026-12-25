import { createContext, useCallback, useContext, useRef, type ReactNode, type MouseEvent } from 'react'
import { Link, useLocation, useNavigate, type LinkProps } from 'react-router-dom'
import { gsap, prefersReducedMotion } from '../lib/gsap'
import { Wordmark } from './Wordmark'

type Ctx = { go: (to: string) => void }
const TransitionCtx = createContext<Ctx>({ go: () => {} })

export const HEADER_OFFSET = 96

/** Where an element sits in the page, free of any scroll-driven transform on it or around it. */
function pageTop(el: HTMLElement) {
  // a section that is being held (components/Lap) is measured where it belongs, not where it is held
  const held = el.closest<HTMLElement>('.lap__body')
  if (held) held.style.position = 'static' // not relative: its top offset would be counted
  let y = 0
  for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) y += n.offsetTop
  if (held) held.style.position = ''
  return y
}

export function scrollToHash(hash: string, smooth = true) {
  const id = decodeURIComponent(hash.replace(/^#/, ''))
  if (!id) return false
  const el = document.getElementById(id)
  if (!el) return false
  // pinned scenes publish the scroll position where their content is settled
  const top = el.dataset.scrollTop ? Number(el.dataset.scrollTop) : pageTop(el) - HEADER_OFFSET
  window.scrollTo({ top: Math.max(0, top), behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' })
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1')
  el.focus({ preventScroll: true })
  return true
}

/**
 * Page change with ELEMENT-style vertical blinds (~650ms total). Any new navigation during the sweep cancels it and navigates at once.
 */
export function TransitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const sheet = useRef<HTMLDivElement>(null)
  const tl = useRef<gsap.core.Timeline | null>(null)

  const go = useCallback(
    (to: string) => {
      const url = new URL(to, window.location.href)
      const samePage = url.pathname === location.pathname
      if (samePage) {
        if (url.hash) {
          if (url.hash !== location.hash) window.history.replaceState(null, '', url.pathname + url.hash)
          scrollToHash(url.hash)
        } else {
          window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
        }
        return
      }
      const el = sheet.current
      if (tl.current?.isActive() || !el || prefersReducedMotion()) {
        tl.current?.kill()
        if (el) gsap.set(el, { autoAlpha: 0 })
        navigate(url.pathname + url.hash)
        return
      }
      // ELEMENT page change: vertical blinds drop from the top, the route swaps, blinds lift away
      const cols = el.querySelectorAll('.page-sheet__col')
      const order = [3, 6, 1, 4, 7, 0, 5, 2]
      tl.current = gsap
        .timeline({ defaults: { ease: 'power3.inOut' } })
        .set(el, { autoAlpha: 1 })
        .fromTo(cols, { scaleY: 0, transformOrigin: '50% 0%' }, { scaleY: 1, duration: 0.32, stagger: (i) => order[i] * 0.025 })
        .fromTo('.page-sheet__mark', { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.25 }, '-=0.12')
        .add(() => navigate(url.pathname + url.hash))
        .to('.page-sheet__mark', { yPercent: -60, opacity: 0, duration: 0.18 }, '+=0.05')
        .to(cols, { scaleY: 0, transformOrigin: '50% 100%', duration: 0.32, stagger: (i) => order[i] * 0.025 }, '<')
        .set(el, { autoAlpha: 0 })
    },
    [location.pathname, location.hash, navigate],
  )

  return (
    <TransitionCtx.Provider value={{ go }}>
      {children}
      <div ref={sheet} className="page-sheet" aria-hidden="true">
        {Array.from({ length: 8 }, (_, k) => <i key={k} className="page-sheet__col" />)}
        <Wordmark className="page-sheet__mark" title={null} />
      </div>
    </TransitionCtx.Provider>
  )
}

export const useGo = () => useContext(TransitionCtx).go

/** Internal link that plays the page transition. Modifier-clicks fall through to the browser. */
export function TLink({ to, onClick, ...rest }: LinkProps & { to: string }) {
  const go = useGo()
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    go(to)
  }
  return <Link to={to} onClick={handle} {...rest} />
}
