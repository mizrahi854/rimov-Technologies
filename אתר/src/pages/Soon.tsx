import { usePageMeta } from '../lib/meta'
import { PrimaryCta } from '../components/PageBits'
import '../styles/soon.css'

/*
  A page that is still being built: one calm, designed holding state. It is never indexed (noindex), so a search
  engine only sees a finished page when there is one to show.
*/

type SoonProps = { label: string; title: string; meta: string; text: string }

function Soon({ label, title, meta, text }: SoonProps) {
  usePageMeta(`${meta} | RIMOV Technologies`, text, { noindex: true })
  return (
    <section className="soon">
      <div className="wrap soon__in">
        <p className="soon__label">{label}</p>
        <h1 className="soon__word">בבניה</h1>
        <span className="soon__bar" aria-hidden="true"><i /></span>
        <h2 className="soon__title">{title}</h2>
        <p className="soon__text">{text}</p>
        <div className="soon__cta">
          <PrimaryCta to="/">לעמוד הבית</PrimaryCta>
          <PrimaryCta to="/#contact">לדבר איתנו</PrimaryCta>
        </div>
      </div>
    </section>
  )
}

/** The default holding page: websites, e-commerce and the projects list. */
export default function SoonPage() {
  return (
    <Soon
      label="בקרוב"
      title="העמוד הזה עדיין בבנייה"
      meta="האתר בבנייה"
      text="העמוד הזה עדיין בבנייה ויעלה בקרוב. בינתיים אפשר לחזור לעמוד הבית ולראות את השירותים והדמו של NEVO."
    />
  )
}

/** /systems while it is being rebuilt. */
export function SystemsSoon() {
  return (
    <Soon
      label="מערכות"
      title="מערכות ניהול ו-CRM"
      meta="מערכות CRM ומערכות ניהול בבניה"
      text="העמוד על מערכות ניהול ו-CRM בבנייה ויעלה בקרוב. בינתיים אפשר לדבר איתנו על המערכת שתתאים לדרך שבה אתם עובדים."
    />
  )
}

/** A single project page while the projects are being rebuilt. */
export function ProjectSoon() {
  return (
    <Soon
      label="פרויקט"
      title="הפרויקט הזה בבנייה"
      meta="פרויקט בבנייה"
      text="העמוד של הפרויקט הזה בבנייה ויעלה בקרוב. בינתיים אפשר לחזור לעמוד העבודות או לדבר איתנו."
    />
  )
}
