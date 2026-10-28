import { useRef } from 'react'
import { gsap } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { TLink } from '../../components/Transition'

/*
  Services — the Foccus sticky-stack mechanism (cards pile up over a scrolling marquee of
  their titles), now carrying RIMOV's five services and product renders.
  Layout and stacking come from styles/foccus.css; per-card art placement is set inline.
*/

type Card = {
  n: string; t: string; d: string; points: string[]; cta: string
  to: string; service?: string // service → pre-fills the contact form
  img: string; w: number; h: number
  art: { t: string; b: string; r: string; w: string } // box inside the card (desktop)
}

const CARDS: Card[] = [
  {
    n: '01', t: 'אתרי תדמית ודפי נחיתה',
    d: 'העסק שלכם ראוי לאתר שמציג אותו נכון. אנחנו משלבים עיצוב מדויק, תוכן ברור וחוויית גלישה שמובילה את המבקרים להכיר אתכם ולעשות את הצעד הבא.',
    points: ['עיצוב בהתאמה אישית', 'התאמה לכל מסך', 'מסלול ברור ליצירת קשר'], cta: 'בואו נבנה את האתר שלכם', to: '/websites',
    img: 'websites', w: 1024, h: 1536, art: { t: '1%', b: '-1%', r: '7%', w: '40%' },
  },
  {
    n: '02', t: 'חנויות אונליין',
    d: 'חוויית קנייה שמתחילה ברושם ונמשכת עד התשלום. חנות מעוצבת עם מוצרים שמוצגים נכון, ניווט ברור ותהליך רכישה פשוט ונוח.',
    points: ['קטלוג מוצרים מסודר', 'חוויית קנייה במובייל', 'ניהול מוצרים והזמנות'], cta: 'בואו נבנה את החנות שלכם', to: '/ecommerce',
    img: 'ecommerce', w: 1024, h: 1536, art: { t: '1%', b: '-1%', r: '8%', w: '40%' },
  },
  {
    n: '03', t: 'מערכות CRM וניהול העסק',
    d: 'כל הלידים, הלקוחות והמשימות במקום אחד. מערכת שמותאמת לדרך שבה העסק שלכם עובד, ועוזרת לדעת מה מתקדם, מה פתוח ומה צריך לקרות עכשיו.',
    points: ['ניהול לידים ולקוחות', 'מעקב משימות ותהליכים', 'דוחות ותמונת מצב'], cta: 'בואו נעשה סדר בעסק', to: '/systems',
    img: 'crm', w: 1536, h: 1024, art: { t: '9%', b: '9%', r: '1.5%', w: '55%' },
  },
  {
    n: '04', t: 'אפליקציות וקביעת תורים',
    d: 'לתת ללקוחות שלכם דרך נוחה להזמין, לקבוע ולחזור. אפליקציות ומערכות תורים עם בחירת שירות, שעות זמינות וניהול מסודר של היומן.',
    points: ['בחירת שירות ומועד', 'יומן ניהול לעסק', 'חוויית שימוש פשוטה'], cta: 'בואו נבנה את האפליקציה שלכם', to: '/#contact', service: 'אפליקציה וקביעת תורים',
    img: 'appointments', w: 1024, h: 1536, art: { t: '1%', b: '-1%', r: '8%', w: '40%' },
  },
  {
    n: '05', t: 'מערכות SaaS בהתאמה אישית',
    d: 'יש לכם רעיון למוצר דיגיטלי? אנחנו הופכים אותו למערכת שאפשר להשתמש בה, עם ממשק ברור, ניהול משתמשים ותהליכים שמתוכננים סביב המוצר שלכם.',
    points: ['אפיון המוצר והממשק', 'ניהול משתמשים והרשאות', 'פיתוח לפי צורכי המוצר'], cta: 'בואו נהפוך רעיון למערכת', to: '/#contact', service: 'מערכת SaaS בהתאמה אישית',
    img: 'saas', w: 1536, h: 1024, art: { t: '9%', b: '9%', r: '1.5%', w: '55%' },
  },
]

const Arrow = () => (
  <svg viewBox="0 0 39 39" fill="none" aria-hidden="true">
    <path d="M37 37L2 2" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M30.25 2H2V30.25" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export function FoccusFeatures() {
  const root = useRef<HTMLDivElement>(null)

  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const sec = root.current!.querySelector('.section.features')!
      // short, gentle intro entrance that never holds up the card stack
      gsap.from('.svc-intro > *', { y: 26, opacity: 0, duration: 0.7, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: '.svc-intro', start: 'top 85%', once: true } })
      // Foccus: the title marquee slides with scroll; the row shown follows the card in front
      gsap.fromTo('.feature-marquee-inner-text-wrap', { xPercent: 0 }, {
        xPercent: 100, ease: 'none',
        scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true },
      })
      const rows = gsap.utils.toArray<HTMLElement>('.features-marquee-wrap')
      gsap.utils.toArray<HTMLElement>('.svc-item').forEach((it, k) => {
        toggleOnFront(it, () => rows.forEach((r, j) => (r.style.display = j === k ? 'flex' : 'none')))
      })
    })
  })

  return (
    <div className="fc" ref={root}>
      <section className="section features" id="services" aria-labelledby="svc-title">
        <div className="features-marquee-outer-wrap" aria-hidden="true">
          {CARDS.map((c, k) => (
            <div key={c.n} className={`features-marquee-wrap item-${k + 1}`}>
              {[0, 1].map((r) => (
                <div key={r} className="feature-marquee-inner-text-wrap">
                  {[0, 1, 2, 3].map((i) => <h3 key={i}>{c.t}</h3>)}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="container w-container">
          <header className="svc-intro" dir="rtl">
            <span className="svc-intro__tag">השירותים שלנו</span>
            <h2 id="svc-title" className="svc-intro__title"><span>מה שהעסק שלכם צריך.</span><span>בנוי בדיוק בשבילכם.</span></h2>
            <p className="svc-intro__p">מאתר שמציג אתכם נכון ועד מערכת שמנהלת את היום־יום, אנחנו בונים פתרונות דיגיטליים שמתאימים לעסק שלכם.</p>
          </header>
          <div className="features-content-wrap">
            {CARDS.map((c, k) => (
              <div key={c.n} className={`svc-item svc-item--${k + 1}`}>
                <article className="feature-card" aria-labelledby={`svc-${c.n}`}>
                  <div className="feature-card-inner-wrap">
                    <div className="svc-copy" dir="rtl">
                      <span className="svc-copy__n">{c.n}</span>
                      <h3 className="svc-copy__t" id={`svc-${c.n}`}>{c.t}</h3>
                      <p className="svc-copy__d">{c.d}</p>
                      <ul className="svc-copy__pts">{c.points.map((p) => <li key={p}>{p}</li>)}</ul>
                      <TLink
                        to={c.to}
                        className="svc-cta"
                        onClick={c.service ? () => window.dispatchEvent(new CustomEvent('rimov:service', { detail: c.service })) : undefined}
                      >
                        <span>{c.cta}</span><i><Arrow /></i>
                      </TLink>
                    </div>
                    <div className="feature-card-circle-decoration-wrap"><div className="feature-card-circle-decoration" /></div>
                    <div className={`svc-art svc-art--${c.w > c.h ? 'wide' : 'tall'}`} style={{ ['--t' as string]: c.art.t, ['--b' as string]: c.art.b, ['--r' as string]: c.art.r, ['--w' as string]: c.art.w }}>
                      <img
                        src={`/media/services/${c.img}.webp`}
                        srcSet={`/media/services/${c.img}-sm.webp ${c.w > c.h ? 1200 : 900}w, /media/services/${c.img}.webp ${c.w}w`}
                        sizes="(min-width: 1024px) 50vw, 90vw"
                        width={c.w} height={c.h} loading="lazy" decoding="async" alt=""
                      />
                    </div>
                  </div>
                  <div className="feature-card-shadow" />
                </article>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

// toggles the marquee row while a card is the one in front
function toggleOnFront(el: HTMLElement, onActive: () => void) {
  gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 60%', end: 'bottom 40%', onToggle: (st) => { if (st.isActive) onActive() } } })
}
