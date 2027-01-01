import { lazy, Suspense, useLayoutEffect, useRef } from 'react'
import { page, type PageComponent } from './lib/page'
import { matchPath, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { ScrollTrigger } from './lib/gsap'
import { initReveals, queueRefresh } from './lib/reveal'
import { NavBar } from './components/NavBar'
import { Intro } from './components/Intro'
import { initDepth } from './lib/depth'
import './styles/depth.css'
import { SaraFooter } from './sections/sara/SaraFooter'
import { TransitionProvider, scrollToHash } from './components/Transition'
import { Home, HomeRest } from './pages/Home'
import { useCopy } from './data/live-copy'
import { A11yFab } from './components/A11yFab'
import { Dock } from './components/Dock'

const SoonPage = page(() => import('./pages/Soon'))
const Websites = page(() => import('./pages/Websites'))
const SystemsPage = page(() => import('./pages/SystemsPage'))
const Work = page(() => import('./pages/Work'))
const ProjectPage = page(() => import('./pages/ProjectPage'))
const NotFound = page(() => import('./pages/NotFound'))
const ContentPage = page(() => import('./pages/ContentPage'))
const Guides = page(() => import('./pages/Guides'))
const ReviewsPage = page(() => import('./pages/ReviewsPage'))
const Privacy = page(() => import('./pages/Legal').then((m) => ({ default: m.Privacy })))
const Accessibility = page(() => import('./pages/Legal').then((m) => ({ default: m.Accessibility })))
const DemoApp = lazy(() => import('./demo/DemoApp'))

/** The page behind an address: used by the router below, by the first load (main.tsx) and by the build (entry-server.tsx). */
const ROUTES: { path: string; Page: PageComponent }[] = [
  { path: '/systems', Page: SystemsPage },
  { path: '/websites', Page: Websites },
  { path: '/ecommerce', Page: SoonPage },
  { path: '/work', Page: Work },
  { path: '/work/:slug', Page: ProjectPage },
  { path: '/about', Page: ContentPage },
  { path: '/services/:slug', Page: ContentPage },
  { path: '/guides', Page: Guides },
  { path: '/guides/:slug', Page: ContentPage },
  { path: '/reviews', Page: ReviewsPage },
  { path: '/privacy', Page: Privacy },
  { path: '/accessibility', Page: Accessibility },
]

/** Loads the code of one address before it is rendered. A project or content page may turn out not to exist. */
export async function preloadRoute(pathname: string) {
  if (/^\/demo(\/|$)/.test(pathname)) return
  const p = pathname.replace(/(.)\/+$/, '$1')
  if (p === '/') {
    const rest = HomeRest.preload()
    if (import.meta.env.SSR) await rest // the written HTML is the whole page
    else rest.catch(() => {}) // in the browser the first screen does not wait for what is below it
    return
  }
  const hit = ROUTES.find((r) => matchPath(r.path, p))
  await Promise.all([(hit?.Page ?? NotFound).preload(), NotFound.preload()])
}

function RouteEffects({ main }: { main: React.RefObject<HTMLElement | null> }) {
  const { pathname, hash } = useLocation()
  const navType = useNavigationType()

  useLayoutEffect(() => {
    document.documentElement.classList.add('rv-ready')
    // a new page starts at its top. On a phone one scrollTo is not enough: the momentum of the last swipe, or a measurement
    // that puts the old position back, can win. So it is held there until the page has settled or the visitor scrolls.
    let hold = !hash
    const top = () => { if (hold && scrollY) window.scrollTo(0, 0) }
    const release = () => { hold = false }
    window.scrollTo(0, 0)
    ;(window as unknown as { lenis?: { scrollTo(y: number, o: object): void } }).lenis?.scrollTo(0, { immediate: true, force: true })
    ScrollTrigger.clearScrollMemory()
    const guard = [0, 60, 160, 320, 600, 900].map((ms) => window.setTimeout(top, ms))
    const mine = ['touchstart', 'wheel', 'keydown'] as const
    mine.forEach((e) => addEventListener(e, release, { passive: true }))
    let tries = 0
    // wait a frame so lazy routes and pinned scenes can measure, then honor the hash
    const tick = () => {
      if (!main.current) return
      initReveals(main.current)
      ScrollTrigger.refresh()
      top()
      if (hash) {
        // sections still on their way: their heights would move the target
        const ready = !main.current.querySelector('[data-pending]') && scrollToHash(hash, false)
        if (!ready && tries++ < 60) return void setTimeout(tick, 60)
      }
    }
    const id = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(id); guard.forEach(clearTimeout); mine.forEach((e) => removeEventListener(e, release)) }
  }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps

  // page-wide scroll dynamics (lib/depth.ts), rebuilt per route once content is in
  useLayoutEffect(() => {
    let undo = () => {}
    let t = 0
    const start = () => {
      clearTimeout(t)
      t = window.setTimeout(() => {
        if (!main.current || main.current.querySelector('[data-pending]')) return // runs again on rimov:home-ready
        undo(); undo = initDepth(main.current)
      }, 60)
    }
    start()
    addEventListener('rimov:home-ready', start)
    return () => { clearTimeout(t); removeEventListener('rimov:home-ready', start); undo() }
  }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps

  // re-scan for new reveal targets when lazy content mounts
  useLayoutEffect(() => {
    if (!main.current) return
    // only react when new reveal targets appear; never refresh in response to our own DOM work
    const mo = new MutationObserver(() => {
      if (main.current && initReveals(main.current) > 0) queueRefresh()
    })
    mo.observe(main.current, { childList: true, subtree: true })
    // something loaded and the page changed its height: the scenes below it have moved
    let h = 0, t = 0
    const ro = new ResizeObserver(([e]) => {
      const now = Math.round(e.contentRect.height)
      if (h && Math.abs(now - h) > 2) { clearTimeout(t); t = window.setTimeout(queueRefresh, 120) }
      h = now
    })
    ro.observe(main.current)
    return () => { mo.disconnect(); ro.disconnect(); clearTimeout(t) }
  }, [main])

  void navType
  return null
}

export function App() {
  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  useCopy() // contact details live in config/site.ts: when the admin's arrive, the whole page is drawn again
  // the demo is its own full-screen app: no site chrome, intro, cursor or scroll effects
  if (pathname === '/demo' || pathname.startsWith('/demo/')) {
    return (
      <Suspense fallback={<div style={{ minHeight: '100vh', background: '#e6ecee' }} />}>
        <Routes><Route path="/demo/*" element={<DemoApp />} /></Routes>
      </Suspense>
    )
  }
  return (
    <TransitionProvider>
      <a href="#main" className="skip-link">דילוג לתוכן</a>
      <Intro />
      <NavBar />
      <main id="main" ref={main} tabIndex={-1}>
        <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
          <Routes>
            <Route path="/" element={<Home />} />
            {ROUTES.map(({ path, Page }) => <Route key={path} path={path} element={<Page />} />)}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      {/* after <main> so its ref is attached when these layout effects run */}
      <RouteEffects main={main} />
      <SaraFooter key={pathname} />
      <A11yFab />
      <Dock />
    </TransitionProvider>
  )
}
