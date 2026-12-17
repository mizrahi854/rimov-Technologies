import { Check, Close } from '../../components/Icons'

const ROWS = ['התאמה לעסק', 'מי כותב ומעצב', 'חיבור למערכת לקוחות', 'כשצריך לשנות משהו']

const WAYS = [
  { key: 'template', name: 'תבנית מוכנה', sub: 'בוחרים עיצוב קיים וממלאים אותו', v: ['העסק מתאים את עצמו לתבנית', 'אתם, לפי המקומות שהוגדרו', 'תוסף או חיבור שצריך להרכיב', 'בגבולות מה שהתבנית מאפשרת'] },
  { key: 'rimov', name: 'RIMOV', sub: 'נבנה סביב העסק שלכם', v: ['מתחילים מאיך שאתם עובדים', 'אנחנו, יחד איתכם', 'מתוכנן כבר בשלב האפיון', 'כותבים לנו ואנחנו מטפלים'] },
  { key: 'diy', name: 'לבנות לבד', sub: 'כלי בנייה וזמן שלכם', v: ['כמה שתספיקו ללמוד', 'אתם, בערבים', 'עוד כלי, עוד מנוי', 'אתם מחפשים את הפתרון'] },
]

export function Compare() {
  return (
    <section className="vs" aria-labelledby="cmp-title">
      <header className="hhead">
        <h2 className="duo" id="cmp-title" data-rv="title"><span>שתי הדרכים המוכרות,</span><strong>והדרך שלנו.</strong></h2>
      </header>
      <div className="vs__grid" data-rv-group>
        {WAYS.map((w) => {
          const us = w.key === 'rimov'
          return (
            <div key={w.key} className={`vs__col vs__col--${w.key}`} data-rv="item">
              {us && <span className="vs__badge" aria-hidden="true">R</span>}
              <h3 className={us ? 'en' : undefined}>{w.name}</h3>
              <p className="vs__sub">{w.sub}</p>
              <dl>
                {ROWS.map((r, i) => (
                  <div key={r}>
                    <dt>{r}</dt>
                    <dd>{w.v[i]}</dd>
                    <span className="vs__mark" aria-hidden="true">{us ? <Check /> : <Close />}</span>
                  </div>
                ))}
              </dl>
            </div>
          )
        })}
      </div>
    </section>
  )
}
