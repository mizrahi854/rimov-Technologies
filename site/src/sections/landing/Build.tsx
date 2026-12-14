import { useRef, useState } from 'react'
import { ScrollTrigger } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'

/*
  "Watch it get built": a sticky laptop whose screen moves from a call, to a wireframe,
  to copy, to design, to a live site with its phone version, as the steps scroll by.
  The screen shows an invented example business and is labelled as an illustration.
*/

const STEPS = [
  { t: 'שיחת היכרות', d: 'מדברים על העסק, על הלקוחות ועל מה האתר צריך לעשות בשבילכם.' },
  { t: 'אפיון', d: 'מסדרים את העמודים, את התוכן ואת הדרך שבה מבקר הופך לפנייה.' },
  { t: 'כתיבה', d: 'כותרות וטקסטים בשפה של הלקוחות שלכם, ולא בשפה של אתרים.' },
  { t: 'עיצוב', d: 'טיפוגרפיה, צבע ותנועה שנבחרים למותג שלכם, ולא מתוך תבנית.' },
  { t: 'פיתוח ועלייה לאוויר', d: 'בונים, בודקים בנייד ובמחשב, מחברים טפסים ומעלים. משם אנחנו ממשיכים איתכם.' },
]

export function Build() {
  const root = useRef<HTMLElement>(null)
  const [step, setStep] = useState(0)

  useGsap(root, () => {
    const el = root.current!
    ScrollTrigger.create({
      trigger: el.querySelector('.bld__track'),
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (s) => {
        el.style.setProperty('--p', s.progress.toFixed(4))
        setStep(Math.min(STEPS.length - 1, Math.floor(s.progress * STEPS.length)))
      },
    })
  })

  const jump = (i: number) => {
    const track = root.current!.querySelector<HTMLElement>('.bld__track')!
    const top = track.getBoundingClientRect().top + window.scrollY
    const y = top + ((i + 0.5) / STEPS.length) * (track.offsetHeight - window.innerHeight)
    const lenis = (window as unknown as { lenis?: { scrollTo: (y: number) => void } }).lenis
    if (lenis) lenis.scrollTo(y)
    else window.scrollTo(0, y)
  }

  return (
    <section className="bld" id="process" ref={root} aria-labelledby="build-title">
      <div className="bld__track">
        <div className="bld__sticky">
          <div className="bld__side">
            <h2 className="duo" id="build-title"><span>שיחה אחת,</span><strong>ואתר שנבנה מולכם.</strong></h2>
            <ol className="bld__steps">
              {STEPS.map((s, i) => (
                <li key={s.t} className={i === step ? 'is-on' : i < step ? 'is-done' : ''}>
                  <button type="button" onClick={() => jump(i)} aria-current={i === step ? 'step' : undefined}>{s.t}</button>
                  <div className="bld__d"><p>{s.d}</p></div>
                </li>
              ))}
            </ol>
          </div>

          <figure className="bld__stage" data-step={step}>
            <div className="lap" aria-hidden="true">
              <div className="lap__screen">
                <div className="lap__bar"><i /><i /><i /><span>{step >= 4 ? <><b />האתר באוויר</> : 'טיוטה'}</span></div>
                <div className="mock">
                  <div className="mock__nav"><b>סטודיו נועה</b><i /><i /><i /><em>תיאום</em></div>
                  <div className="mock__hero">
                    <div className="mock__txt">
                      <h3><span>פילאטיס בקבוצות קטנות.</span></h3>
                      <p><span>שיעורי בוקר וערב, עד שישה מתאמנים בשיעור.</span></p>
                      <em><span>לשיעור ניסיון</span></em>
                    </div>
                    <div className="mock__img"><i /></div>
                  </div>
                  <div className="mock__cards"><i><span>מכשירים</span></i><i><span>מזרן</span></i><i><span>אחרי לידה</span></i></div>
                </div>
                <div className="call">
                  <div className="call__v"><span>אתם</span></div>
                  <div className="call__v call__v--us"><span>RIMOV</span></div>
                  <p>״צריך שאנשים יוכלו לקבוע שיעור ניסיון בלי להתקשר״</p>
                </div>
              </div>
              <div className="lap__base" />
            </div>
            <div className="bld__phone" aria-hidden="true">
              <div className="mock mock--phone">
                <div className="mock__nav"><b>סטודיו נועה</b><em>תיאום</em></div>
                <div className="mock__img"><i /></div>
                <h3><span>פילאטיס בקבוצות קטנות.</span></h3>
                <em className="mock__go"><span>לשיעור ניסיון</span></em>
              </div>
            </div>
            <figcaption>המחשה: עסק לדוגמה, לא לקוח אמיתי</figcaption>
          </figure>
        </div>
      </div>
    </section>
  )
}
