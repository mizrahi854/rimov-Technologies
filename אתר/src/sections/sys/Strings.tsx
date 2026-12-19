import { useEffect, useRef, useState, type ReactNode } from 'react'
import { prefersReducedMotion } from '../../lib/gsap'
import { Chip, StudioBtn } from '../../components/Studio'
import { Calendar, Chat, Check, Form, Layers, Mail, Phone, Users } from '../../components/Icons'
import { RMark } from '../../components/RMark'

/*
  Separate tools hang from the business by strings. Swipe across a string (or press the card's button) to cut it, and
  the tool drops into the system. Ropes are small verlet chains; everything is written straight to the DOM, React only
  knows which tools are already in the system. The loop runs while the section is on screen.
*/
type Tool = { id: string; name: string; note: string; icon: ReactNode }
const TOOLS: Tool[] = [
  { id: 'sheet', name: 'טבלת לידים', note: 'שלוש גרסאות שונות', icon: <Form /> },
  { id: 'chat', name: 'קבוצת וואטסאפ', note: 'הפרטים נקברים', icon: <Chat /> },
  { id: 'cal', name: 'יומן פגישות', note: 'רק אצל המנהלת', icon: <Calendar /> },
  { id: 'mail', name: 'הצעות במייל', note: 'אין מעקב אחרי תשובה', icon: <Mail /> },
  { id: 'call', name: 'שיחות שלא נענו', note: 'מי חזר ללקוח?', icon: <Phone /> },
  { id: 'list', name: 'רשימת לקוחות', note: 'בטלפון של מישהו', icon: <Users /> },
]
const N = 11
const DEPTH = [0.3, 0.52, 0.36, 0.56, 0.28, 0.48]
type Pt = { x: number; y: number; px: number; py: number }
type Rope = { pts: Pt[]; seg: number; cut: number; state: 'hang' | 'fall' | 'in'; a: number }

const crosses = (ax: number, ay: number, bx: number, by: number, c: Pt, d: Pt) => {
  const s = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px)
  return s(ax, ay, bx, by, c.x, c.y) * s(ax, ay, bx, by, d.x, d.y) < 0 && s(c.x, c.y, d.x, d.y, ax, ay) * s(c.x, c.y, d.x, d.y, bx, by) < 0
}
const line = (p: Pt[]) => {
  if (p.length < 2) return ''
  let d = `M${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)}`
  for (let i = 1; i < p.length - 1; i++) d += `Q${p[i].x.toFixed(1)} ${p[i].y.toFixed(1)} ${((p[i].x + p[i + 1].x) / 2).toFixed(1)} ${((p[i].y + p[i + 1].y) / 2).toFixed(1)}`
  const e = p[p.length - 1]
  return `${d}L${e.x.toFixed(1)} ${e.y.toFixed(1)}`
}

export function Strings() {
  const stage = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const api = useRef({ cut: (_i: number) => {}, reset: () => {} })
  const [inBox, setInBox] = useState<string[]>([])
  const left = TOOLS.length - inBox.length

  useEffect(() => {
    const el = stage.current!, still = prefersReducedMotion()
    const cards = [...el.querySelectorAll<HTMLElement>('.sg-card')]
    const basket = el.querySelector<HTMLElement>('.sg-box')!
    const up = [...svg.current!.querySelectorAll<SVGPathElement>('.sg-up')], down = [...svg.current!.querySelectorAll<SVGPathElement>('.sg-dn')]
    let W = 0, H = 0, top = 0, ropes: Rope[] = [], raf = 0, seen = false, touched = false, hint = 0
    let mouse: { x: number; y: number; vx: number; vy: number; t: number } | null = null

    const layout = () => {
      W = el.clientWidth; H = el.clientHeight
      top = el.querySelector<HTMLElement>('.sg-bar')!.offsetHeight - 2
      const old = ropes
      // first tool on the right, like the reading order
      ropes = cards.map((_, i) => {
        // phones: two rows of three, so every card stays inside the frame
        const x = W < 700 ? W / 2 + (1 - Math.floor(i / 2)) * W * 0.312 + (i % 2 ? -4 : 4) : W - ((i + 0.5) * W) / cards.length
        const len = (W < 700 ? (i % 2 ? 0.45 : 0.15) : DEPTH[i] - 0.06) * H
        const prev = old[i]
        return {
          seg: len / (N - 1), cut: prev?.cut ?? -1, state: prev?.state === 'fall' ? 'in' : prev?.state ?? 'hang', a: 0,
          pts: Array.from({ length: N }, (_, k) => { const px = x + (still ? 0 : (k / N) * (i % 2 ? 34 : -34)), py = top + (len * k) / (N - 1) * (still ? 1 : 0.72); return { x: px, y: py, px, py } }),
        }
      })
      draw()
    }
    const step = () => {
      ropes.forEach((r, i) => {
        if (r.state === 'in' && r.cut < 0) return
        r.pts.forEach((p, k) => {
          if (k === 0) return
          const drag = r.state === 'fall' && k >= r.cut ? 0.995 : 0.985
          const vx = (p.x - p.px) * drag, vy = (p.y - p.py) * drag
          p.px = p.x; p.py = p.y
          p.x += vx; p.y += vy + 0.42
          if (r.state === 'fall' && k === N - 1) p.x += (W / 2 - p.x) * 0.045
        })
        if (mouse && r.state === 'hang') {
          const e = r.pts[N - 1], dx = mouse.x - e.x, dy = mouse.y - (e.y + 50)
          if (Math.abs(dx) < 80 && Math.abs(dy) < 70) e.x += Math.max(-4, Math.min(4, mouse.vx * 0.12))
        }
        for (let it = 0; it < 14; it++) {
          for (let k = 1; k < N; k++) {
            if (r.cut === k) continue
            const a = r.pts[k - 1], b = r.pts[k], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001
            const f = (d - r.seg) / d
            // the anchor never moves, and the card end is much heavier than the string
            const wa = k === 1 ? 0 : 0.5, wb = k === 1 ? 1 : k === N - 1 ? 0.12 : 0.5
            const s = k === N - 1 ? 0.88 : wa
            a.x += dx * f * (k === 1 ? 0 : s); a.y += dy * f * (k === 1 ? 0 : s)
            b.x -= dx * f * wb; b.y -= dy * f * wb
          }
        }
        if (r.state === 'fall' && r.pts[N - 1].y > basket.offsetTop - 50) { r.state = 'in'; arrive(i) }
      })
      if (mouse) { mouse.vx *= 0.8; mouse.vy *= 0.8 }
    }
    const draw = () => ropes.forEach((r, i) => {
      const e = r.pts[N - 1], b = r.pts[N - 3]
      const want = r.state === 'fall' ? r.a * 0.97 : Math.max(-24, Math.min(24, (Math.atan2(b.x - e.x, e.y - b.y) * 180) / Math.PI))
      r.a += (want - r.a) * 0.22
      cards[i].style.transform = `translate3d(${e.x.toFixed(1)}px, ${e.y.toFixed(1)}px, 0) translateX(-50%) rotate(${r.a.toFixed(2)}deg)`
      up[i].setAttribute('d', r.cut < 0 ? (r.state === 'in' ? '' : line(r.pts)) : line(r.pts.slice(0, r.cut)))
      down[i].setAttribute('d', r.state === 'fall' ? line(r.pts.slice(r.cut)) : '')
    })
    const arrive = (i: number) => setInBox((l) => (l.includes(TOOLS[i].id) ? l : [...l, TOOLS[i].id]))
    const cut = (i: number, at = 6) => {
      const r = ropes[i]
      if (!r || r.state !== 'hang') return
      r.cut = Math.max(2, Math.min(N - 2, at)); r.state = still ? 'in' : 'fall'
      if (still) { arrive(i); draw() }
    }
    let last = 0, acc = 0
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      acc = Math.min(50, acc + (last ? t - last : 16)); last = t
      while (acc >= 16) { step(); acc -= 16 }
      draw()
    }
    api.current = {
      cut: (i) => { touched = true; cut(i) },
      reset: () => { ropes = []; layout(); setInBox([]) },
    }

    const pos = (e: PointerEvent) => { const b = el.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top } }
    const down2 = (e: PointerEvent) => { const p = pos(e); mouse = { ...p, vx: 0, vy: 0, t: 1 } }
    const move = (e: PointerEvent) => {
      const p = pos(e), was = mouse
      mouse = { ...p, vx: was ? p.x - was.x : 0, vy: was ? p.y - was.y : 0, t: was?.t ?? 0 }
      // a mouse cuts while it is pressed, or with a quick pass; a finger always cuts
      if (!was || !(e.pointerType !== 'mouse' || e.buttons || Math.hypot(mouse.vx, mouse.vy) > 34)) return
      ropes.forEach((r, i) => {
        if (r.state !== 'hang') return
        for (let k = 2; k < N; k++) if (crosses(was.x, was.y, p.x, p.y, r.pts[k - 1], r.pts[k])) { touched = true; return cut(i, k) }
      })
    }
    const out = () => { mouse = null }
    el.addEventListener('pointerdown', down2); el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', out); el.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') out() }); el.addEventListener('pointercancel', out)

    layout()
    const ro = new ResizeObserver(() => { if (el.clientWidth !== W) layout() })
    ro.observe(el)
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf); last = 0
      if (!e.isIntersecting || still) return
      if (!seen) {
        seen = true
        // nobody touched it yet: cut the first string to show what happens
        hint = window.setTimeout(() => { if (!touched) cut(0, 6) }, 2600)
      }
      raf = requestAnimationFrame(loop)
    }, { threshold: 0.35 })
    io.observe(el)
    return () => {
      cancelAnimationFrame(raf); clearTimeout(hint); ro.disconnect(); io.disconnect()
      el.removeEventListener('pointerdown', down2); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', out); el.removeEventListener('pointercancel', out)
    }
  }, [])

  return (
    <section className="sg" aria-labelledby="sg-title" data-noflow>
      <div className="wrap">
        <header className="sg-head">
          <div>
            <Chip>לפני המערכת</Chip>
            <h2 className="st-h" id="sg-title" data-rv="title">גזרו את החוטים. <strong>השאירו מערכת אחת.</strong></h2>
          </div>
          <p className="st-p" data-rv="text">המידע על אותו לקוח מפוזר בין טבלה, קבוצה ויומן. העבירו אצבע או עכבר על חוט כדי לחתוך אותו, והכלי ייכנס למערכת.</p>
        </header>
        <div className={`sg-stage${left ? '' : ' is-done'}`} ref={stage}>
          <div className="sg-bar"><span className="sg-bar__m"><RMark /></span><b>העסק שלכם</b><span className="sg-bar__n" aria-live="polite">{left === 0 ? 'אין כלים נפרדים' : left === 1 ? 'נשאר כלי נפרד אחד' : `${left} כלים נפרדים`}</span></div>
          <svg className="sg-svg" ref={svg} aria-hidden="true">{TOOLS.map((t) => <g key={t.id}><path className="sg-up" /><path className="sg-dn" /></g>)}</svg>
          {TOOLS.map((t, i) => {
            const gone = inBox.includes(t.id)
            return (
              <div key={t.id} className={`sg-card${gone ? ' is-in' : ''}`} inert={gone}>
                <i className="sg-ring" aria-hidden="true" />
                <span className="sg-ic" aria-hidden="true">{t.icon}</span>
                <button type="button" className="sg-cut" onClick={() => api.current.cut(i)} aria-label={`חיתוך החוט של ${t.name}`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6.5" r="2.6" /><circle cx="6" cy="17.5" r="2.6" /><path d="M8.200 8 20 17.500M8.200 16 20 6.500" /></svg>
                </button>
                <b>{t.name}</b><small>{t.note}</small>
              </div>
            )
          })}
          <div className="sg-box">
            <div className="sg-tiles" aria-hidden="true">{inBox.map((id, k) => <span key={id} className="sg-ic" style={{ ['--r' as string]: `${[-8, 6, -3, 9, -6, 4][k]}deg` }}>{TOOLS.find((t) => t.id === id)!.icon}</span>)}</div>
            <div className="sg-front">
              <span className="sg-front__i">{left ? <Layers /> : <Check />}</span>
              <p><b>{left ? 'המערכת שלכם' : 'הכול במערכת אחת'}</b><small>{inBox.length ? `${inBox.length} מתוך ${TOOLS.length} כבר בפנים` : 'חתכו חוט כדי להכניס כלי'}</small></p>
              {left === 0 && <span className="sg-front__a"><StudioBtn to="/systems#contact">בואו נבנה אותה</StudioBtn><button type="button" className="sg-again" onClick={() => api.current.reset()}>שוב</button></span>}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
