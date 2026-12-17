import { useId, useState } from 'react'
import { Plus } from './Icons'

export type QA = { q: string; a: string }

export const HOME_FAQ: QA[] = [
  { q: 'כמה זמן לוקח לבנות אתר?', a: 'זה תלוי בהיקף: כמה עמודים, כמה תוכן כבר קיים, ואילו חיבורים נדרשים. דף נחיתה פשוט מהיר יותר מאתר עם מערכת או חנות. אחרי שיחת האפיון נבנה לוח זמנים מסודר, כדי שתדעו מראש מה צפוי בכל שלב.' },
  { q: 'האם אפשר לשלב אתר עם מערכת CRM?', a: 'כן. אפשר לחבר טפסים באתר כך שכל פנייה תיפתח כליד במערכת. איך בדיוק החיבור עובד תלוי במערכת שבה אתם משתמשים או במערכת שנבנה עבורכם, ואת זה בודקים כבר בשלב האפיון.' },
  { q: 'האם האתר מותאם למובייל?', a: 'כן. כל אתר מעוצב ונבדק בנייד, בטאבלט ובמחשב. לא רק "מתכווץ" למסך קטן, אלא בנוי כך שיהיה נוח לקרוא וללחוץ בכל גודל מסך.' },
  { q: 'מה קורה אחרי שהאתר עולה לאוויר?', a: 'אנחנו נשארים זמינים לשאלות, תיקונים ושינויים. אפשר לסכם ליווי שוטף לעדכונים ושיפורים, לפי מה שמתאים לעסק.' },
  { q: 'האם אפשר להתחיל באתר ולהוסיף מערכת בהמשך?', a: 'בהחלט. אפשר להתחיל באתר ולבנות אותו כך שיהיה קל לחבר אליו מערכת בהמשך, כשהעסק יהיה מוכן לזה.' },
]

export function Faq({ items = HOME_FAQ, title = 'שאלות נפוצות', id = 'faq' }: { items?: QA[]; title?: string; id?: string }) {
  const [open, setOpen] = useState<number | null>(0)
  const uid = useId()
  return (
    <section className="faq section" id={id} aria-labelledby={`${uid}-t`}>
      <div className="wrap faq__grid">
        <div className="faq__side">
          <span className="eyebrow" data-rv="text">FAQ</span>
          <h2 className="h-2" id={`${uid}-t`} data-scramble>{title}</h2>
          <p className="lead" data-rv="text">לא מצאתם תשובה? כתבו לנו בטופס למטה ונחזור אליכם.</p>
        </div>
        <div className="faq__list" data-rv-group>
          {items.map((it, i) => {
            const isOpen = open === i
            return (
              <div key={it.q} className={`faq__item${isOpen ? ' is-open' : ''}`} data-rv="item">
                <h3>
                  <button
                    type="button"
                    className="faq__q"
                    aria-expanded={isOpen}
                    aria-controls={`${uid}-a${i}`}
                    id={`${uid}-q${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                  >
                    <span>{it.q}</span>
                    <span className="faq__icon" aria-hidden="true"><Plus /></span>
                  </button>
                </h3>
                <div className="faq__a" id={`${uid}-a${i}`} role="region" aria-labelledby={`${uid}-q${i}`} inert={!isOpen}>
                  <div><p>{it.a}</p></div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
