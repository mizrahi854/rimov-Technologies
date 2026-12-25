/*
  The scene behind <Connected>: where things sit, how the camera moves, and what is visible at every second.
  Everything is a pure function of time, so any moment can be drawn on its own.
  World units are design pixels. The flow runs right to left, as Hebrew reads.
*/

export type Box = { x: number; y: number; w: number; h: number }
export type Line = { d: string; side: 0 | 1; delay: number; ends: [number, number][]; face: 1 | -1 }
export type Layout = { w: number; h: number; hub: [number, number]; cards: Box[]; lines: Line[]; ticks: string }

type P = [number, number]

/** A polyline with softened corners. */
function soft(pts: P[], r: number) {
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]]
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1])
    const k = Math.min(r, la / 2, lc / 2)
    const p = (q: P, l: number) => `${(b[0] + ((q[0] - b[0]) / l) * k).toFixed(1)} ${(b[1] + ((q[1] - b[1]) / l) * k).toFixed(1)}`
    d += `L${p(a, la)}Q${b[0]} ${b[1]} ${p(c, lc)}`
  }
  const e = pts[pts.length - 1]
  return `${d}L${e[0]} ${e[1]}`
}

const W = 1496
const mx = (x: number) => W - x

/** Desktop: four cards on each side of the hub. */
export const WIDE: Layout = (() => {
  // the way in: [card port x, y, first bend, second bend, hub port y]
  const inn: [number, number, number, number, number, number][] = [
    [338, 574, 508, 590, 703, 0], [338, 587, 492, 585, 716, 0.12], [311, 669, 490, 606, 716, 0.2],
    [329, 774, 500, 604, 728, 0.24], [339, 856, 500, 586, 728, 0.36], [339, 869, 512, 594, 741, 0.42],
  ]
  const out: [number, number, number, number, number, number][] = [
    [1162, 575, 990, 906, 703, 0], [1162, 587, 1006, 911, 716, 0.16], [1191, 669, 1006, 890, 716, 0.1],
    [1170, 774, 996, 892, 728, 0.22], [1162, 856, 996, 910, 728, 0.3], [1162, 869, 986, 902, 741, 0.36],
  ]
  const lines: Line[] = [
    ...inn.map(([x, y, a, b, hy, delay]): Line => ({ side: 0, delay, face: -1, ends: [[mx(x), y], [mx(681), hy]], d: soft([[mx(x), y], [mx(a), y], [mx(b), hy], [mx(681), hy]], 30) })),
    ...out.map(([x, y, a, b, hy, delay]): Line => ({ side: 1, delay, face: 1, ends: [[mx(815), hy], [mx(x), y]], d: soft([[mx(815), hy], [mx(b), hy], [mx(a), y], [mx(x), y]], 30) })),
  ]
  const box = (x: number, y: number, w: number): Box => ({ x: mx(x + w), y, w, h: 50 })
  return {
    w: W, h: 975, hub: [748, 722], lines,
    cards: [box(152, 556, 186), box(116, 645, 195), box(143, 749, 186), box(147, 837, 192), box(1162, 556, 186), box(1191, 642, 200), box(1170, 749, 191), box(1162, 837, 196)],
    ticks: [703, 716, 728, 741].map((y) => `M681 ${y}H692M804 ${y}H815`).join(''),
  }
})()

/** Phones: in from the top, out at the bottom, every line running through the gap between the cards. */
export const TALL: Layout = (() => {
  const lanes = [191, 183, 199, 207]
  const col = [12, 12, 222, 222], row = [0, 1, 0, 1], w = 156
  const cards: Box[] = [], lines: Line[] = []
  for (const side of [0, 1] as const) {
    for (let i = 0; i < 4; i++) {
      const y = side ? 478 + row[i] * 66 : row[i] * 66
      cards.push({ x: col[i], y, w, h: 52 })
      const px = col[i] < 100 ? col[i] + w : col[i], cy = y + 26, hubY = side ? 372 : 224
      const pts: P[] = [[px, cy], [lanes[side ? [1, 0, 3, 2][i] : i], cy], [lanes[side ? [1, 0, 3, 2][i] : i], hubY]]
      lines.push({ side, face: col[i] < 100 ? 1 : -1, delay: i * 0.12, ends: side ? [pts[2], pts[0]] : [pts[0], pts[2]], d: soft(side ? [...pts].reverse() : pts, 12) })
    }
  }
  return { w: 390, h: 598, hub: [195, 298], cards, lines, ticks: '' }
})()

/* ───────── time ───────── */

export const clamp = (v: number) => Math.min(1, Math.max(0, v))
/** 0 to 1 between two moments. */
export const at = (t: number, from: number, len: number) => clamp((t - from) / len)
export const outCubic = (p: number) => 1 - (1 - p) ** 3
export const outQuint = (p: number) => 1 - (1 - p) ** 5
export const sine = (p: number) => 0.5 - Math.cos(p * Math.PI) / 2
export const inOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2)

/** The two cuts: close on the way in, close on the way out, then the whole picture. */
export const CUT_1 = 2.58
export const CUT_2 = 5.57
export const INTRO_END = 9.4

/* ───────── camera ───────── */

const F = 1900
const C: P = [748, 564]
/** seconds, tilt, turn, roll, x, y, distance */
type Key = [number, number, number, number, number, number, number]
const IN: Key[] = [
  [0.55, -0.4525, -0.3406, -0.1412, 341, 4.2, 921.9],
  [2.45, -0.5409, -0.3985, -0.1505, 336, 10.7, 936.7],
]
const OUT: Key[] = [
  [2.6, -0.49, -0.6, -0.235, -262, -28, 640],
  [3.9, -0.5174, -0.4401, -0.2051, -294.6, -27.8, 646.3],
  [4.95, -0.5556, -0.2487, -0.1436, -338.2, -29.8, 698.4],
  [5.45, -0.5506, -0.2, -0.1403, -345.4, -29.8, 690],
]

function pose(keys: Key[], t: number) {
  let i = 0
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++
  const a = keys[i], b = keys[i + 1], span = b[0] - a[0], p = (t - a[0]) / span
  const before = keys[i - 1] ?? a, after = keys[i + 2] ?? b
  return a.slice(1).map((v, k) => {
    const j = k + 1
    if (keys.length === 2 || p < 0 || p > 1) return v + (b[j] - v) * p
    const m0 = ((b[j] - before[j]) / (b[0] - before[0])) * span, m1 = ((after[j] - v) / (after[0] - a[0])) * span
    return (2 * p ** 3 - 3 * p * p + 1) * v + (p ** 3 - 2 * p * p + p) * m0 + (3 * p * p - 2 * p ** 3) * b[j] + (p ** 3 - p * p) * m1
  })
}

/** The CSS transform of the world for one moment of the wide layout. */
export function camera(t: number) {
  if (t >= CUT_2) {
    const p = inOut(at(t, 5.85, 1.2)), s = 1.083 - 0.083 * p, y = 556 + (722 - 556) * p
    return `matrix(${s},0,0,${s},${748 - 748 * s},${y - 722 * s})`
  }
  const [rx, ry, rz, tx, ty, tz] = pose(t < CUT_1 ? IN : OUT, t)
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)]
  // first two columns of roll * tilt * turn; signs flipped where the picture is mirrored for right to left
  const a = [-(cz * cy - sz * sx * sy), -(sz * cy + cz * sx * sy), cx * sy]
  const b = [-sz * cx, cz * cx, sx]
  const row = (f: number, i: number, c: number, flip: number) => [flip * f * a[i] + c * a[2], flip * f * b[i] + c * b[2], flip * f * [tx, ty][i] + c * tz]
  const h = [row(F, 0, C[0], -1), row(F, 1, C[1], 1), [a[2], b[2], tz]]
  for (const r of h) r[2] -= r[0] * 748 + r[1] * 722
  const n = h[2][2]
  const m = (r: number, c: number) => (h[r][c] / n).toFixed(9)
  return `matrix3d(${m(0, 0)},${m(1, 0)},0,${m(2, 0)},${m(0, 1)},${m(1, 1)},0,${m(2, 1)},0,0,1,0,${m(0, 2)},${m(1, 2)},0,1)`
}
