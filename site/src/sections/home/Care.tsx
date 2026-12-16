import { useEffect, useRef, useState } from 'react'
import { scrollToHash } from '../../components/Transition'
import { RMark } from '../../components/RMark'
import { ArrowUpLeft, Check } from '../../components/Icons'
import { CARE } from '../../data/home'

/* What a month of care looks like, as activity — illustration only, no promises about timing or uptime. */
const FEED = [
  { t: 'עדכון גרסה למערכת', s: 'הושלם', k: 'ok' },
  { t: 'גיבוי לפי התוכנית', s: 'הושלם', k: 'ok' },
  { t: 'שיפור במהירות הטעינה', s: 'בבדיקה', k: 'run' },
  { t: 'עמוד שירות חדש', s: 'עלה לאוויר', k: 'ok' },
  { t: 'בקשת פיתוח: טופס הרשמה', s: 'בתהליך', k: 'run' },
  { t: 'בדיקת אבטחה תקופתית', s: 'תקין', k: 'ok' },
]
const VISIBLE = 4

/*
  RIMOV Care. A white room with a small control centre: a glass console whose activity feed keeps moving
  (a new row slides in every few seconds while it is on screen), with three glass layers behind it for depth.
  Copy and the four capabilities beside it. The CTA opens the contact form with the subject filled in.
*/
export function Care() {
  const root = useRef<HTMLElement>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let id = 0
    const io = new IntersectionObserver(([e]) => {
      clearInterval(id)
      if (e.isIntersecting) id = window.setInterval(() => setTick((t) => t + 1), 2600)
    })
    io.observe(el)
    return () => { io.disconnect(); clearInterval(id) }
  }, [])

  const rows = Array.from({ length: VISIBLE }, (_, i) => ({ ...FEED[(tick + i) % FEED.length], id: tick + i }))

  return (
    <section className="h2s ca2" id="care" ref={root} aria-labelledby="ca2-title" data-noflow>
      <div className="wrap ca2__grid">
        <div className="ca2__copy">
          <p className="shd__eyebrow en" data-rv="text"><i aria-hidden="true" />Beyond the launch</p>
          <h2 className="shd__title" id="ca2-title" data-rv="title">ההשקה היא <strong>רק ההתחלה.</strong></h2>
          <div className="ca2__text" data-rv="text">
            <p>העסק שלכם ממשיך להתפתח, וגם האתר והמערכות שלכם צריכים להתפתח יחד איתו.</p>
            <p><b>RIMOV Care</b> מציע ליווי מתמשך, תחזוקה, שיפורים ופיתוח בהתאם לצרכים המשתנים של העסק ובהתאם לחבילת השירות שנבחרה.</p>
          </div>
          <button
            type="button"
            className="h2-btn"
            data-rv="text"
            onClick={() => { dispatchEvent(new CustomEvent('rimov:service', { detail: 'ליווי חודשי · RIMOV Care' })); scrollToHash('#contact') }}
          >
            לפרטים על ליווי חודשי<span className="h2-btn__dot" aria-hidden="true"><ArrowUpLeft /></span>
          </button>
        </div>

        <div className="ca2__vis" data-rv="visual" aria-hidden="true">
          <span className="ca2__layer ca2__layer--3" />
          <span className="ca2__layer ca2__layer--2" />
          <div className="ca2__console">
            <p className="ca2__bar"><RMark /><b>RIMOV Care</b><span className="ca2__live"><i />פעיל</span></p>
            <div className="ca2__rings">
              {['עדכונים', 'אבטחה', 'שיפורים'].map((t, i) => (
                <span key={t} className="ca2__ring" style={{ ['--p' as string]: [0.82, 1, 0.64][i] }}>
                  <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" /><circle cx="20" cy="20" r="16" pathLength={1} /></svg>
                  <small>{t}</small>
                </span>
              ))}
            </div>
            <ul className="ca2__feed" key={tick}>
              {rows.map((r, i) => (
                <li key={r.id} className={`ca2__row is-${r.k}${i === VISIBLE - 1 && tick > 0 ? ' is-new' : ''}`}>
                  <i>{r.k === 'ok' ? <Check /> : <span className="ca2__spin" />}</i>
                  <span>{r.t}</span>
                  <em>{r.s}</em>
                </li>
              ))}
            </ul>
            <p className="ca2__demo">המחשה של פעילות שוטפת</p>
          </div>
          <span className="ca2__chip ca2__chip--a"><i />גיבוי הושלם</span>
          <span className="ca2__chip ca2__chip--b"><i />בקשה חדשה התקבלה</span>
        </div>

        <ul className="ca2__caps">
          {CARE.map((c, i) => (
            <li key={c.title} data-rv="item">
              <span className="en">0{i + 1}</span>
              <b>{c.title}</b>
              <p>{c.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
