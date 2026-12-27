import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { flushSync } from 'react-dom'
import { gsap } from 'gsap'
import { BarChart3, Bell, EyeOff, FileText, MessageCircle, MessagesSquare, TrendingUp, Workflow, CalendarDays, ChevronLeft, House, KanbanSquare, Menu, Moon, Plus, Search, Settings2, Sun, UsersRound, X, type LucideIcon } from 'lucide-react'
import { INSIGHTS, ME } from './data'
import { Face, N, nav, over, short, Symbol, type Over } from './ui'
import { compact, enter, still, useCompact } from './motion'
import { Home } from './screens/Home'
import { Pipeline } from './screens/Pipeline'
import { Customers } from './screens/Customers'
import { Calendar } from './screens/Calendar'
import { Reports } from './screens/Reports'
import { Deals } from './screens/Deals'
import { Deal } from './screens/Deal'
import { Customer } from './screens/Customer'
import { Messages } from './screens/Messages'
import { Forecasts } from './screens/Forecasts'
import { Automations } from './screens/Automations'
import { Quote } from './screens/Quote'
import { Login } from './screens/Login'
import { Windows } from './Windows'

/** The first five are in the bar; the others light up the one they belong to (`under`) and are reached from the menu or from a card. */
const BAR = 5
const PAGES: { id: string; name: string; icon: LucideIcon; Page: ComponentType; under?: string; menu?: boolean }[] = [
  { id: 'home', name: 'ראשי', icon: House, Page: Home },
  { id: 'pipeline', name: 'עסקאות', icon: KanbanSquare, Page: Pipeline },
  { id: 'customers', name: 'לקוחות', icon: UsersRound, Page: Customers },
  { id: 'calendar', name: 'יומן', icon: CalendarDays, Page: Calendar },
  { id: 'reports', name: 'דוחות', icon: BarChart3, Page: Reports },
  { id: 'messages', name: 'הודעות', icon: MessagesSquare, Page: Messages, under: 'customers', menu: true },
  { id: 'forecasts', name: 'תחזיות', icon: TrendingUp, Page: Forecasts, under: 'reports', menu: true },
  { id: 'automations', name: 'אוטומציות', icon: Workflow, Page: Automations, under: 'home', menu: true },
  { id: 'quote', name: 'הצעת מחיר', icon: FileText, Page: Quote, under: 'pipeline', menu: true },
  { id: 'deals', name: 'רשימת עסקאות', icon: KanbanSquare, Page: Deals, under: 'pipeline' },
  { id: 'deal', name: 'פרטי עסקה', icon: KanbanSquare, Page: Deal, under: 'pipeline' },
  { id: 'customer', name: 'כרטיס לקוח', icon: UsersRound, Page: Customer, under: 'customers' },
  { id: 'login', name: 'כניסה', icon: House, Page: Login },
]
const lit = (i: number) => (i < BAR ? i : Math.max(0, PAGES.findIndex((p) => p.id === PAGES[i].under)))
const ask = new URLSearchParams(location.search)
const fromHash = () => Math.max(0, PAGES.findIndex((p) => p.id === location.hash.replace(/^#\/?/, '')))

/** Every page is drawn on a 1920×1080 frame that scales to the window, so a recording looks the same at any size. */
function useFrame() {
  const fit = () => Math.min(innerWidth / 1920, innerHeight / 1080)
  const [z, set] = useState(fit)
  useEffect(() => { const on = () => set(fit()); addEventListener('resize', on); return () => removeEventListener('resize', on) }, [])
  return useCompact() ? undefined : z
}

/**
 * The bar holds its links twice: dark on light, and light on black. The black copy is only visible through a pill-shaped
 * window. On a page change the window's front edge runs ahead and its back edge follows, so the pill stretches and settles.
 */
function Nav({ at, go }: { at: number; go: (i: number) => void }) {
  const bar = useRef<HTMLElement>(null), black = useRef<HTMLDivElement>(null)
  const pos = useRef<{ l: number; r: number } | null>(null)
  useLayoutEffect(() => {
    const place = (move: boolean) => {
      const b = bar.current!, el = b.querySelectorAll<HTMLElement>('.v-nav__base button')[at]
      const to = { l: el.offsetLeft, r: b.clientWidth - el.offsetLeft - el.offsetWidth }
      const draw = () => { black.current!.style.clipPath = `inset(6px ${p.r}px 6px ${p.l}px round 25px)` }
      const p = (pos.current ??= { ...to })
      gsap.killTweensOf(p)
      if (!move || still()) { Object.assign(p, to); return draw() }
      const left = to.l < p.l
      gsap.to(p, { l: to.l, duration: left ? 0.34 : 0.62, ease: left ? 'power3.out' : 'power3.inOut', onUpdate: draw })
      gsap.to(p, { r: to.r, duration: left ? 0.62 : 0.34, ease: left ? 'power3.inOut' : 'power3.out', onUpdate: draw })
    }
    place(true)
    // the links get their final width once the font is in; only the first placement has to wait for it
    if (document.fonts.status === 'loaded') return
    let here = true
    void document.fonts.ready.then(() => { if (here) place(false) })
    return () => { here = false }
  }, [at])
  // a rotated phone or a resized window moves the links
  useEffect(() => {
    const ro = new ResizeObserver(() => {
      const b = bar.current!, el = b.querySelector<HTMLElement>('[aria-current]')
      if (!el || !pos.current || gsap.isTweening(pos.current)) return
      Object.assign(pos.current, { l: el.offsetLeft, r: b.clientWidth - el.offsetLeft - el.offsetWidth })
      black.current!.style.clipPath = `inset(6px ${pos.current.r}px 6px ${pos.current.l}px round 25px)`
    })
    ro.observe(bar.current!)
    return () => ro.disconnect()
  }, [])
  const items = (live: boolean) => PAGES.slice(0, BAR).map(({ id, name, icon: I }, i) => <button key={id} type="button" tabIndex={live ? 0 : -1} aria-current={live && i === at ? 'page' : undefined} onClick={() => go(i)}><I size={18} strokeWidth={1.5} /><span>{name}</span></button>)
  return <nav className="v-nav" ref={bar} aria-label="ניווט ראשי"><div className="v-nav__base">{items(true)}</div><div className="v-nav__black" ref={black} aria-hidden="true">{items(false)}</div></nav>
}

function Drawer({ open, at, go, close, show }: { show: () => void; open: boolean; at: number; go: (i: number) => void; close: () => void }) {
  const x = useRef<HTMLElement>(null)
  useEffect(() => { if (open) x.current?.focus({ preventScroll: true }) }, [open])
  return (
    <div className={`v-drawer${open ? ' is-open' : ''}`} inert={!open}>
      <div className="v-veil" onClick={close} />
      <aside ref={x} tabIndex={-1} aria-label="תפריט המערכת">
        <div className="v-drawer__nav">
          <div className="v-brand"><Symbol size={24} /><b dir="ltr">VELORA</b></div>
          <h2>מרחב העבודה<br />של הצוות</h2>
          <button type="button" className="v-field" onClick={() => { close(); over('search') }}><Search size={18} strokeWidth={1.4} />חיפוש במערכת</button>
          <ul>{PAGES.map(({ id, name, icon: I, menu }, i) => (i < BAR || menu) && <li key={id}><button type="button" aria-current={i === at ? 'page' : undefined} onClick={() => go(i)}><I size={20} strokeWidth={1.4} />{name}</button></li>)}</ul>
          <div className="v-drawer__me"><Face src={ME.pic} name="" size={44} /><div>{ME.name}<p>{ME.role}</p></div><button type="button" className="v-go" aria-label="כלי הצגה" title="כלי הצגה" onClick={() => { close(); show() }}><Settings2 size={18} strokeWidth={1.4} /></button></div>
        </div>
        <div className="v-drawer__cards">
          <button type="button" className="v-go v-drawer__x" aria-label="סגירת התפריט" onClick={close}><X size={19} strokeWidth={1.4} /></button>
          <button type="button" className="v-tile v-tile--ai" onClick={() => { close(); over('ai') }}><h3>כדאי לטפל היום</h3><p>{INSIGHTS[0].title}, בשווי <b>{short(INSIGHTS[0].value)}</b>. {INSIGHTS[0].sub}.</p><div className="v-dots" aria-hidden="true">{Array.from({ length: 27 * 8 }, (_, i) => { const d = Math.hypot((i % 27) - 9, ((i / 27) | 0) - 4); return <i key={i} style={{ scale: Math.max(0.28, 1.25 - d * 0.24) }} /> })}</div></button>
          {([['הצעות מחיר', 193, 'quote'], ['חוזים', 86, 'deals'], ['סיכומי פגישות', 271, 'calendar']] as const).map(([name, n, to], i) => (
            <div key={name} className="v-files"><i /><i /><button type="button" className="v-tile" onClick={() => { close(); nav(to) }}><span><h3>{name}</h3><p><N>{n}</N> {i === 2 ? 'מסמכים' : 'קבצים'}</p></span><ChevronLeft size={20} strokeWidth={1.3} /></button></div>
          ))}
        </div>
      </aside>
    </div>
  )
}

export function Shell() {
  const zoom = useFrame()
  const [at, setAt] = useState(fromHash), [page, setPage] = useState(at)
  const [menu, setMenu] = useState(() => new URLSearchParams(location.search).has('menu')), [dark, setDark] = useState(() => new URLSearchParams(location.search).has('dark'))
  const [win, setWin] = useState<Over | null>(() => ask.get('over') as Over | null), [toast, setToast] = useState(''), [rev, setRev] = useState(0)
  const [tools, setTools] = useState(false), [blur, setBlur] = useState(() => ask.has('blur'))
  const stage = useRef<HTMLDivElement>(null)
  useEffect(() => { const on = (e: Event) => setWin((e as CustomEvent<Over>).detail); addEventListener('velora', on); return () => removeEventListener('velora', on) }, [])
  useEffect(() => { document.documentElement.classList.toggle('v-private', blur) }, [blur])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2600); return () => clearTimeout(t) }, [toast])
  const go = useCallback((i: number) => { setMenu(false); location.hash = PAGES[i].id }, [])

  useEffect(() => {
    const hash = () => setAt(fromHash())
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setMenu(false); return setWin('search') }
      if (e.target instanceof HTMLInputElement && e.key !== 'Escape') return
      if (e.key === 'Escape') { setMenu(false); setWin(null) }
      else if (e.metaKey || e.ctrlKey || e.altKey) return
      else if (e.code === 'KeyH') setTools((t) => !t)
      else if (e.code === 'KeyB') setBlur((b) => !b)
      else if (+e.key >= 1 && +e.key <= BAR) go(+e.key - 1)
    }
    addEventListener('hashchange', hash); addEventListener('keydown', key)
    return () => { removeEventListener('hashchange', hash); removeEventListener('keydown', key) }
  }, [go])

  // the old page leaves quickly, then the new one is mounted and arrives
  useLayoutEffect(() => {
    if (at === page) return
    if (still()) return setPage(at)
    const t = gsap.to(stage.current, { opacity: 0, y: -10, duration: 0.16, ease: 'power2.in', onComplete: () => setPage(at) })
    return () => { t.kill() }
  }, [at, page])
  useLayoutEffect(() => {
    gsap.set(stage.current, { clearProps: 'opacity,transform' })
    window.scrollTo(0, 0)
    return enter(stage.current!)
  }, [page, rev])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0d0d11' : '#dcdee9')
  }, [dark])
  useEffect(() => { document.documentElement.classList.toggle('v-lock', menu || !!win); return () => document.documentElement.classList.remove('v-lock') }, [menu, win])
  // phone: the bar at the thumb steps aside while reading down, and returns on the way up or at either end of the page
  useEffect(() => {
    let last = scrollY, up = 0
    // 130: the empty strip at the end of a page, wider than what Safari's own bars take while they fold
    const on = () => {
      const y = Math.max(0, scrollY), d = y - last, end = document.documentElement.scrollHeight - innerHeight
      last = y; up = d < 0 ? up - d : 0
      const root = document.documentElement.classList
      if (!compact() || y < 80 || y > end - 130 || up > 20) root.remove('v-down')
      else if (d > 3) root.add('v-down')
    }
    addEventListener('scroll', on, { passive: true })
    return () => { removeEventListener('scroll', on); document.documentElement.classList.remove('v-down') }
  }, [page])
  /** Black spreads over the screen as a circle from the button that was pressed. */
  const flip = (e: React.MouseEvent) => {
    const b = e.currentTarget.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2
    if (!document.startViewTransition || still()) return setDark(!dark)
    void document.startViewTransition(() => flushSync(() => setDark(!dark))).ready.then(() => {
      const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
      document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 750, easing: 'cubic-bezier(.65, 0, .25, 1)', pseudoElement: '::view-transition-new(root)' })
    }).catch(() => {})
  }

  const { Page } = PAGES[page], door = PAGES[page].id === 'login'
  return (
    <div className="v-world">
      <div className="v-frame" style={{ zoom }}>
        {!door && <header className="v-top" inert={!!win}>
          <button type="button" className="v-round" aria-label="פתיחת התפריט" aria-expanded={menu} onClick={() => setMenu(true)}><Menu size={20} strokeWidth={1.4} /></button>
          <div className="v-brand"><Symbol size={24} /><b dir="ltr">VELORA</b></div>
          <Nav at={lit(at)} go={go} />
          <button type="button" className="v-round v-wide" aria-label="העוזר" onClick={() => setWin('ai')}><MessageCircle size={19} strokeWidth={1.4} /></button>
          <button type="button" className="v-round v-wide" aria-label="חיפוש" onClick={() => setWin('search')}><Search size={19} strokeWidth={1.4} /></button>
          <button type="button" className="v-round" aria-label={dark ? 'מעבר למצב בהיר' : 'מעבר למצב כהה'} onClick={flip}>{dark ? <Sun size={19} strokeWidth={1.4} /> : <Moon size={19} strokeWidth={1.4} />}</button>
          <button type="button" className="v-round" aria-label="הודעות חדשות" onClick={() => nav('messages')}><Bell size={19} strokeWidth={1.4} /><b /></button>
          <span className="v-wide"><Face src={ME.pic} name={ME.name} size={50} /></span>
          <button type="button" className="v-btn v-btn--ink v-new" aria-label="עסקה חדשה" onClick={() => setWin('new')}><Plus size={18} strokeWidth={1.5} /><span>עסקה חדשה</span></button>
        </header>}
        <main ref={stage} className={`v-stage${door ? ' v-stage--door' : ''}`} key={`${page}-${rev}`} inert={!!win}><Page /></main>
        <Drawer open={menu} at={at} go={go} close={() => setMenu(false)} show={() => setTools(true)} />
        <Windows at={win} close={() => setWin(null)} pages={PAGES} done={(t) => { setToast(t); if (PAGES[at].id === 'pipeline') setRev(rev + 1); else nav('pipeline') }} />
        <div className={`v-toast${toast ? ' is-on' : ''}`} role="status">{toast}</div>
        {tools && <div className="v-tools" role="toolbar" aria-label="כלי הצגה">
          {PAGES.map((p, i) => <button key={p.id} type="button" aria-pressed={i === at && !win} onClick={() => { setWin(null); go(i) }}>{p.name}</button>)}
          {([['search', 'חיפוש'], ['new', 'עסקה חדשה'], ['ai', 'עוזר']] as const).map(([id, n]) => <button key={id} type="button" aria-pressed={win === id} onClick={() => setWin(id)}>{n}</button>)}
          <button type="button" aria-pressed={blur} onClick={() => setBlur(!blur)}><EyeOff size={16} strokeWidth={1.5} />טשטוש</button><button type="button" onClick={() => setTools(false)}>הסתרה</button>
        </div>}
      </div>
    </div>
  )
}
