import { scrollToHash } from '../../components/Transition'
import { Check } from '../../components/Icons'

/** Pre-fills the contact form with the track and scrolls there (same hook the services use). */
function ask(what: string) {
  dispatchEvent(new CustomEvent('rimov:service', { detail: what }))
  scrollToHash('#contact')
}

const TRACKS = [
  {
    n: '01', en: 'Presence', title: 'אתר ונוכחות', ask: 'חבילת אתר ונוכחות',
    lead: 'לעסק שצריך פנים דיגיטליות חדות.',
    items: ['אתר תדמית או דף נחיתה, מעוצב סביב המותג', 'התאמה מלאה לכל המסכים', 'טופס פנייה שמגיע ישר אליכם'],
  },
  {
    n: '02', en: 'Commerce', title: 'חנות אונליין', ask: 'חבילת חנות אונליין',
    lead: 'לעסק שרוצה למכור גם כשהוא ישן.',
    items: ['קטלוג מוצרים, מלאי והזמנות', 'תשלום מאובטח', 'ניהול נוח, בלי להיות מפתחים'],
  },
  {
    n: '03', en: 'Systems', title: 'מערכת מותאמת', ask: 'חבילת מערכת מותאמת',
    lead: 'לעסק שהתהליכים שלו כבר גדולים על גיליון.',
    items: ['CRM או SaaS שנבנים לפי התהליכים שלכם', 'אוטומציות וחיבורים בין מערכות', 'אפליקציה לצוות, כשצריך'],
  },
]

/*
  Packages and tracks. Three tracks laid out as columns separated by hairlines, not cards. There is no price list:
  every project is scoped first. (The text under the tracks says so; confirm it with the business before launch.)
*/
export function Packages() {
  return (
    <section className="h2s pk" id="packages" aria-labelledby="pk-title" data-noflow>
      <div className="wrap">
        <header className="pk__head">
          <p className="shd__eyebrow en" data-rv="text"><i aria-hidden="true" />Packages</p>
          <h2 className="pk__title" id="pk-title" data-rv="title">חבילות ומסלולים,<br /><strong>לפי השלב של העסק.</strong></h2>
        </header>
        <ol className="pk__tracks">
          {TRACKS.map((t) => (
            <li key={t.n} className="pk__track" data-rv="text">
              <p className="pk__n en"><span>{t.n}</span>{t.en}</p>
              <h3>{t.title}</h3>
              <p className="pk__lead">{t.lead}</p>
              <ul>
                {t.items.map((it) => <li key={it}><Check />{it}</li>)}
              </ul>
              <button type="button" className="pk__cta" onClick={() => ask(t.ask)}>לדבר על המסלול<span aria-hidden="true">←</span></button>
            </li>
          ))}
        </ol>
        <p className="pk__foot" data-rv="text">
          אפשר להוסיף לכל מסלול ליווי ופיתוח שוטף. אין מחירון קבוע: כל פרויקט מתומחר אחרי שיחת אפיון, לפי ההיקף.
        </p>
      </div>
    </section>
  )
}
