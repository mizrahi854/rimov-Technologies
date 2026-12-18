import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { RMark } from '../../components/RMark'
import { Lockup } from '../../components/Wordmark'
import { TLink, scrollToHash } from '../../components/Transition'
import { ArrowLeft, Globe, Phone } from '../../components/Icons'
import { LOGOS, type LogoKey } from '../../data/logos'
import { site } from '../../config/site'
import { driveLine, spline, type Pt } from '../../lib/windPath'
import { prefersReducedMotion } from '../../lib/gsap'

/*
  About, after the reference: the orange line comes in from the process section, loops once and runs across the top;
  a RIMOV business card hangs from it on a strap and a stretchy cord. It drops in when the section arrives and settles;
  it
  can be picked up and carried anywhere on the page, thrown, and flipped with a tap. Copy on the other side with a
  typed name line, one CTA, a row of contact icons, and a strip of the tools we really build with.
*/

const TOOLS: LogoKey[] = ['nextdotjs', 'react', 'typescript', 'javascript', 'tailwindcss', 'nodedotjs', 'vite', 'supabase', 'postgresql', 'vercel', 'gsap', 'threedotjs', 'figma', 'framer', 'swift', 'github', 'html5', 'css']

function Logo({ k }: { k: LogoKey }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d={LOGOS[k].d} /></svg>
}

/* ── the name, typed once when the section arrives; the caret keeps blinking ── */
const NAME = 'RIMOV Technologies'
function Typed({ go }: { go: boolean }) {
  const reduced = prefersReducedMotion()
  const [n, setN] = useState(reduced ? NAME.length : 0)
  useEffect(() => {
    if (reduced || !go) return
    let i = 0, timer = 0
    const tick = () => { i += 1; setN(i); if (i < NAME.length) timer = window.setTimeout(tick, 70 + Math.random() * 60) }
    timer = window.setTimeout(tick, 450)
    return () => clearTimeout(timer)
  }, [go, reduced])
  return <span className="ab3-typed en"><span>{NAME.slice(0, n)}</span><i /></span>
}

/* ── the hanging card ── */
type Q = [number, number, number, number] // w x y z
const mul = (a: Q, b: Q): Q => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
]
const unit = (q: Q): Q => { const l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l] }
/** rotation by the vector (x, y, z): its direction is the axis, its length the angle in radians */
const turn = (x: number, y: number, z: number): Q => {
  const a = Math.hypot(x, y, z)
  if (a < 1e-7) return [1, 0, 0, 0]
  const k = Math.sin(a / 2) / a
  return [Math.cos(a / 2), x * k, y * k, z * k]
}
const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v))

/*
  A business card on a stretchy cord. In the hand it goes wherever the pointer goes, with the cord stretching after it;
  let go, and it flies back and swings until it rests. Moving it also turns it: every push adds to the card's spin, and
  a soft spring always brings it back to rest on whichever face is nearer. Hover tilt and flip only move the resting
  pose that spring aims for, so drag, hover and flip can never fight, jump or wrap around.
*/
function Badge({ start }: { start: boolean }) {
  const arm = useRef<HTMLDivElement>(null)
  const cord = useRef<HTMLSpanElement>(null)
  const hit = useRef<HTMLButtonElement>(null)
  const card = useRef<HTMLSpanElement>(null)
  const kick = useRef<() => void>(() => {})

  useEffect(() => {
    const reduced = prefersReducedMotion()
    const el = hit.current!, body = card.current!, rig = arm.current!.parentElement!
    const sheens = [...body.querySelectorAll<HTMLElement>('.bd-sheen')]
    const shade = body.querySelector<HTMLElement>('.bd-shade')!
    let q: Q = [1, 0, 0, 0]
    const w = { x: 0, y: 0, z: 0 } // spin, rad/s
    const at = { x: 0, y: 0, vx: 0, vy: 0 } // where the card hangs, from its resting place (px, px/s)
    const L0 = el.offsetTop, CORD = cord.current!.offsetHeight // cord + strap, and the part that stretches
    const tiltTo = { x: 0, y: 0 }
    let back = false, free = 1, forced = false, raf = 0, last = 0, dropped = false, visible = true
    let drag: null | { id: number; x: number; y: number; x0: number; y0: number; ax: number; ay: number; t: number; moved: boolean } = null

    const paint = () => {
      const [a, x, y, z] = q
      // CSS y runs down, so this is the plain quaternion → matrix3d, column by column
      body.style.transform = `matrix3d(${1 - 2 * (y * y + z * z)},${2 * (x * y + a * z)},${2 * (x * z - a * y)},0,${2 * (x * y - a * z)},${1 - 2 * (x * x + z * z)},${2 * (y * z + a * x)},0,${2 * (x * z + a * y)},${2 * (y * z - a * x)},${1 - 2 * (x * x + y * y)},0,0,0,0,1)`
      const nx = 2 * (x * z + a * y), ny = 2 * (y * z - a * x), nz = 1 - 2 * (x * x + y * y)
      const side = nz < 0 ? -1 : 1
      sheens.forEach((s, i) => { s.style.transform = `translate3d(${((i ? -1 : 1) * nx * side * 95 + ny * 30).toFixed(1)}%, 0, 0)` })
      shade.style.opacity = (0.5 - 0.35 * (1 - Math.abs(nz))).toFixed(3)
      // the strap and cord point from the ring to the card, wherever it is; the card itself stays upright
      const len = Math.hypot(at.x, L0 + at.y), th = Math.atan2(-at.x, L0 + at.y)
      arm.current!.style.transform = `rotate(${th.toFixed(4)}rad)`
      cord.current!.style.transform = `scaleY(${Math.max(0.02, (CORD + len - L0) / CORD).toFixed(4)})`
      el.style.transform = `translate3d(0, ${(len - L0).toFixed(2)}px, 0) rotate(${(-th).toFixed(4)}rad)`
    }
    const step = (dt: number) => {
      if (!drag) {
        at.vx += (-62 * at.x - 4.6 * at.vx) * dt; at.x += at.vx * dt
        at.vy += (-120 * at.y - 8 * at.vy) * dt; at.y += at.vy * dt
      }
      free += dt
      // rest pose: the nearer face (or the one asked for by a flip), leaning toward the cursor
      const spin = Math.hypot(w.x, w.y, w.z)
      if (!forced) back = Math.abs(q[2]) > Math.abs(q[0]) // |dot| with the back face vs. with the front face
      const lean = drag ? 0 : clamp(at.vx / 2600, 0.28) // swinging, it leans into the movement
      let goal: Q = mul(turn(tiltTo.x, tiltTo.y, lean), back ? [0, 0, 1, 0] : [1, 0, 0, 0])
      if (goal[0] * q[0] + goal[1] * q[1] + goal[2] * q[2] + goal[3] * q[3] < 0) goal = [-goal[0], -goal[1], -goal[2], -goal[3]]
      const d = mul(goal, [q[0], -q[1], -q[2], -q[3]])
      const s = Math.hypot(d[1], d[2], d[3]), ang = 2 * Math.atan2(s, d[0]), f = s > 1e-6 ? ang / s : 2
      // the pull comes in gradually after a throw, and only once the spin has mostly spent itself
      const pull = forced ? 1 : Math.min(1, free / 0.7) * Math.min(1, 4 / (spin + 0.001))
      const k = 26 * pull, c = 1.5 + 6.2 * pull
      w.x += (d[1] * f * k - c * w.x) * dt; w.y += (d[2] * f * k - c * w.y) * dt; w.z += (d[3] * f * k - c * w.z) * dt
      q = unit(mul(turn(w.x * dt, w.y * dt, w.z * dt), q))
      if (forced && ang < 0.25) forced = false
      return ang + spin
    }
    const loop = (now: number) => {
      raf = 0
      const dt = Math.min(0.033, (now - (last || now - 16)) / 1000)
      last = now
      let rest = 0
      for (let i = 0; i < 4; i++) rest = step(dt / 4)
      paint()
      const calm = rest + (Math.abs(at.x) + Math.abs(at.y)) / 60 + (Math.abs(at.vx) + Math.abs(at.vy)) / 400
      if (visible && (drag || calm > 0.003)) raf = requestAnimationFrame(loop)
      else last = 0
    }
    const run = () => { if (!raf) raf = requestAnimationFrame(loop) }
    const flip = () => {
      back = !(Math.abs(q[2]) > Math.abs(q[0]))
      if (reduced) { q = back ? [0, 0, 1, 0] : [1, 0, 0, 0]; paint(); return }
      forced = true; free = 1
      w.y += back ? 7 : -7 // a push around the upright axis, so it always turns like a page
      run()
    }
    kick.current = () => {
      if (dropped || reduced) return
      dropped = true
      // arrive: a short drop on the cord and a half-turned card that comes round to its face
      at.y = -60; at.x = 26; q = turn(0.12, -0.85, 0)
      run()
    }

    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
      drag = { id: e.pointerId, x: e.pageX, y: e.pageY, x0: e.pageX, y0: e.pageY, ax: at.x, ay: at.y, t: performance.now(), moved: false }
      at.vx = at.vy = 0
      el.setPointerCapture(e.pointerId)
      if (!reduced) run()
    }
    const onMove = (e: PointerEvent) => {
      if (!drag) {
        if (e.pointerType !== 'mouse' || reduced) return
        const r = el.getBoundingClientRect()
        tiltTo.y = clamp(((e.clientX - r.left) / r.width) * 2 - 1, 1) * 0.26
        tiltTo.x = -clamp(((e.clientY - r.top) / r.height) * 2 - 1, 1) * 0.2
        run()
        return
      }
      if (e.pointerId !== drag.id) return
      if (!drag.moved) {
        if (Math.hypot(e.pageX - drag.x0, e.pageY - drag.y0) < 5) return
        // carry on from here, not from the press: the slack is never spent as a jump
        drag.moved = true; drag.x = drag.x0 = e.pageX; drag.y = drag.y0 = e.pageY; drag.t = performance.now()
        forced = false; tiltTo.x = tiltTo.y = 0; free = 1
        rig.classList.add('is-held')
        return
      }
      const dx = e.pageX - drag.x, dy = e.pageY - drag.y, now = performance.now(), dt = Math.max(0.004, (now - drag.t) / 1000)
      drag.x = e.pageX; drag.y = e.pageY; drag.t = now
      at.x = drag.ax + drag.x - drag.x0; at.y = drag.ay + drag.y - drag.y0
      if (reduced) { paint(); return }
      const m = 1 - Math.exp(-dt * 24)
      at.vx += (clamp(dx / dt, 2600) - at.vx) * m; at.vy += (clamp(dy / dt, 2600) - at.vy) * m
      // the push also turns it: a slow carry leans the card, a quick sweep turns it right over
      w.y = clamp(w.y + dx * 0.04, 14); w.x = clamp(w.x - dy * 0.04, 14)
      run()
    }
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const { moved, t } = drag
      drag = null
      if (!moved) { if (e.type === 'pointerup') flip(); return }
      // held still before letting go: no throw
      if (performance.now() - t > 90) at.vx = at.vy = 0
      rig.classList.remove('is-held')
      if (reduced) { at.x = at.y = 0; paint(); return }
      free = 0
      if (e.pointerType !== 'mouse') tiltTo.x = tiltTo.y = 0
      run()
    }
    const onLeave = () => { tiltTo.x = tiltTo.y = 0; if (!reduced) run() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip() } }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !reduced) run() })
    io.observe(rig)
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    el.addEventListener('pointerleave', onLeave)
    el.addEventListener('keydown', onKey)
    paint()
    return () => {
      cancelAnimationFrame(raf); io.disconnect()
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('pointerleave', onLeave)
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
        <button type="button" className="bd-hit" ref={hit} aria-label="כרטיס הביקור של RIMOV Technologies. אפשר לגרור אותו לכל מקום, ולחיצה הופכת אותו">
          <span className="bd-card" ref={card} aria-hidden="true">
            {/* the card's thickness: a few slices between the two faces, so it has a real edge when it turns */}
            {[-2, -1, 0, 1, 2].map((k) => <span key={k} className="bd-slice" style={{ transform: `translateZ(${k}px)` }} />)}
            <span className="bd-face bd-face--front">
              <Lockup className="bd-lockup" />
              <span className="bd-sheen" />
              <span className="bd-shade" />
            </span>
            <span className="bd-face bd-face--back">
              <RMark className="bd-mark" />
              <span className="bd-sheen" />
            </span>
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
        <defs><filter id="ab3-goo" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b" /><feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" /></filter></defs>
        <path className="ab3-line" d={d} />
        <path className="ab3-stroke ab3-stroke--glow" d={d} />
        <path className="ab3-stroke ab3-stroke--core" d={d} />
        <g className="ab3-head"><circle r="15.4" className="ab3-head__halo" /><circle r="7" /></g>
      </svg>

      <div className="ab3-screen">
      <div className="wrap ab3-grid">
        <div className="ab3-copy">
          <p className="ab3-pill en" data-rv="text"><i aria-hidden="true" />Wisdom · Intelligence · Knowledge</p>
          <h2 className="ab3-title" id="ab3-title" aria-label="שלום, אנחנו RIMOV Technologies" data-rv="title">
            <span aria-hidden="true">שלום,</span>
            <span aria-hidden="true">אנחנו <Typed go={seen} /></span>
          </h2>
          <p className="ab3-role" data-rv="text">בניית אתרים ומערכות מותאמת אישית</p>
          <p className="ab3-text" data-rv="text">
            אנחנו מפתחים פתרונות דיגיטליים מתקדמים: אתרים, מערכות ושירותי אוטומציה. לא כדי להרשים, אלא כדי שהעסק יעבוד חכם יותר. כל פרויקט נבנה מתוך הבנה של התהליך, של האנשים שמאחוריו ושל הטכנולוגיה שיכולה לחבר ביניהם, וכך נולדת תוצאה אמיתית לעסק שלכם.
          </p>
          <div className="ab3-actions" data-rv="text">
            <div className="ab3-cta">
              <span className="ab3-cta__bg" aria-hidden="true"><i /><i /><i /></span>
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
                  : <span role="img" aria-label={`${s.label} (בקרוב)`} title={`${s.label} · בקרוב`} className="is-soon">{s.icon}</span>}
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
