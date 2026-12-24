import { usePageMeta } from '../lib/meta'
import { TLink } from '../components/Transition'
import { site } from '../config/site'
import '../styles/soon.css'

/*
  A page that is still being built: one calm, designed holding state. It is never indexed (noindex), so a search
  engine only sees a finished page when there is one to show.
*/

type SoonProps = { title: string; meta: string; text: string }

function Soon({ title, meta, text }: SoonProps) {
  usePageMeta(`${meta} | RIMOV Technologies`, text, { noindex: true })
  return (
    <section className="soon">
      <div className="soon__mid">
        <h1 className="soon__word">בבניה</h1>
        <p className="soon__sub">{title}</p>
        <TLink to="/" className="soon__home">לעמוד הבית</TLink>
      </div>
      <ul className="soon__social">
        <li><a href={site.social.instagram} target="_blank" rel="noopener noreferrer">אינסטגרם</a></li>
        <li><a href={site.social.tiktok} target="_blank" rel="noopener noreferrer">טיקטוק</a></li>
        <li><a href={site.whatsapp} target="_blank" rel="noopener noreferrer">וואטסאפ</a></li>
      </ul>
      {/* the quiet corner: four pale triangles turning slowly around one orange dot */}
      <div className="soon__mark" aria-hidden="true">
        <svg viewBox="0 0 200 200">
          <path d="M22 62h62L53 114zM116 62h62l-31 52zM69 128l31-52 31 52zM69 186l-31-52h62zM131 186l-31-52h62z" />
        </svg>
        <i />
      </div>
    </section>
  )
}

/** The default holding page: websites, e-commerce and the projects list. */
export default function SoonPage() {
  return (
    <Soon
      title="העמוד הזה יעלה בקרוב"
      meta="האתר בבנייה"
      text="העמוד הזה עדיין בבנייה ויעלה בקרוב. בינתיים אפשר לחזור לעמוד הבית ולראות את השירותים והדמו של NEVO."
    />
  )
}

/** /systems while it is being rebuilt. */
export function SystemsSoon() {
  return (
    <Soon
      title="עמוד המערכות יעלה בקרוב"
      meta="מערכות CRM ומערכות ניהול בבניה"
      text="העמוד על מערכות ניהול ו-CRM בבנייה ויעלה בקרוב. בינתיים אפשר לדבר איתנו על המערכת שתתאים לדרך שבה אתם עובדים."
    />
  )
}

/** A single project page while the projects are being rebuilt. */
export function ProjectSoon() {
  return (
    <Soon
      title="הפרויקט הזה יעלה בקרוב"
      meta="פרויקט בבנייה"
      text="העמוד של הפרויקט הזה בבנייה ויעלה בקרוב. בינתיים אפשר לחזור לעמוד העבודות או לדבר איתנו."
    />
  )
}
