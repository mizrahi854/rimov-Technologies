import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { TLink } from './Transition'
import { Wordmark } from './Wordmark'
import { Close, Menu } from './Icons'

export const NAV = [
  { label: 'עבודות', to: '/#work', key: 'work' },
  { label: 'שירותים', to: '/#services', key: 'services' },
  { label: 'מערכות', to: '/systems', key: 'systems' },
  { label: 'אודות', to: '/#about', key: 'about' },
]

function useActiveKey() {
  const { pathname } = useLocation()
  const [section, setSection] = useState<string | null>(null)
  useEffect(() => {
    if (pathname !== '/') return setSection(null)
    const ids = ['work', 'services', 'about']
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setSection(e.target.id)
        })
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )
    const t = window.setTimeout(() => ids.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el) }), 400)
    return () => { window.clearTimeout(t); io.disconnect() }
  }, [pathname])
  if (pathname.startsWith('/systems')) return 'systems'
  if (pathname.startsWith('/work')) return 'work'
  if (pathname.startsWith('/websites') || pathname.startsWith('/ecommerce')) return 'services'
  return section
}

export function Header() {
  const active = useActiveKey()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const panel = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    document.body.classList.toggle('menu-open', open)
    if (!open) return
    const first = panel.current?.querySelector<HTMLElement>('a, button')
    first?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); toggle.current?.focus() }
      if (e.key === 'Tab' && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>('a, button')
        const a = f[0], z = f[f.length - 1]
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.classList.remove('menu-open') }
  }, [open])

  const contactHref = `${pathname}#contact`

  return (
    <>
      <header className={`hdr${scrolled ? ' is-scrolled' : ''}`}>
        <div className="hdr__bar">
          <TLink to={contactHref} className="hdr__cta">מתחילים פרויקט</TLink>
          <nav className="hdr__nav" aria-label="ניווט ראשי">
            <ul>
              {NAV.map((n) => (
                <li key={n.key}>
                  <TLink to={n.to} className={`hdr__link${active === n.key ? ' is-active' : ''}`} aria-current={active === n.key ? 'page' : undefined}>
                    {n.label}
                  </TLink>
                </li>
              ))}
            </ul>
          </nav>
          <TLink to="/" className="hdr__logo" aria-label="RIMOV Technologies – לעמוד הבית">
            <Wordmark title={null} />
          </TLink>
          <button
            ref={toggle}
            type="button"
            className="hdr__menu"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="sr-only">{open ? 'סגירת תפריט' : 'פתיחת תפריט'}</span>
            {open ? <Close /> : <Menu />}
          </button>
        </div>
      </header>

      <div className={`mnav${open ? ' is-open' : ''}`} id="mobile-menu" aria-hidden={!open} inert={!open}>
        <button className="mnav__scrim" tabIndex={-1} aria-hidden="true" onClick={() => setOpen(false)} />
        <div className="mnav__panel" ref={panel} role="dialog" aria-modal="true" aria-label="תפריט">
          <div className="mnav__top">
            <Wordmark className="mnav__logo" title="RIMOV" />
            <button type="button" className="icon-btn" onClick={() => { setOpen(false); toggle.current?.focus() }}>
              <span className="sr-only">סגירת תפריט</span>
              <Close />
            </button>
          </div>
          <ul className="mnav__list">
            {[{ label: 'בית', to: '/', key: 'home' }, ...NAV, { label: 'אתרים ודפי נחיתה', to: '/websites', key: 'w' }, { label: 'חנויות אונליין', to: '/ecommerce', key: 'e' }].map((n, i) => (
              <li key={n.key} style={{ ['--i' as string]: i }}>
                <TLink to={n.to} onClick={() => setOpen(false)}>
                  <span className="mnav__idx en">0{i + 1}</span>
                  {n.label}
                </TLink>
              </li>
            ))}
          </ul>
          <TLink to={contactHref} className="btn" onClick={() => setOpen(false)}>
            <span className="btn__label">מתחילים פרויקט</span>
          </TLink>
        </div>
      </div>
    </>
  )
}
