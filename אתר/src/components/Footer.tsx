import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { gsap, prefersReducedMotion } from '../lib/gsap'
import { site } from '../config/site'
import { TLink } from './Transition'
import { Wordmark } from './Wordmark'
import { ArrowUpLeft } from './Icons'

// pill copy and order as in the Sara Weizman footer recording
const PILLS: { t: string; tone?: 'grad' }[] = [
  { t: 'עיצוב' }, { t: 'אתר שגדל איתכם' }, { t: 'סדר', tone: 'grad' }, { t: 'הירכיה' },
  { t: 'קוד נקי' }, { t: 'פיתוח' }, { t: 'ניהול עצמאי' },
]

/**
 * Optional playful layer: tags fall onto the wordmark once the footer is in view.
 * They can be dragged and drop back to the floor. Purely decorative (aria-hidden) and
 * skipped entirely for reduced motion, where they are laid out statically.
 */
function useFallingPills(stage: React.RefObject<HTMLDivElement | null>) {
  const { pathname } = useLocation()
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const pills = Array.from(el.querySelectorAll<HTMLElement>('.foot__pill'))
    let rests: { x: number; y: number; r: number }[] = []

    const layout = () => {
      const W = el.clientWidth
      // pills rest on the top edge of the wordmark
      const mark = el.querySelector('.foot__mark')
      const floor = mark ? mark.getBoundingClientRect().top - el.getBoundingClientRect().top + 8 : el.clientHeight * 0.55
      let x = W * 0.04, row = 0
      rests = pills.map((p, i) => {
        const w = p.offsetWidth, h = p.offsetHeight
        if (x + w > W * 0.96) { row++; x = W * 0.08 + row * 30 }
        const r = ((i * 37) % 23) - 11
        const pos = { x, y: floor - h - row * (h - 4) - ((i * 13) % 3) * 3, r }
        x += w + 8 + ((i * 17) % 28)
        return pos
      })
    }
    layout()

    if (prefersReducedMotion()) {
      pills.forEach((p, i) => gsap.set(p, { x: rests[i].x, y: rests[i].y, rotate: rests[i].r }))
      return
    }
    pills.forEach((p, i) => gsap.set(p, { x: rests[i].x, y: -200 - i * 40, rotate: rests[i].r * 3, opacity: 0 }))

    let dropped = false
    const drop = () => {
      dropped = true
      pills.forEach((p, i) => {
        gsap.to(p, { opacity: 1, duration: 0.2, delay: i * 0.09 })
        gsap.to(p, { y: rests[i].y, rotate: rests[i].r, duration: 0.9, delay: i * 0.09, ease: 'bounce.out' })
      })
    }
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting && !dropped) { drop(); io.disconnect() } }, { threshold: 0.35 })
    io.observe(el)

    // drag & release
    const cleanups = pills.map((p, i) => {
      let sx = 0, sy = 0, ox = 0, oy = 0, dragging = false
      const down = (e: PointerEvent) => {
        if (!dropped) return
        dragging = true; p.setPointerCapture(e.pointerId)
        sx = e.clientX; sy = e.clientY
        ox = Number(gsap.getProperty(p, 'x')); oy = Number(gsap.getProperty(p, 'y'))
        gsap.killTweensOf(p)
        gsap.to(p, { scale: 1.06, duration: 0.2 })
      }
      const move = (e: PointerEvent) => {
        if (!dragging) return
        gsap.set(p, { x: ox + e.clientX - sx, y: oy + e.clientY - sy, rotate: (e.clientX - sx) * 0.08 })
      }
      const up = () => {
        if (!dragging) return
        dragging = false
        const x = Math.min(Math.max(0, Number(gsap.getProperty(p, 'x'))), el.clientWidth - p.offsetWidth)
        rests[i] = { ...rests[i], x }
        gsap.to(p, { scale: 1, x, y: rests[i].y, rotate: rests[i].r, duration: 0.8, ease: 'bounce.out' })
      }
      p.addEventListener('pointerdown', down)
      p.addEventListener('pointermove', move)
      p.addEventListener('pointerup', up)
      p.addEventListener('pointercancel', up)
      return () => { p.removeEventListener('pointerdown', down); p.removeEventListener('pointermove', move); p.removeEventListener('pointerup', up); p.removeEventListener('pointercancel', up) }
    })

    const onResize = () => { layout(); if (dropped) pills.forEach((p, i) => gsap.set(p, { x: rests[i].x, y: rests[i].y, rotate: rests[i].r })) }
    window.addEventListener('resize', onResize)
    return () => { io.disconnect(); cleanups.forEach((c) => c()); window.removeEventListener('resize', onResize); gsap.killTweensOf(pills) }
  }, [stage, pathname])
}

export function Footer() {
  const stage = useRef<HTMLDivElement>(null)
  useFallingPills(stage)
  const socials = Object.entries(site.social).filter(([, url]) => url)
  const direct = [
    site.email && { k: 'email', href: `mailto:${site.email}`, t: site.email },
    site.whatsapp && { k: 'wa', href: site.whatsapp, t: 'וואטסאפ' },
    site.phone && { k: 'tel', href: `tel:${site.phone.replace(/[^+\d]/g, '')}`, t: site.phone },
  ].filter(Boolean) as { k: string; href: string; t: string }[]
  const year = new Date().getFullYear()

  return (
    <footer className="foot">
      <div className="foot__card">
        <div className="foot__grid">
          <p className="foot__claim"><span>אתרים שחושבים קדימה,</span> <b>מערכות שעובדות בשבילכם.</b></p>
          <nav className="foot__col" aria-label="ניווט בתחתית העמוד">
            <h3>ניווט</h3>
            <ul>
              <li><TLink to="/">בית</TLink></li>
              <li><TLink to="/work">פרויקטים</TLink></li>
              <li><TLink to="/websites">אתרים</TLink></li>
              <li><TLink to="/ecommerce">חנויות</TLink></li>
              <li><TLink to="/systems">מערכות</TLink></li>
              <li><TLink to="/#about">אודות</TLink></li>
              <li><TLink to="/#process">התהליך</TLink></li>
              <li><TLink to="/#faq">שאלות</TLink></li>
            </ul>
          </nav>
          <div className="foot__col">
            <h3>פרטי קשר</h3>
            <ul>
              {direct.map((d) => (<li key={d.k}><a href={d.href} dir={d.k === 'wa' ? undefined : 'ltr'}>{d.t}</a></li>))}
              {!direct.length && <li><TLink to="/#contact">טופס יצירת קשר</TLink></li>}
              {socials.map(([k, url]) => (<li key={k}><a href={url} target="_blank" rel="noopener noreferrer" className="en">{k}</a></li>))}
            </ul>
          </div>
          <div className="foot__ctas">
            <TLink to="/#contact" className="foot__cta"><span className="foot__cta-c foot__cta-c--grad"><ArrowUpLeft /></span><span><b>דברו איתנו</b><small>מתחילים משיחה קצרה</small></span></TLink>
            <TLink to="/work" className="foot__cta"><span className="foot__cta-c"><ArrowUpLeft /></span><span><b>לכל הפרויקטים</b><small>אתרי תדמית, חנויות ומערכות</small></span></TLink>
          </div>
        </div>
        <div className="foot__stage" ref={stage}>
          <Wordmark className="foot__mark" title="RIMOV" />
          <div className="foot__pills" aria-hidden="true">
            {PILLS.map((p) => (<span key={p.t} className="foot__pill" data-tone={p.tone}>{p.t}</span>))}
          </div>
          <TLink to="/#contact" className="foot__badge" aria-label="בואו נדבר">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <defs><path id="foot-ring" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1-86 0" /></defs>
              <text><textPath href="#foot-ring" startOffset="0" textLength="266" lengthAdjust="spacing">LET’S MAKE ORDER • LET’S MAKE ORDER •</textPath></text>
            </svg>
            <ArrowUpLeft />
          </TLink>
        </div>
      </div>
      <div className="foot__bar">
        <span>© {year} RIMOV Technologies</span>
        <span className="en">Software · Web · Systems</span>
      </div>
    </footer>
  )
}
