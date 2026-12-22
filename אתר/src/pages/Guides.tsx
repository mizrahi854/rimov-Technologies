import { usePageMeta } from '../lib/meta'
import { TLink } from '../components/Transition'
import { Arcs } from '../components/Studio'
import { ArrowLeft } from '../components/Icons'
import { GUIDE_PAGES } from '../data/content'
import '../styles/content.css'

/** /guides: every guide with its direct answer, so the list is useful before anything is opened. */
export default function Guides() {
  usePageMeta('מדריכים: בניית אתרים, CRM ופיתוח תוכנה לעסקים | רימוב – RIMOV Technologies', 'מדריכים קצרים לבעלי עסקים: מה קובע את המחיר של אתר, איך בוחרים חברה, מתי CRM מותאם עדיף על מערכת מדף ואיך נראה תהליך פיתוח.')
  return (
    <div className="st ct">
      <header className="ct-hero" data-noflow>
        <Arcs />
        <div className="wrap">
          <nav className="ct-crumb" aria-label="מיקום באתר"><TLink to="/">דף הבית</TLink><i aria-hidden="true">/</i><span aria-current="page">מדריכים</span></nav>
          <h1 className="ct-h1">מדריכים לפני שבונים</h1>
          <p className="ct-lead">השאלות שכדאי לסגור לפני שמזמינים אתר, CRM או תוכנה. כל מדריך מתחיל בתשובה, ואחריה ההסבר.</p>
        </div>
      </header>
      <div className="wrap ct-guides" data-noflow>
        <ul>{GUIDE_PAGES.map((g) => <li key={g.path}><TLink to={g.path}><h2>{g.name}</h2><p>{g.lead}</p><ArrowLeft /></TLink></li>)}</ul>
      </div>
    </div>
  )
}
