import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { prefersReducedMotion } from '../../lib/gsap'

/*
  A Liquid Glass project folder.
  Layers, back to front: plate → folder back → contact shadow → three photos → frosted front → light + outline + content.
  The front never moves. The photos sit inside it and only their edges show; on hover (or a tap on touch) the centre one
  rises and the two behind it fan out, each with its own angle and depth. Because the front is a real backdrop blur,
  the colour in the glass changes by itself as the photos travel behind it.

  Motion is one damped spring per photo. The spring keeps its position and speed when the pointer leaves half way,
  so closing always continues from where the photo is: nothing jumps and nothing restarts.
*/

/** Folder front in a 720×440 box. The tab is raised on the right, the reading side in Hebrew. */
export const FOLDER_FRONT = 'M0,108 C0,84 20,64 44,64 L262,64 C294,64 308,52 324,32 C340,12 354,0 386,0 L676,0 C700,0 720,20 720,44 L720,396 C720,420 700,440 676,440 L44,440 C20,440 0,420 0,396 Z'

const svgMask = (d: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 720 440' preserveAspectRatio='none'><path d='${d}'/></svg>`)}")`
const FRONT_MASK = svgMask(FOLDER_FRONT)
const masked = { maskImage: FRONT_MASK, WebkitMaskImage: FRONT_MASK }

export type Sheet = { src?: string; srcSet?: string; fallback?: string; node?: ReactNode; pos?: string; /** a device mockup: find the device and keep its top in view */ frame?: boolean }

/** where each photo rests and where it opens to: x / y in % of the folder's width, z in px, turns in degrees */
type Pose = { x: number; y: number; z: number; r: number; ry: number; s: number }
const CLOSED: Pose[] = [
  { x: -21, y: 24.5, z: -40, r: -7, ry: 0, s: 0.94 },
  { x: 21, y: 24.5, z: -70, r: 7, ry: 0, s: 0.94 },
  { x: 0, y: 17, z: 0, r: 0, ry: 0, s: 1 },
]
const OPEN: Pose[] = [
  { x: -26.5, y: 12.5, z: -30, r: -15, ry: 9, s: 1 },
  { x: 26.5, y: 13.5, z: -52, r: 14, ry: -9, s: 1 },
  { x: 0, y: 5.5, z: 46, r: 0, ry: 0, s: 1 },
]
/* the centre photo leads on the way out and follows on the way in */
const DELAY_IN = [0.07, 0.12, 0]
const DELAY_OUT = [0, 0.03, 0.07]
const K = 118, C = 17.5

function useFolderMotion() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!
    const link = el.closest<HTMLElement>('a') ?? el
    const item = el.closest<HTMLElement>('li') ?? el
    const sheets = ['l', 'r', 'c'].map((k) => el.querySelector<HTMLElement>(`.gf-sheet--${k}`)!)
    const light = el.querySelector<HTMLElement>('.gf-light')!
    const shadow = el.querySelector<HTMLElement>('.gf-shadow')!
    const calm = prefersReducedMotion()
    const s = [0, 1, 2].map(() => ({ p: 0, v: 0 }))
    const ptr = { x: 0, y: 0, tx: 0, ty: 0 }
    let open = false, since = 0, raf = 0, last = 0, w = el.offsetWidth

    const paint = () => {
      sheets.forEach((sh, i) => {
        const a = CLOSED[i], b = OPEN[i], p = s[i].p, m = (k: keyof Pose) => a[k] + (b[k] - a[k]) * p
        const depth = [0.7, 0.45, 1.25][i] * p // nearer photos answer the pointer more
        sh.style.transform = `translate3d(${((m('x') * w) / 100 + ptr.x * 7 * depth).toFixed(2)}px, ${((m('y') * w) / 100 + ptr.y * 5 * depth).toFixed(2)}px, ${m('z').toFixed(1)}px) rotateY(${(m('ry') + ptr.x * 4 * depth).toFixed(2)}deg) rotate(${m('r').toFixed(2)}deg) scale(${m('s').toFixed(3)})`
      })
      const p = s[2].p
      light.style.transform = `translate3d(${(62 - p * 88 + ptr.x * 10).toFixed(1)}%, 0, 0)`
      shadow.style.opacity = (0.72 + 0.28 * Math.min(1, p)).toFixed(3)
    }
    const loop = (now: number) => {
      raf = 0
      const dt = Math.min(0.032, (now - (last || now - 16)) / 1000)
      last = now
      since += dt
      let busy = false
      s.forEach((q, i) => {
        const go = since >= (open ? DELAY_IN : DELAY_OUT)[i]
        const t = go ? (open ? 1 : 0) : (open ? 0 : 1)
        for (let n = 0; n < 4; n++) { q.v += (-K * (q.p - t) - C * q.v) * (dt / 4); q.p += q.v * (dt / 4) }
        if (!go || Math.abs(q.p - t) > 0.0006 || Math.abs(q.v) > 0.004) busy = true
        else { q.p = t; q.v = 0 }
      })
      const k = 1 - Math.exp(-dt * 9)
      ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k
      if (Math.abs(ptr.tx - ptr.x) + Math.abs(ptr.ty - ptr.y) > 0.002) busy = true
      paint()
      if (busy) raf = requestAnimationFrame(loop)
      else last = 0
    }
    const run = () => { if (!raf) raf = requestAnimationFrame(loop) }
    const set = (on: boolean) => {
      if (on === open) return
      open = on; since = 0
      item.classList.toggle('is-open', on)
      if (!on) { ptr.tx = 0; ptr.ty = 0 }
      if (calm) { s.forEach((q) => { q.p = on ? 1 : 0; q.v = 0 }); paint() } else run()
    }

    const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') set(true) }
    const leave = (e: PointerEvent) => { if (e.pointerType === 'mouse') set(false) }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || calm) return
      const r = el.getBoundingClientRect()
      ptr.tx = ((e.clientX - r.left) / r.width) * 2 - 1; ptr.ty = ((e.clientY - r.top) / r.height) * 2 - 1
      run()
    }
    // touch: the first tap opens the folder, the next one (or a tap on the arrow) goes to the project
    let touch = false
    const down = (e: PointerEvent) => { touch = e.pointerType !== 'mouse' }
    const click = (e: MouseEvent) => {
      if (!touch || open || (e.target as Element).closest('.gf-go')) return
      e.preventDefault(); e.stopPropagation()
      set(true)
    }
    const outside = (e: PointerEvent) => { if (e.pointerType !== 'mouse' && !item.contains(e.target as Node)) set(false) }
    const focus = () => { if (link.matches(':focus-visible')) set(true) }
    const blur = () => { if (!item.matches(':hover')) set(false) }

    item.addEventListener('pointerenter', enter)
    item.addEventListener('pointerleave', leave)
    item.addEventListener('pointermove', move, { passive: true })
    item.addEventListener('pointerdown', down, { passive: true })
    item.addEventListener('click', click, true)
    document.addEventListener('pointerdown', outside, { passive: true })
    link.addEventListener('focus', focus)
    link.addEventListener('blur', blur)
    const ro = new ResizeObserver(() => { w = el.offsetWidth; paint() })
    ro.observe(el)
    paint()
    return () => {
      cancelAnimationFrame(raf); ro.disconnect()
      item.removeEventListener('pointerenter', enter)
      item.removeEventListener('pointerleave', leave)
      item.removeEventListener('pointermove', move)
      item.removeEventListener('pointerdown', down)
      item.removeEventListener('click', click, true)
      document.removeEventListener('pointerdown', outside)
      link.removeEventListener('focus', focus)
      link.removeEventListener('blur', blur)
    }
  }, [])
  return ref
}

/**
 * Where the device starts in a mockup, as a part of the picture's height: the first row from which strong edges spread
 * over enough of the width. A logo or a blurred background above the device is too narrow or too soft to count.
 */
function deviceTop(im: HTMLImageElement): number | null {
  const W = 60, H = Math.round((W * im.naturalHeight) / im.naturalWidth)
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) return null
  g.imageSmoothingQuality = 'high'
  g.drawImage(im, 0, 0, W, H)
  const px = g.getImageData(0, 0, W, H).data
  const edge = (x: number, y: number) => {
    const a = (y * W + x) * 4, b = a - W * 4
    return Math.abs(px[a] - px[b]) + Math.abs(px[a + 1] - px[b + 1]) + Math.abs(px[a + 2] - px[b + 2]) > 78
  }
  for (let y = 1; y < H - 2; y++) {
    let n = 0
    for (let x = W * 0.1; x < W * 0.9; x++) if (edge(x, y) || edge(x, y + 1) || edge(x, y + 2)) n++
    if (n >= W * 0.15) return y / H
  }
  return null
}

/** Frames a tall mockup from the top of its device, with a little air above it: only the bottom is ever cut. */
function frameTop(im: HTMLImageElement) {
  if (im.dataset.framed === im.currentSrc || !im.naturalWidth || !im.clientWidth) return
  im.dataset.framed = im.currentSrc
  const full = im.naturalHeight / im.naturalWidth, seen = im.clientHeight / im.clientWidth
  if (full <= seen) return
  let top: number | null = null
  try { top = deviceTop(im) } catch { /* a picture from another address can't be read: it stays at the top */ }
  if (top === null) return
  const y = Math.min(1, Math.max(0, (top * full - seen * 0.1) / (full - seen)))
  im.style.objectPosition = `50% ${(y * 100).toFixed(1)}%`
}

export function GlassFolder({ sheets, tint, children, className = '' }: { sheets: [Sheet, Sheet, Sheet]; tint?: string; children: ReactNode; className?: string }) {
  const ref = useFolderMotion()
  return (
    <div className={`gf ${className}`} ref={ref} style={{ ['--tint' as string]: tint } as CSSProperties}>
      <span className="gf-back" aria-hidden="true" />
      <span className="gf-shadow" aria-hidden="true" />
      <div className="gf-sheets" aria-hidden="true">
        {sheets.map((s, i) => (
          <span key={i} className={`gf-sheet gf-sheet--${['l', 'r', 'c'][i]}`}>
            {s.src
              ? <img
                  src={s.src} srcSet={s.srcSet} sizes="(max-width: 760px) 34vw, 260px" alt="" loading="lazy" decoding="async" draggable={false}
                  style={{ objectPosition: s.pos }}
                  // a picture that was ready before React took over never fires onLoad
                  ref={(im) => { if (im && s.frame && im.complete) frameTop(im) }}
                  onLoad={(e) => { if (s.frame) frameTop(e.currentTarget) }}
                  onError={(e) => { const im = e.currentTarget; if (s.fallback && !im.dataset.raw) { im.dataset.raw = '1'; im.srcset = ''; im.src = s.fallback } }}
                />
              : s.node}
          </span>
        ))}
      </div>
      <div className="gf-front">
        <span className="gf-glass" style={masked} aria-hidden="true" />
        <span className="gf-lightbox" style={masked} aria-hidden="true"><span className="gf-light" /></span>
        <svg className="gf-outline" viewBox="0 0 720 440" preserveAspectRatio="none" aria-hidden="true"><path d={FOLDER_FRONT} vectorEffect="non-scaling-stroke" /></svg>
        <div className="gf-body">{children}</div>
      </div>
    </div>
  )
}
