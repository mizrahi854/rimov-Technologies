import { useRef } from 'react'
import { usePageMeta } from '../lib/meta'
import { gsap } from '../lib/gsap'
import { useGsap } from '../lib/useGsap'
import { TLink } from '../components/Transition'
import { GuideCover, coverMotion } from '../components/GuideCover'
import { ArrowLeft } from '../components/Icons'
import { GUIDE_PAGES } from '../data/content'
import { Crumbs, minutes } from '../components/ContentBits'
import '@fontsource-variable/rubik/wght.css'
import '../styles/studio.css'
import '../styles/content.css'

/** /guides: a shelf of drawn covers. */
export default function Guides() {
  const root = useRef<HTMLDivElement>(null)
  usePageMeta('מדריכים: בניית אתרים, CRM ופיתוח תוכנה לעסקים | רימוב טכנולוגיה', 'מדריכים קצרים לבעלי עסקים, עם מקורות שנבדקו: מה קובע את המחיר של אתר, איך בוחרים חברה, מתי CRM מותאם עדיף על מערכת מדף ואיך נראה תהליך פיתוח.')
  useGsap(root, () => { gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => coverMotion(root.current!)) })
  return (
    <div className="st pg pg--shelf" ref={root} data-noflow>
      <header className="wrap pg-top">
        <Crumbs name="מדריכים" />
        <h1 className="pg-h1">מדריכים <strong>לפני שבונים</strong></h1>
        <p className="pg-lead">השאלות שכדאי לסגור לפני שמזמינים אתר, CRM או תוכנה. כל מדריך מתחיל בתשובה, והעובדות מקושרות למקור שבדקנו.</p>
      </header>
      <ul className="wrap pg-shelf">
        {GUIDE_PAGES.map((g) => (
          <li key={g.path}>
            <TLink to={g.path}>
              <GuideCover path={g.path} />
              <h2>{g.name}</h2>
              <p><span>{minutes(g)} דקות קריאה · {g.sources?.length ?? 0} מקורות</span><ArrowLeft /></p>
            </TLink>
          </li>
        ))}
      </ul>
    </div>
  )
}
