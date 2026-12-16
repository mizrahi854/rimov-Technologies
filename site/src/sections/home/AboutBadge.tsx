import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { RMark } from '../../components/RMark'
import { Wordmark } from '../../components/Wordmark'
import { TLink, scrollToHash } from '../../components/Transition'
import { ArrowLeft, Globe, Phone } from '../../components/Icons'
import { LOGOS, type LogoKey } from '../../data/logos'
import { site } from '../../config/site'
import { driveLine, loopPoints, spline, type Pt } from '../../lib/windPath'
import { prefersReducedMotion } from '../../lib/gsap'

/*
  About, after the reference: the orange line comes in from the process section, loops once and runs across the top;
  the RIMOV pass hangs from it on a strap and a stretchy cord. It drops in when the section arrives, swings, stretches
  and settles on springs; it can be grabbed and thrown, and a tap flips it to its back. Copy on the other side with a
  typed name line, one CTA, a row of contact icons, and a strip of the tools we really build with.
*/

const PHRASES = ['רימוב טכנולוגיות', 'RIMOV Technologies', 'סטודיו דיגיטלי', 'בית תוכנה']
const TOOLS: LogoKey[] = ['nextdotjs', 'react', 'typescript', 'javascript', 'tailwindcss', 'nodedotjs', 'vite', 'supabase', 'postgresql', 'vercel', 'gsap', 'threedotjs', 'figma', 'framer', 'swift', 'github', 'html5', 'css']

function Logo({ k }: { k: LogoKey }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d={LOGOS[k].d} /></svg>
}

/* ── the typed line ── */
function Typed({ go }: { go: boolean }) {
  const reduced = prefersReducedMotion()
  const [txt, setTxt] = useState(reduced ? PHRASES[0] : '')
  useEffect(() => {
    if (reduced || !go) return
    let i = 0, n = 0, del = false, alive = true
    let timer = 0
    const tick = () => {
      if (!alive) return
      const word = PHRASES[i]
      if (!del && n === word.length) { del = true; timer = window.setTimeout(tick, 2200); return }
      if (del && n === 0) { del = false; i = (i + 1) % PHRASES.length; timer = window.setTimeout(tick, 320); return }
      n += del ? -1 : 1
      setTxt(PHRASES[i].slice(0, n))
      timer = window.setTimeout(tick, del ? 34 : 72)
    }
    timer = window.setTimeout(tick, 500)
    return () => { alive = false; clearTimeout(timer) }
  }, [go, reduced])
  return <span className="ab3-typed" aria-hidden="true"><span>{txt}</span><i /></span>
}

/* ── the hanging pass: a pendulum on a spring, plus a spring for the flip ── */
function Badge({ start }: { start: boolean }) {
  const arm = useRef<HTMLDivElement>(null)
  const cord = useRef<HTMLSpanElement>(null)
  const card = useRef<HTMLButtonElement>(null)
  const kick = useRef<() => void>(() => {})
  const dropped = useRef(false)

  useEffect(() => {
    const reduced = prefersReducedMotion()
    const s = { th: 0, w: 0, e: 0, ve: 0, f: 0, vf: 0, flip: 0 }
    let raf = 0, last = 0, drag: null | { id: number; a0: number; d0: number; th0: number; e0: number; ax: number; ay: number; moved: boolean; px: number; py: number; t: number } = null

    const cordLen = () => (innerWidth < 760 ? 48 : 60)
    const paint = () => {
      const yaw = s.f + s.w * 9
      arm.current!.style.transform = `rotate(${s.th}rad)`
      cord.current!.style.height = `${Math.max(14, cordLen() + s.e)}px`
      card.current!.style.transform = `rotateY(${yaw}deg) rotateX(${Math.max(-12, Math.min(12, -s.ve * 0.02))}deg)`
    }
    const step = (dt: number) => {
      if (!drag) {
        const a = -26 * Math.sin(s.th) - 1.5 * s.w
        s.w += a * dt; s.th += s.w * dt
        const ae = -150 * s.e - 7.5 * s.ve + 60 * s.w * s.w
        s.ve += ae * dt; s.e += s.ve * dt
      }
      const af = -70 * (s.f - s.flip) - 10 * s.vf
      s.vf += af * dt; s.f += s.vf * dt
    }
    const loop = (now: number) => {
      raf = 0
      let dt = Math.min(0.033, (now - (last || now)) / 1000); last = now
      // a few small sub-steps keep the springs stable on slow frames
      for (let i = 0; i < 3; i++) step(dt / 3)
      paint()
      const calm = Math.abs(s.th) + Math.abs(s.w) + Math.abs(s.e) / 40 + Math.abs(s.ve) / 40 + Math.abs(s.f - s.flip) / 20 + Math.abs(s.vf) / 20
      if (drag || calm > 0.002) raf = requestAnimationFrame(loop)
      else { last = 0; s.th = s.w = s.e = s.ve = s.vf = 0; s.f = s.flip; paint() }
      dt = 0
    }
    const run = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop) } }
    kick.current = () => {
      if (dropped.current) return
      dropped.current = true
      if (reduced) return
      // drop in: the pass falls from the line and bounces on the cord
      s.e = -cordLen() - 140; s.ve = 0; s.th = 0.32; s.w = -0.4
      run()
    }
    if (reduced) { paint() }
    else { s.e = -cordLen() - 140; paint() }

    const el = card.current!
    const anchor = () => { const r = arm.current!.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top } }
    const onDown = (e: PointerEvent) => {
      if (reduced) return
      const a = anchor()
      const dx = e.clientX - a.x, dy = e.clientY - a.y
      drag = { id: e.pointerId, a0: Math.atan2(-dx, dy), d0: Math.hypot(dx, dy), th0: s.th, e0: s.e, ax: a.x, ay: a.y, moved: false, px: e.clientX, py: e.clientY, t: performance.now() }
      el.setPointerCapture(e.pointerId)
      run()
    }
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.ax, dy = e.clientY - drag.ay
      if (!drag.moved && Math.hypot(e.clientX - drag.px, e.clientY - drag.py) < 6) return
      drag.moved = true
      const now = performance.now(), dt = Math.max(0.008, (now - drag.t) / 1000)
      const th = Math.max(-1.3, Math.min(1.3, drag.th0 + Math.atan2(-dx, dy) - drag.a0))
      const ex = Math.max(-60, Math.min(240, drag.e0 + Math.hypot(dx, dy) - drag.d0))
      s.w = (th - s.th) / dt * 0.6; s.ve = (ex - s.e) / dt * 0.6
      s.th = th; s.e = ex; drag.t = now
    }
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const moved = drag.moved
      drag = null
      if (!moved) { s.flip = s.flip ? 0 : 180; s.w += 0.25 }
      run()
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); s.flip = s.flip ? 0 : 180; if (reduced) { s.f = s.flip; paint() } else run() } }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    el.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('keydown', onKey)
    }
  }, [])

  useEffect(() => { if (start) kick.current() }, [start])

  return (
    <div className="bd">
      <span className="bd-ring" aria-hidden="true" />
      <div className="bd-arm" ref={arm}>
        <span className="bd-strap" aria-hidden="true"><i /><RMark /><i /></span>
        <span className="bd-loop" aria-hidden="true" />
        <span className="bd-cord" ref={cord} aria-hidden="true" />
        <button type="button" className="bd-card" ref={card} aria-label="כרטיס RIMOV. גררו אותו, או לחצו כדי להפוך">
          <span className="bd-clip" aria-hidden="true" />
          <span className="bd-face bd-face--front" aria-hidden="true">
            <span className="bd-top"><span className="en">STUDIO PASS</span><span className="bd-dot" /></span>
            <span className="bd-logo">
              <Wordmark title={null} className="bd-word" />
              <span className="bd-role en">TECHNOLOGIES</span>
              <span className="bd-tags en">Software <i /> AI <i /> Computing</span>
            </span>
            <span className="bd-code" />
          </span>
          <span className="bd-face bd-face--back" aria-hidden="true">
            <RMark className="bd-mark" />
          </span>
        </button>
      </div>
    </div>
  )
}

export function AboutBadge() {
  const root = useRef<HTMLElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const [d, setD] = useState('')
  const [seen, setSeen] = useState(false)

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect() } }, { rootMargin: '0px 0px -30% 0px' })
    io.observe(root.current!.querySelector('.bd')!)
    return () => io.disconnect()
  }, [])

  // the line: in from the process section, one loop, then across the top and off the far edge through the badge's ring
  useLayoutEffect(() => {
    const sec = root.current, box = svg.current
    if (!sec || !box) return
    const build = () => {
      const r = sec.getBoundingClientRect()
      const ring = sec.querySelector<HTMLElement>('.bd-ring')!.getBoundingClientRect()
      const W = r.width
      const mobile = W < 760
      const ax = ring.left - r.left + ring.width / 2, ay = ring.top - r.top + ring.height / 2
      const s: Pt = { x: W * 0.5, y: -2 }
      const mid: Pt = { x: mobile ? W * 0.8 : W * 0.5 + (ax - W * 0.5) * 0.25, y: ay * (mobile ? 0.55 : 0.62) }
      const before: Pt = { x: ax + (mobile ? W * 0.22 : W * 0.12), y: ay + 4 }
      const pts: Pt[] = [
        s,
        { x: s.x, y: mobile ? 30 : 50 },
        ...loopPoints(s, mid, mobile ? 40 : 74, 0.62, true),
        mid,
        ...(mobile ? [] : [before]),
        { x: ax, y: ay },
        { x: -60, y: ay - 8 },
      ]
      box.setAttribute('viewBox', `0 0 ${W} ${sec.offsetHeight}`)
      setD(spline(pts).d)
    }
    build()
    const ro = new ResizeObserver(build)
    ro.observe(sec)
    document.fonts?.ready.then(build)
    return () => ro.disconnect()
  }, [])

  useLayoutEffect(() => {
    const box = svg.current
    if (!box || !d) return
    return driveLine({
      trigger: root.current!,
      path: box.querySelector<SVGPathElement>('.ab3-line')!,
      strokes: [...box.querySelectorAll<SVGPathElement>('.ab3-stroke')],
      head: box.querySelector<SVGElement>('.ab3-head'),
      reduced: prefersReducedMotion(),
      range: [0.98, 0.2],
    })
  }, [d])

  const wa = site.whatsapp || site.phone
  const waHref = wa ? `https://wa.me/972${wa.replace(/\D/g, '').replace(/^0/, '')}` : ''
  const socials = [
    { key: 'whatsapp', label: 'וואטסאפ', href: waHref, icon: <Logo k="whatsapp" /> },
    { key: 'instagram', label: 'אינסטגרם', href: site.social.instagram, icon: <Logo k="instagram" /> },
    { key: 'phone', label: `טלפון ${site.phone}`, href: site.phone ? `tel:${site.phone.replace(/\D/g, '')}` : '', icon: <Phone /> },
    { key: 'site', label: 'האתר', href: '/', icon: <Globe /> },
  ]

  return (
    <section className="ab3" id="about" ref={root} aria-labelledby="ab3-title" data-noflow>
      <svg ref={svg} className="ab3-svg" aria-hidden="true" focusable="false" preserveAspectRatio="none">
        <path className="ab3-line" d={d} />
        <path className="ab3-stroke ab3-stroke--glow" d={d} />
        <path className="ab3-stroke ab3-stroke--core" d={d} />
        <g className="ab3-head"><circle r="15.4" className="ab3-head__halo" /><circle r="7" /></g>
      </svg>

      <div className="ab3-screen">
      <div className="wrap ab3-grid">
        <div className="ab3-copy">
          <p className="ab3-pill" data-rv="text"><i aria-hidden="true" />פתוחים לפרויקטים חדשים</p>
          <h2 className="ab3-title" id="ab3-title" aria-label="שלום, אנחנו רימוב טכנולוגיות" data-rv="title">
            <span aria-hidden="true">שלום,</span>
            <span aria-hidden="true">אנחנו <Typed go={seen} /></span>
          </h2>
          <p className="ab3-role" data-rv="text">סטודיו דיגיטלי ובית תוכנה לאתרים, מערכות ואוטומציות</p>
          <div className="ab3-text" data-rv="text">
            <p>
              RIMOV נולד מתסכול שכל בעל עסק מכיר: עבודה טובה שמתנהלת בין גיליונות, הודעות וחמישה כלים שלא מדברים זה עם זה.
              התחלנו מאתרים, והבנו מהר שהאתר הוא רק החזית. מאחוריו צריכה לעבוד מערכת שמתנהגת כמו העסק עצמו.
            </p>
            <p>
              אז בנינו גם את זה: CRM, אוטומציות ומערכות פנימיות, כולל אלה שאנחנו עובדים איתן בעצמנו כל יום.
              אצלנו אתם מדברים ישירות עם מי שמעצב ומפתח, מהשיחה הראשונה ועד אחרי ההשקה.
            </p>
          </div>
          <div className="ab3-actions" data-rv="text">
            <div className="ab3-cta">
              <a className="ab3-cta__label" href="#contact" onClick={(e) => { e.preventDefault(); scrollToHash('#contact') }}>בואו נדבר</a>
              <a className="ab3-cta__go" href="#contact" tabIndex={-1} aria-hidden="true" onClick={(e) => { e.preventDefault(); scrollToHash('#contact') }}><ArrowLeft /></a>
            </div>
            <TLink to="/work" className="ab3-more">לעבודות שלנו<ArrowLeft /></TLink>
          </div>
          <ul className="ab3-social" aria-label="דרכים ליצור קשר" data-rv="text">
            {socials.map((s) => (
              <li key={s.key}>
                {s.href
                  ? <a href={s.href} aria-label={s.label} title={s.label} {...(s.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{s.icon}</a>
                  : <span aria-label={`${s.label} (בקרוב)`} title={`${s.label} · בקרוב`} className="is-soon">{s.icon}</span>}
              </li>
            ))}
          </ul>
        </div>

        <div className="ab3-rig"><Badge start={seen} /></div>
      </div>

      <div className="ab3-tools">
        <p className="ab3-tools__label en">Tools we use</p>
        <div className="ab3-marquee">
          {[0, 1].map((half) => (
            <ul key={half} aria-hidden={half === 1 || undefined}>
              {TOOLS.map((k) => (
                <li key={k} title={LOGOS[k].title}><Logo k={k} /><span className="sr-only">{LOGOS[k].title}</span></li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      </div>
    </section>
  )
}
