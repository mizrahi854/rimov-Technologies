import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { GlassDefs, GlassObject } from './GlassObjects'
import { useCopy, type Copy } from '../../data/live-copy'
import { RMark } from '../../components/RMark'
import { ArrowLeft } from '../../components/Icons'
import { scrollToHash } from '../../components/Transition'
import { driveLine, knotLengths, loopPoints, spline, type Pt } from '../../lib/windPath'
import { prefersReducedMotion } from '../../lib/gsap'

/*
  Our process, after the reference: a graphite liquid-glass room with a quiet grid, the heading on one side, and one
  thick orange line that the scroll draws down the page, winding (and once looping) through six chrome-and-glass objects
  set in a zig-zag. Each object wakes when the line reaches it. The path is rebuilt from the objects' real positions,
  so a phone gets the same line and the same motion, just narrower. The line leaves through the bottom into About.
  Reduced motion: the whole line is drawn and every step is lit.
*/
export function ProcessTimeline({ steps: own, title = <>מרעיון להשקה,<br />צעד אחר צעד.</>, text = 'צוות אחד מהשיחה הראשונה ועד יום ההשקה. שלבים ברורים, בלי הפתעות.' }: { steps?: Copy['steps']; title?: ReactNode; text?: string }) {
  const root = useRef<HTMLElement>(null)
  const copy = useCopy()
  const steps = own ?? copy.steps
  const svg = useRef<SVGSVGElement>(null)
  const [d, setD] = useState('')
  const lens = useRef<number[]>([])

  // 1) measure the objects and build the path
  useLayoutEffect(() => {
    const sec = root.current, box = svg.current
    if (!sec || !box) return
    const build = () => {
      const r = sec.getBoundingClientRect()
      const W = r.width, H = sec.offsetHeight
      const mobile = W < 760
      const icons = [...sec.querySelectorAll<HTMLElement>('.pp-ico')]
      const at = icons.map((el) => {
        const b = el.getBoundingClientRect()
        return { x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height * 0.55 }
      })
      if (at.length < 6) return
      const start: Pt = { x: W * (mobile ? 0.07 : 0.44), y: -2 }
      const end: Pt = { x: W * 0.5, y: H + 2 }
      const loopR = mobile ? Math.min(46, W * 0.11) : Math.min(84, W * 0.06)
      const pts: Pt[] = [
        start,
        ...(mobile
          // on a phone the heading fills the width: run down the edge, then drop onto the first object from above
          ? [{ x: start.x + 4, y: at[0].y * 0.55 }, { x: at[0].x, y: at[0].y - 120 }]
          : [{ x: start.x + (at[0].x - start.x) * 0.15, y: start.y + (at[0].y - start.y) * 0.5 }]),
        at[0],
        at[1],
        ...loopPoints(at[1], at[2], loopR, 0.5, true),
        at[2],
        at[3],
        at[4],
        at[5],
        { x: (at[5].x + end.x) / 2, y: at[5].y + (end.y - at[5].y) * 0.5 },
        { x: end.x, y: end.y - Math.min(90, (end.y - at[5].y) * 0.25) },
        end,
      ]
      const { d: path, segs } = spline(pts)
      box.setAttribute('viewBox', `0 0 ${W} ${H}`)
      lens.current = knotLengths(box, segs, at.map((p) => pts.find((q) => q === p)!))
      setD(path)
    }
    build()
    const ro = new ResizeObserver(() => build())
    ro.observe(sec)
    document.fonts?.ready.then(build)
    return () => ro.disconnect()
  }, [])

  // 2) draw it with the scroll and light the steps it reaches
  useLayoutEffect(() => {
    const sec = root.current, box = svg.current
    if (!sec || !box || !d) return
    const path = box.querySelector<SVGPathElement>('.pp-line')!
    const steps = [...sec.querySelectorAll<HTMLElement>('.pp-step')]
    return driveLine({
      trigger: sec,
      path,
      strokes: [...box.querySelectorAll<SVGPathElement>('.pp-stroke')],
      head: box.querySelector<SVGElement>('.pp-head'),
      reduced: prefersReducedMotion(),
      onLen: (len) => steps.forEach((s, i) => s.classList.toggle('is-on', len >= (lens.current[i] ?? Infinity) - 30)),
    })
  }, [d])

  return (
    <section className="pp on-dark" id="process" ref={root} aria-labelledby="pp-title" data-noflow>
      <GlassDefs />
      <div className="pp-bg" aria-hidden="true"><i /><i /><i /></div>
      <svg ref={svg} className="pp-svg" aria-hidden="true" focusable="false" preserveAspectRatio="none">
        <defs><radialGradient id="line-halo"><stop offset="0" stopColor="#ff6800" stopOpacity=".35" /><stop offset="1" stopColor="#ff6800" stopOpacity="0" /></radialGradient></defs>
        <path className="pp-line" d={d} />
        <path className="pp-stroke pp-stroke--glow" d={d} />
        <path className="pp-stroke pp-stroke--core" d={d} />
        <g className="pp-head"><circle r="15.4" className="pp-head__halo" /><circle r="7" /></g>
      </svg>

      <div className="wrap pp-wrap">
        <header className="pp-head-copy">
          <p className="pp-eyebrow en" data-rv="text"><RMark />Process</p>
          <h2 className="pp-title" id="pp-title" data-rv="title">{title}</h2>
          <p className="pp-sub" data-rv="text">{text}</p>
          <a className="pp-link" href="#contact" onClick={(e) => { e.preventDefault(); scrollToHash('#contact') }} data-rv="text">
            בואו נתחיל לעבוד<ArrowLeft />
          </a>
        </header>

        <ol className="pp-steps">
          {steps.map((s, i) => (
            <li key={s.key} className={`pp-step pp-step--${i + 1}`}>
              <span className="pp-ico"><GlassObject k={s.key} /></span>
              <div className="pp-txt">
                <p className="pp-n en">{s.n}</p>
                <h3>{s.title}</h3>
                <p className="pp-t">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
