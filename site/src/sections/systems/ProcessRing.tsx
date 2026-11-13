import { useRef, useState } from 'react'
import { gsap, MQ_DESKTOP } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { SxBtn, SxTitle } from './bits'

const STEPS = [
  { t: 'מבינים את העבודה', d: 'עוברים על פנייה אמיתית מתחילתה ועד הסוף.' },
  { t: 'מתכננים את הממשק', d: 'מגדירים מסכים, הרשאות והפעולות של הצוות.' },
  { t: 'בונים', d: 'מחברים את הנתונים לתהליך אחד שאפשר לעבוד בו.' },
  { t: 'מחברים ובודקים', d: 'בודקים את הזרימה ואת החיבורים שסוכמו.' },
  { t: 'מוסרים ומדריכים', d: 'עוברים עם הצוות על העבודה השוטפת.' },
]
const R = 290
const C = 2 * Math.PI * R
const dot = (k: number) => {
  const a = ((-90 + k * 72) * Math.PI) / 180
  return { x: 300 + R * Math.cos(a), y: 300 + R * Math.sin(a) }
}

/*
  Enigma's progress-wrapper: pinned for 2000px, the arc draws clockwise from the top,
  each fifth of the scroll lights the next dot and swaps number + title. Scrubbed, so it
  reverses exactly on scroll-up; the pin releases at the end. Desktop + motion only —
  mobile and reduced motion get the plain ordered list (which is also the accessible copy).
*/
export function ProcessRing() {
  const root = useRef<HTMLElement>(null)
  const [step, setStep] = useState(0)

  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add(MQ_DESKTOP, () => {
      const arc = root.current!.querySelector<SVGCircleElement>('.sxr-arc')!
      gsap.set(arc, { strokeDashoffset: C })
      let last = -1
      gsap.to(arc, {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: '+=2000',
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
          onUpdate: (self) => {
            const i = Math.min(STEPS.length - 1, Math.floor(self.progress * STEPS.length + 1e-6))
            if (i !== last) { last = i; setStep(i) }
          },
        },
      })
      return () => setStep(0)
    })
  })

  return (
    <section className="sx-sec sxr" ref={root} id="process" aria-labelledby="sxr-title">
      <div className="sx-wrap sxr__grid">
        <div className="sxr__copy">
          <SxTitle id="sxr-title" light="איך בונים" bold="את המערכת שלכם" />
          <p className="sx-body">חמישה שלבים, משיחה על פנייה אחת אמיתית <b>ועד שהצוות עובד במערכת בעצמו.</b></p>
          <SxBtn to="#contact" tone="light">לקביעת שיחת אפיון</SxBtn>
        </div>

        <div className="sxr__ring" aria-hidden="true">
          <svg viewBox="0 0 600 600">
            <defs>
              <linearGradient id="sxr-g" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#4d6b00" />
                <stop offset="1" stopColor="#9fd10f" />
              </linearGradient>
            </defs>
            <circle className="sxr-track" cx="300" cy="300" r={R} />
            <circle className="sxr-arc" cx="300" cy="300" r={R} strokeDasharray={C} strokeDashoffset={C} transform="rotate(-90 300 300)" stroke="url(#sxr-g)" />
            {STEPS.map((s, k) => {
              const p = dot(k)
              return <circle key={s.t} className={`sxr-dot${k <= step ? ' is-on' : ''}`} cx={p.x} cy={p.y} r={k === step ? 15 : 12} />
            })}
          </svg>
          <div className="sxr__stage">
            {STEPS.map((s, k) => (
              <div key={s.t} className={`sxr__step${k === step ? ' is-on' : ''}`}>
                <span className="sxr__num en">{String(k + 1).padStart(2, '0')}</span>
                <p className="sxr__t">{s.t}</p>
                <p className="sxr__d">{s.d}</p>
              </div>
            ))}
          </div>
        </div>

        <ol className="sxr__list">
          {STEPS.map((s, k) => (
            <li key={s.t} style={{ ['--f' as string]: (k + 1) / STEPS.length }}>
              <span className="sxr__ln en" aria-hidden="true">{String(k + 1).padStart(2, '0')}</span>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
              <i className="sxr__bar" aria-hidden="true" />
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
