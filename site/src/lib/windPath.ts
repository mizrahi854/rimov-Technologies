import { gsap } from './gsap'

/*
  The winding orange line of the process and about sections.
  The path is not drawn by hand: it is a smooth curve through points measured from the page (the icons it visits),
  with loops inserted where the reference has them, so it fits every screen size and the motion is the same on a phone.
  Scrolling draws it so that its tip stays on one line of the screen (a share of the viewport height), which is
  what makes it feel like the line is being drawn by the scroll and not just revealed.
*/
export type Pt = { x: number; y: number }

/*
  The loop of the reference line (atlasuiuxdesign.com): not a regular curl but a lopsided one. The path comes in low,
  swings up and round to the right of the travel direction, crosses itself and leaves low again. Its four Bézier
  segments are copied from the reference and laid along the direction from a to b, so the shape matches it.
*/
const REF: [number, number][][] = [
  [[420, 610], [420, 720], [560, 770], [650, 742]],
  [[650, 742], [760, 708], [770, 600], [696, 596]],
  [[696, 596], [620, 592], [610, 700], [690, 760]],
  [[690, 760], [780, 828], [1040, 760], [1040, 880]],
]
const REF_RANGE = [0.55, 1, 1, 0.4]
const bez = (c: [number, number][], t: number) => {
  const m = 1 - t
  return [0, 1].map((k) => m * m * m * c[0][k] + 3 * m * m * t * c[1][k] + 3 * m * t * t * c[2][k] + t * t * t * c[3][k])
}

/** The reference loop, laid along the direction from a to b, centred at a share t of the way. r is half its height. */
export function loopPoints(a: Pt, b: Pt, r: number, t = 0.5, up = true): Pt[] {
  const dx = b.x - a.x, dy = b.y - a.y
  const d = Math.hypot(dx, dy) || 1
  const u = { x: dx / d, y: dy / d }
  let n = { x: u.y, y: -u.x }
  if ((n.y > 0) === up) n = { x: -n.x, y: -n.y }
  const m = { x: a.x + dx * t, y: a.y + dy * t }
  const sc = r / 82
  const cx = 690, cy = 680
  const out: Pt[] = []
  REF.forEach((c, i) => {
    const t0 = i === 0 ? REF_RANGE[0] : 0
    const t1 = REF_RANGE[i]
    const steps = i === 0 || i === 3 ? 4 : 8
    for (let k = i === 0 ? 0 : 1; k <= steps; k++) {
      const [x, y] = bez(c, t0 + ((t1 - t0) * k) / steps)
      const along = (x - cx) * sc, side = -(y - cy) * sc
      out.push({ x: m.x + u.x * along + n.x * side, y: m.y + u.y * along + n.y * side })
    }
  })
  return out
}

/** Catmull-Rom through the points, as cubic segments (each one "C c1 c2 p"). */
export function spline(pts: Pt[], tension = 1) {
  const segs: { from: Pt; c1: Pt; c2: Pt; to: Pt }[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2
    const f = tension / 6
    segs.push({
      from: p1,
      c1: { x: p1.x + (p2.x - p0.x) * f, y: p1.y + (p2.y - p0.y) * f },
      c2: { x: p2.x - (p3.x - p1.x) * f, y: p2.y - (p3.y - p1.y) * f },
      to: p2,
    })
  }
  const r = (n: number) => Math.round(n * 10) / 10
  const d = segs.length
    ? `M${r(segs[0].from.x)},${r(segs[0].from.y)}` + segs.map((s) => `C${r(s.c1.x)},${r(s.c1.y)} ${r(s.c2.x)},${r(s.c2.y)} ${r(s.to.x)},${r(s.to.y)}`).join('')
    : ''
  return { d, segs }
}

/** Length along the full path at which each of the given points is reached (the points must be spline knots). */
export function knotLengths(svg: SVGSVGElement, segs: ReturnType<typeof spline>['segs'], pts: Pt[]) {
  const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  svg.appendChild(probe)
  const cum: number[] = [0]
  for (const s of segs) {
    probe.setAttribute('d', `M${s.from.x},${s.from.y}C${s.c1.x},${s.c1.y} ${s.c2.x},${s.c2.y} ${s.to.x},${s.to.y}`)
    cum.push(cum[cum.length - 1] + probe.getTotalLength())
  }
  probe.remove()
  return pts.map((p) => {
    const i = segs.findIndex((s) => s.from === p)
    return i < 0 ? cum[cum.length - 1] : cum[i]
  })
}

/**
 * Wires a drawn path to the scroll. Returns a cleanup.
 * - `line` / `glow` are the visible strokes (same d), `head` the dot at the tip.
 * - the tip follows the screen line at `at` (0–1 of the viewport height) as the section scrolls past.
 * - `onLen` reports the drawn length (to light the steps the line has reached).
 */
export function driveLine(opts: {
  trigger: Element
  path: SVGPathElement
  strokes: SVGPathElement[]
  head?: SVGElement | null
  at?: number
  /** instead of following the tip: draw it all between the section top at range[0] and at range[1] of the viewport */
  range?: [number, number]
  onLen?: (len: number) => void
  reduced: boolean
}) {
  const { trigger, path, strokes, head, at = 0.62, range, onLen, reduced } = opts
  const total = path.getTotalLength()
  strokes.forEach((s) => { s.style.strokeDasharray = `${total} ${total + 2}` })
  const set = (len: number) => {
    strokes.forEach((s) => { s.style.strokeDashoffset = String(total - len) })
    if (head) {
      const p = path.getPointAtLength(Math.max(0.01, len))
      head.setAttribute('transform', `translate(${p.x} ${p.y})`)
      head.style.opacity = len > 4 && len < total - 2 ? '1' : '0'
    }
    onLen?.(len)
  }
  if (reduced) { set(total); return () => {} }

  // table: for a target depth y (px from the top of the path box), how much of the line reaches it
  const N = Math.max(200, Math.round(total / 6))
  const lens: number[] = [], depth: number[] = []
  let maxY = -Infinity
  for (let i = 0; i <= N; i++) {
    const l = (total * i) / N
    const y = path.getPointAtLength(l).y
    maxY = Math.max(maxY, y)
    lens.push(l); depth.push(maxY)
  }
  const lenAtDepth = (y: number) => {
    if (y <= depth[0]) return 0
    if (y >= depth[N]) return total
    let lo = 0, hi = N
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (depth[mid] < y) lo = mid; else hi = mid }
    const f = (y - depth[lo]) / Math.max(0.001, depth[hi] - depth[lo])
    return lens[lo] + (lens[hi] - lens[lo]) * f
  }

  const box = path.ownerSVGElement!
  const state = { len: 0 }
  set(0)
  const to = gsap.quickTo(state, 'len', { duration: 0.5, ease: 'power3.out', onUpdate: () => set(state.len) })
  const update = () => {
    const top = box.getBoundingClientRect().top
    if (range) {
      const p = (innerHeight * range[0] - top) / (innerHeight * (range[0] - range[1]))
      to(total * Math.max(0, Math.min(1, p)))
    } else to(lenAtDepth(innerHeight * at - top))
  }
  const st = { kill: () => {} }
  const on = () => update()
  addEventListener('scroll', on, { passive: true })
  addEventListener('resize', on)
  update()
  st.kill = () => { removeEventListener('scroll', on); removeEventListener('resize', on); gsap.killTweensOf(state) }
  void trigger
  return st.kill
}
