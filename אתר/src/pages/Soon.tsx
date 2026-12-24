import { usePageMeta } from '../lib/meta'
import { TLink } from '../components/Transition'
import { site } from '../config/site'
import '../styles/soon.css'

/*
  A page that is still being built: one calm, designed holding state. It is never indexed (noindex), so a search
  engine only sees a finished page when there is one to show.
*/

type SoonProps = { fix: string; meta: string; text: string }

/* a four-point sparkle; the page scatters a few of them and lets them twinkle */
const STAR = 'M12 0c1 6.6 5.4 11 12 12-6.6 1-11 5.4-12 12-1-6.6-5.4-11-12-12C6.6 11 11 6.6 12 0z'
const Star = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>
)

function Soon({ fix, meta, text }: SoonProps) {
  usePageMeta(`${meta} | RIMOV Technologies`, text, { noindex: true })
  return (
    <section className="soon">
      <div className="soon__sparks" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6].map((n) => <Star key={n} className={`soon__spark soon__spark--${n}`} />)}
      </div>
      <div className="soon__mid">
        <p className="soon__chip"><Star />בבניה</p>
        <h1 className="soon__title">
          <svg className="soon__ticks" viewBox="0 0 40 40" aria-hidden="true"><path d="M30 30 14 16M32 20 28 4M20 33 4 30" /></svg>
          אנחנו עובדים על
          <span className="soon__swap">
            <del>העמוד</del>
            <svg className="soon__arrow" viewBox="0 0 60 60" aria-hidden="true"><path d="M50 6C30 4 12 18 14 48M5 38l9 12 11-10" /></svg>
            <ins>{fix}</ins>
          </span>
        </h1>
        <p className="soon__text">{text}</p>
        <div className="soon__cta">
          <a className="soon__btn soon__btn--main" href={site.whatsapp} target="_blank" rel="noopener noreferrer">לדבר איתנו בוואטסאפ</a>
          <TLink to="/" className="soon__btn">לעמוד הבית</TLink>
        </div>
        <ul className="soon__social">
          <li><a href={site.social.instagram} target="_blank" rel="noopener noreferrer" aria-label="אינסטגרם">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17 7h.01" /></svg>
          </a></li>
          <li><a href={site.social.tiktok} target="_blank" rel="noopener noreferrer" aria-label="טיקטוק">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 3v12.5a4 4 0 1 1-4-4M13.5 3c.4 3 2.6 5 5.5 5.2" /></svg>
          </a></li>
          <li><a href={site.whatsapp} target="_blank" rel="noopener noreferrer" aria-label="וואטסאפ">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8.5 8.5 0 1 1 8.3 18.9zM9 8.5c.2 3.2 3.3 6.3 6.5 6.5l1-1.6-2.2-1.1-1 .9c-1.2-.5-2.5-1.8-3-3l.9-1-1.1-2.2z" /></svg>
          </a></li>
        </ul>
      </div>
    </section>
  )
}

/** The default holding page: websites, e-commerce and the projects list. */
export default function SoonPage() {
  return (
    <Soon
      fix="משהו חדש"
      meta="האתר בבנייה"
      text="העמוד הזה עדיין בבנייה ויעלה בקרוב. בינתיים אפשר לחזור לעמוד הבית ולראות את השירותים והדמו של NEVO."
    />
  )
}

/** /systems while it is being rebuilt. */
export function SystemsSoon() {
  return (
    <Soon
      fix="המערכות"
      meta="מערכות CRM ומערכות ניהול בבניה"
      text="העמוד על מערכות ניהול ו-CRM יעלה בקרוב. בינתיים אפשר לדבר איתנו על מערכת שתתאים לדרך שבה אתם עובדים."
    />
  )
}

/** A single project page while the projects are being rebuilt. */
export function ProjectSoon() {
  return (
    <Soon
      fix="הפרויקט"
      meta="פרויקט בבנייה"
      text="העמוד של הפרויקט הזה בבנייה ויעלה בקרוב. בינתיים אפשר לחזור לעמוד העבודות או לדבר איתנו."
    />
  )
}
