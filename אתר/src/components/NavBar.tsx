import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { TLink } from './Transition'
import { Wordmark } from './Wordmark'
import { RMark } from './RMark'
import { ArrowLeft, Check, Close, Globe, Menu } from './Icons'
import '../styles/navbar.css'

/*
  Floating navbar from the brand board (item 01): one continuous body of smoked black glass in four zones —
  brand · links · language · call to action — joined by concave "necks" instead of gaps.
  The active link sits in a white capsule that slides between items. On phones the same black body
  grows downward into the menu.
*/

export const NAV = [
  { label: 'בית', to: '/', key: 'home' },
  { label: 'עבודות', to: '/work', key: 'work' },
  { label: 'שירותים', to: '/#services', key: 'services' },
  { label: 'מערכות', to: '/systems', key: 'systems' },
  { label: 'אודות', to: '/#about', key: 'about' },
  { label: 'צור קשר', to: '#contact', key: 'contact' },
] as const

type Key = (typeof NAV)[number]['key']

/** Which nav item the visitor is "in": the route, or on the home page the section crossing the middle of the screen. */
function useActiveKey(): Key {
  const { pathname } = useLocation()
  const [section, setSection] = useState<Key>('home')
  useEffect(() => {
    const map: [string, Key][] = [['top', 'home'], ['work', 'work'], ['services', 'services'], ['connected', 'systems'], ['systems-home', 'systems'], ['process', 'about'], ['about', 'about'], ['contact', 'contact']]
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return
        const hit = map.find(([id]) => id === e.target.id)
        if (hit) setSection(hit[1])
      }),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    const watch = () => map.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el) })
    const t = window.setTimeout(watch, 500)
    addEventListener('rimov:home-ready', watch) // the home sections arrive in their own chunk
    return () => { window.clearTimeout(t); removeEventListener('rimov:home-ready', watch); io.disconnect() }
  }, [pathname])
  if (pathname.startsWith('/systems')) return 'systems'
  if (pathname.startsWith('/work')) return 'work'
  if (pathname.startsWith('/websites') || pathname.startsWith('/ecommerce')) return 'services'
  if (pathname !== '/' && section !== 'contact') return 'home'
  return section
}

export function NavBar() {
  const active = useActiveKey()
  const { pathname } = useLocation()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [lang, setLang] = useState(false)
  const pad = useRef<HTMLElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const langBox = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => { setOpen(false); setLang(false) }, [pathname])

  // the white capsule slides to the active link (measured, so it fits any label length)
  const place = useCallback(() => {
    const ul = pad.current, p = pill.current
    if (!ul || !p) return
    const a = ul.querySelector<HTMLElement>(`[data-key="${active}"]`)
    if (!a) { p.style.opacity = '0'; return }
    p.style.opacity = '1'
    // layout boxes (not getBoundingClientRect) so the navbar's own scroll scaling doesn't skew the numbers
    let x = 0
    for (let n: HTMLElement | null = a; n && n !== ul; n = n.offsetParent as HTMLElement | null) x += n.offsetLeft
    p.style.width = `${a.offsetWidth}px`
    p.style.transform = `translateX(${x - ul.clientLeft}px)`
  }, [active])
  useLayoutEffect(() => {
    place()
    const ro = new ResizeObserver(place)
    if (pad.current) ro.observe(pad.current)
    document.fonts?.ready.then(place)
    return () => ro.disconnect()
  }, [place])

  // mobile menu: focus trap + Escape
  useEffect(() => {
    document.body.classList.toggle('menu-open', open)
    if (!open) return
    sheet.current?.querySelector<HTMLElement>('a, button')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); toggle.current?.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.classList.remove('menu-open') }
  }, [open])

  // language popover closes on outside click / Escape
  useEffect(() => {
    if (!lang) return
    const off = (e: Event) => { if (!langBox.current?.contains(e.target as Node)) setLang(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setLang(false) }
    document.addEventListener('pointerdown', off)
    window.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', off); window.removeEventListener('keydown', key) }
  }, [lang])

  const contactHref = `${pathname}#contact`
  const hrefOf = (to: string) => (to === '#contact' ? contactHref : to)

  return (
    <header className={`nbw${scrolled ? ' is-scrolled' : ''}${open ? ' is-open' : ''}${pathname === '/systems' && !scrolled && !open ? ' nbw--light' : ''}`}>
      <div className="nb on-dark">
        <div className="nb__row">
          {/* zone 1 · brand */}
          <TLink to="/" className="nb-shape nb-mark" aria-label="RIMOV Technologies – לעמוד הבית">
            <RMark />
          </TLink>
          <span className="nb-neck" aria-hidden="true" />
          <TLink to="/" className="nb-shape nb-brand" tabIndex={-1} aria-hidden="true">
            <span className="nb-brand__rule" />
            <span className="nb-brand__lock">
              <Wordmark title={null} />
              <span className="nb-brand__tech">TECHNOLOGIES</span>
            </span>
          </TLink>

          {/* zone 2 · links */}
          <span className="nb-neck nb-desk" aria-hidden="true" />
          <nav className="nb-shape nb-pad nb-desk" aria-label="ניווט ראשי" ref={pad}>
            <span className="nb-pill" ref={pill} aria-hidden="true" />
            <ul>
              {NAV.map((n) => (
                <li key={n.key}>
                  <TLink to={hrefOf(n.to)} data-key={n.key} className={`nb-link${active === n.key ? ' is-active' : ''}`} aria-current={active === n.key ? 'page' : undefined}>
                    {n.key === 'home' && <svg className="nb-home" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>}
                    {n.label}
                  </TLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* zone 3 · language */}
          <span className="nb-neck nb-desk" aria-hidden="true" />
          <div className="nb-shape nb-lang nb-desk" ref={langBox}>
            <button type="button" className="nb-lang__btn" aria-expanded={lang} aria-haspopup="true" aria-controls="nb-lang-list" onClick={() => setLang((v) => !v)}>
              <Globe />
              <span className="en">HE</span>
              <svg className="nb-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <span className="sr-only">בחירת שפה</span>
            </button>
            <div className={`nb-lang__pop${lang ? ' is-open' : ''}`} id="nb-lang-list" inert={!lang}>
              <p className="nb-lang__item is-on"><Check />עברית</p>
              <p className="nb-lang__item is-off" aria-disabled="true"><span className="en">English</span><small>אין עדיין גרסה באנגלית</small></p>
            </div>
          </div>

          {/* zone 4 · call to action */}
          <span className="nb-neck" aria-hidden="true" />
          <div className="nb-shape nb-cta">
            <TLink to={contactHref} className="nb-cta__label">בואו נדבר</TLink>
            <TLink to={contactHref} className="nb-cta__go" tabIndex={-1} aria-hidden="true"><ArrowLeft /></TLink>
            <button ref={toggle} type="button" className="nb-burger" aria-expanded={open} aria-controls="nb-sheet" onClick={() => setOpen((v) => !v)}>
              <span className="sr-only">{open ? 'סגירת תפריט' : 'פתיחת תפריט'}</span>
              {open ? <Close /> : <Menu />}
            </button>
          </div>
        </div>

        {/* phones: the same black body grows into the menu */}
        <div className="nb__sheet" id="nb-sheet" ref={sheet} inert={!open} aria-hidden={!open}>
          <div className="nb__sheet-in">
            <nav aria-label="תפריט">
              <ul className="nb-mlist">
                {NAV.map((n, i) => (
                  <li key={n.key} style={{ ['--i' as string]: i }}>
                    <TLink to={hrefOf(n.to)} onClick={() => setOpen(false)} className={active === n.key ? 'is-active' : ''}>
                      <span className="en nb-mlist__n">0{i + 1}</span>{n.label}
                    </TLink>
                  </li>
                ))}
              </ul>
            </nav>
            <p className="nb-mlang"><Globe />האתר זמין כרגע בעברית</p>
          </div>
        </div>
      </div>
      <button type="button" className="nbw__scrim" tabIndex={-1} aria-hidden="true" onClick={() => setOpen(false)} />
    </header>
  )
}
