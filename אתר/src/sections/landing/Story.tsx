import { useRef } from 'react'
import { gsap } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'

const PRINCIPLES = [
  { t: 'עיצוב שמייצר רושם', d: 'כל אתר מתחיל מהמותג שלכם: טיפוגרפיה, צבע ותנועה שנבחרים בכוונה, כדי שהעסק ייראה כמו שהוא באמת.' },
  { t: 'טכנולוגיה שמתאימה לעסק', d: 'לא כל עסק צריך את אותו הכלי. בוחרים פתרון לפי מה שתצטרכו לנהל, לעדכן ולהרחיב בהמשך.' },
  { t: 'חוויה שעובדת בכל מסך', d: 'בנייד, בטאבלט ובמחשב: המבנה מותאם לכל מסך, כדי שהלקוחות ימצאו מה שהם מחפשים בקלות.' },
]

const STATEMENT = 'ברימוב אנחנו מחברים בין חשיבה עסקית, עיצוב וטכנולוגיה, כדי לבנות אתרים ומערכות שמתאימים לאנשים שעובדים איתם וללקוחות שמשתמשים בהם.'

export function Story() {
  const root = useRef<HTMLElement>(null)

  // the statement inks in word by word as it is read
  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo('.st__w', { opacity: 0.14 }, {
        opacity: 1, stagger: 0.1, ease: 'none',
        scrollTrigger: { trigger: '.st__text', start: 'top 82%', end: 'bottom 50%', scrub: true },
      })
    })
  })

  return (
    <section className="st" id="about" ref={root} aria-labelledby="about-title">
      <h2 className="st__kicker" id="about-title" data-rv="title">מאחורי כל מסך יש עסק שרוצה להתקדם.</h2>
      <p className="st__text">
        {STATEMENT.split(' ').map((w, i) => (
          <span key={i}><span className="st__w">{w}</span> </span>
        ))}
      </p>
      <ul className="st__list" data-rv-group>
        {PRINCIPLES.map((p) => (
          <li key={p.t} data-rv="item">
            <span className="st__badge" aria-hidden="true">R</span>
            <h3>{p.t}</h3>
            <p>{p.d}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
