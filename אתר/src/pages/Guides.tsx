import { usePageMeta } from '../lib/meta'
import { TLink } from '../components/Transition'
import { Crumbs, minutes, Pic } from '../components/ContentBits'
import { ArrowLeft } from '../components/Icons'
import { GUIDE_PAGES } from '../data/content'
import '@fontsource-variable/rubik/wght.css'
import '../styles/studio.css'
import '../styles/content.css'

/** /guides: laid out like a magazine: one lead story with a large photograph, the others in a row below it. */
export default function Guides() {
  usePageMeta('מדריכים: בניית אתרים, CRM ופיתוח תוכנה לעסקים | רימוב טכנולוגיה', 'מדריכים קצרים לבעלי עסקים, עם מקורות שנבדקו: מה קובע את המחיר של אתר, איך בוחרים חברה, מתי CRM מותאם עדיף על מערכת מדף ואיך נראה תהליך פיתוח.')
  return (
    <div className="st pg pg--shelf" data-noflow>
      <header className="wrap pg-top">
        <Crumbs name="מדריכים" />
        <h1 className="pg-h1">מדריכים <strong>לפני שבונים</strong></h1>
      </header>
      <ul className="wrap pg-shelf">
        {GUIDE_PAGES.map((g, i) => (
          <li key={g.path}>
            <TLink to={g.path}>
              {g.photo && <Pic p={g.photo} sizes={i ? '(min-width: 900px) 420px, 94vw' : '(min-width: 900px) 780px, 94vw'} eager={!i} />}
              <div>
                <h2>{g.name}</h2>
                <p>{g.lead}</p>
                <small>{minutes(g)} דקות קריאה<ArrowLeft /></small>
              </div>
            </TLink>
          </li>
        ))}
      </ul>
    </div>
  )
}
