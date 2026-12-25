import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../lib/gsap'
import { Chip, StudioBtn } from '../../components/Studio'
import { COPY } from '../../data/live-copy'

/** A turning ball of light points with a few orange ones, drawn on canvas while it is on screen. */
function Globe() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!, still = prefersReducedMotion()
    const N = 4600, pts = Array.from({ length: N }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963
      // a few wide waves thin the points out, so the ball has areas and not an even grid
      const x = Math.cos(a) * r, z = Math.sin(a) * r, m = Math.sin(x * 4.1 + y * 2) + Math.cos(z * 3.7 - y * 3.1) + Math.sin((x + z) * 5.3)
      return { x, y, z, m, hot: i % 211 === 5 }
    })
    let w = 0, h = 0, raf = 0, a = 0.6
    const draw = () => {
      g.clearRect(0, 0, w, h)
      const R = Math.max(w * 0.47, 250), cx = w / 2, cy = R + 14, s = Math.sin(a), c = Math.cos(a)
      for (const p of pts) {
        const x = p.x * c - p.z * s, z = p.x * s + p.z * c
        if (z < 0) continue
        const py = cy + p.y * R
        if (py > h + 4) continue
        const land = p.m > -0.1
        g.globalAlpha = p.hot ? 0.4 + z * 0.6 : (land ? 0.3 + z * 0.6 : 0.13)
        g.fillStyle = p.hot ? '#ff7a24' : '#fff'
        const d = p.hot ? 3.2 : land ? 2 : 1.4
        if (p.hot) { g.beginPath(); g.arc(cx + x * R, py, d, 0, 7); g.fill() } else g.fillRect(cx + x * R - d / 2, py - d / 2, d, d)
      }
      g.globalAlpha = 1
    }
    const size = () => { const k = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * k; cv.height = h * k; g.setTransform(k, 0, 0, k, 0, 0); draw() }
    const loop = () => { a += 0.0022; draw(); raf = requestAnimationFrame(loop) }
    const ro = new ResizeObserver(size); ro.observe(cv)
    const io = new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting && !still) raf = requestAnimationFrame(loop) })
    io.observe(cv)
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect() }
  }, [])
  return <canvas ref={ref} className="an-globe" aria-hidden="true" />
}

const ROLES = [
  { t: 'מנהלת', can: [true, true, true] },
  { t: 'מכירות', can: [true, true, false] },
  { t: 'תפעול', can: [true, false, false] },
]
const AREAS = ['לקוחות', 'הצעות מחיר', 'דוחות כספיים']

export function Anywhere() {
  const [role, setRole] = useState(1)
  return (
    <section className="an" aria-labelledby="an-title" data-noflow>
      <div className="wrap">
        <header>
          <Chip>איך היא עובדת</Chip>
          <h2 className="st-h" id="an-title" data-rv="title"><strong>נבנית סביב אנשים,</strong><em>לא סביב טבלאות</em></h2>
        </header>
        <div className="an-g">
          <div className="an-dark" data-rv="visual">
            <h3>פתוחה <span>מכל מקום</span></h3>
            <p>נכנסים מהדפדפן, במחשב, בטאבלט או בנייד. אין מה להתקין.</p>
            <StudioBtn to="/demo">לפתוח את הדמו</StudioBtn>
            <i className="an-halo" aria-hidden="true" />
            <Globe />
          </div>
          <div className="an-card an-one" data-rv="visual">
            <p>מעדכנים לקוח פעם אחת, והעדכון מופיע בכל מסך שבו הוא נמצא.</p>
            <b aria-hidden="true">1</b>
            <small>מקום אחד לכל הנתונים</small>
          </div>
          <div className="an-card an-roles" data-rv="visual">
            <h3>כל תפקיד רואה את מה שלו</h3>
            <div className="an-seg" role="group" aria-label="בחירת תפקיד לדוגמה">{ROLES.map((r, i) => <button key={r.t} type="button" aria-pressed={role === i} onClick={() => setRole(i)}>{r.t}</button>)}</div>
            <ul>{AREAS.map((t, i) => <li key={t} className={ROLES[role].can[i] ? 'is-on' : ''}>{t}<span>{ROLES[role].can[i] ? 'פתוח' : 'חסום'}</span><i aria-hidden="true" /></li>)}</ul>
          </div>
        </div>
      </div>
    </section>
  )
}

export function SysSteps() {
  return (
    <section className="sp" aria-labelledby="sp-title" data-noflow>
      <div className="wrap">
        <h2 className="st-h" id="sp-title" data-rv="title">מהשיחה הראשונה <strong>ועד שהצוות עובד במערכת.</strong></h2>
        <ol data-rv-group>{COPY.steps.map((s) => <li key={s.key} data-rv="item"><span className="en">{s.n}</span><h3>{s.title}</h3><p>{s.text}</p></li>)}</ol>
      </div>
    </section>
  )
}
