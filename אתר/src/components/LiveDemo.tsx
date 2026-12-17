import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { prefersReducedMotion } from '../lib/gsap'

/*
  The accounting-office demo, live inside a small screen. The real /demo app runs in a
  scaled same-origin iframe: visitors can click through it. Until they touch it, a short
  guided tour flips between the four screens so the card is alive on its own.
*/

const STEPS = [
  { t: 'סקירת המשרד', go: (d: Document) => d.querySelector<HTMLElement>('.dm-nav a[href="/demo"]') },
  { t: 'ניהול לקוחות', go: (d: Document) => d.querySelector<HTMLElement>('.dm-nav a[href="/demo/clients"]') },
  { t: 'תיק לקוח', go: (d: Document) => d.querySelector<HTMLElement>('.dm-table--clients tbody .dm-link') },
  { t: 'מעקב מסמכים', go: (d: Document) => d.querySelector<HTMLElement>('.dm-nav a[href="/demo/documents"]') },
]
const TOUR_MS = 3800

export function LiveDemo() {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [near, setNear] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [view, setView] = useState({ w: 1360, h: 850, s: 0.4 })
  const [step, setStep] = useState(0)
  const [touring, setTouring] = useState(true)
  const [visible, setVisible] = useState(false)

  // load the app only when the card gets close
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setNear(true)
      setVisible(e.intersectionRatio > 0.35)
    }, { rootMargin: '600px 0px', threshold: [0, 0.35] })
    io.observe(box.current!)
    return () => io.disconnect()
  }, [])

  // virtual viewport → scale to the screen's width (smaller boxes get a narrower layout)
  useEffect(() => {
    const el = box.current!.querySelector<HTMLElement>('.ldm__screen')!
    const fit = () => {
      const cw = el.clientWidth
      const w = cw < 560 ? 1100 : 1360, h = Math.round(w * 0.625)
      setView({ w, h, s: cw / w })
    }
    fit()
    const ro = new ResizeObserver(fit); ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // guided tour while the visitor hasn't taken over
  useEffect(() => {
    if (!loaded || !touring || !visible || prefersReducedMotion()) return
    const t = window.setTimeout(() => {
      const next = (step + 1) % STEPS.length
      const doc = frame.current?.contentDocument
      const el = doc && STEPS[next].go(doc)
      if (el) el.click()
      setStep(next)
    }, TOUR_MS)
    return () => window.clearTimeout(t)
  }, [loaded, touring, visible, step])

  const takeOver = () => {
    if (touring) setTouring(false)
    document.documentElement.classList.add('cursor-off')
  }

  return (
    <div className="ldm" ref={box}>
      <div className="ldm__frame">
        <div className="ldm__bar">
          <span className="ldm__dots" aria-hidden="true"><i /><i /><i /></span>
          <span className="ldm__url"><i className="ldm__live" aria-hidden="true" />דמו חי · מערכת למשרד רואי חשבון</span>
          <Link to="/demo" className="ldm__full">מסך מלא<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-8 8M10 20H4v-6" /></svg></Link>
        </div>
        <div className="ldm__screen" style={{ height: view.h * view.s }} onPointerEnter={takeOver} onPointerDown={takeOver} onPointerLeave={() => document.documentElement.classList.remove('cursor-off')}>
          {near && (
            <iframe
              ref={frame}
              src="/demo"
              title="דמו חי של מערכת למשרד רואי חשבון. אפשר ללחוץ ולגלוש בתוכו"
              loading="lazy"
              onLoad={() => setLoaded(true)}
              onFocus={takeOver}
              style={{ width: view.w, height: view.h, transform: `scale(${view.s})` }}
            />
          )}
          {!loaded && <span className="ldm__loading" aria-hidden="true"><i /></span>}
          <span className={`ldm__cap${touring && loaded ? ' is-on' : ''}`} aria-hidden="true">
            <b key={step}>{STEPS[step].t}</b>
            <span className="ldm__prog">{STEPS.map((s, i) => <i key={s.t} className={i === step ? 'is-on' : i < step ? 'is-done' : ''} style={i === step && visible ? { animationDuration: `${TOUR_MS}ms` } : undefined} />)}</span>
          </span>
          <span className={`ldm__hint${touring && loaded ? ' is-on' : ''}`} aria-hidden="true">לחצו כדי להתנסות</span>
        </div>
      </div>
      <p className="ldm__note">מערכת דמו · כל הנתונים להמחשה בלבד</p>
    </div>
  )
}
