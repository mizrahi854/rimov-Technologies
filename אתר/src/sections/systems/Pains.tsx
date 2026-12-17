import { SxTitle } from './bits'

function LeadArt() {
  return (
    <div className="pa-art pa-art--lead">
      <div className="pa-row">
        <span className="pa-ava pa-ava--soft">ר</span>
        <span className="pa-row__t"><b>רון אלון</b><small>אתמול · <span className="en">16:40</span></small></span>
        <span className="pa-q" title="לא שויך">?</span>
      </div>
      <div className="pa-row pa-row--ghost"><span className="pa-ava pa-ava--soft">מ</span><span className="pa-row__t"><b>מיכל שגיא</b><small>אתמול · <span className="en">11:05</span></small></span><span className="pa-q">?</span></div>
      <span className="pa-flag">לא שויך לאף אחד</span>
    </div>
  )
}

function QuoteArt() {
  return (
    <div className="pa-art pa-art--quote">
      <div className="pa-doc">
        <div className="pa-doc__h"><b>הצעת מחיר</b><span className="en">#1042</span></div>
        <i /><i /><i className="s" />
        <div className="pa-doc__sum"><span>סה״כ</span><b className="en">₪6,400</b></div>
      </div>
      <div className="pa-wait"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>נשלחה לפני 6 ימים · אין תשובה</div>
    </div>
  )
}

function MessageArt() {
  return (
    <div className="pa-art pa-art--msg">
      <p className="pa-bub pa-bub--in">אפשר להחליף את התמונה בעמוד הפרויקטים?</p>
      <p className="pa-bub pa-bub--in">וגם לעדכן את הטלפון בתחתית</p>
      <p className="pa-bub pa-bub--out">רשמתי, נעדכן כשנתפנה</p>
      <span className="pa-flag pa-flag--soft">ממתין לעדכון · 3 ימים</span>
    </div>
  )
}

function OwnerArt() {
  return (
    <div className="pa-art pa-art--owner">
      {[['להזמין חומרים', '?'], ['לשלוח חשבונית', '?'], ['לתאם התקנה', 'נ']].map(([t, a], i) => (
        <div className="pa-task" key={t}>
          <span className={`pa-box${i === 2 ? ' is-done' : ''}`} />
          <span className="pa-task__t">{t}</span>
          <span className={`pa-ava${a === '?' ? ' pa-ava--q' : ''}`}>{a}</span>
        </div>
      ))}
    </div>
  )
}

const ITEMS = [
  { q: 'מי חזר לליד שנכנס אתמול?', Art: LeadArt },
  { q: 'איזו הצעת מחיר עדיין מחכה לתשובה?', Art: QuoteArt },
  { q: 'למה צריך לשלוח הודעה כדי לעדכן פרויקט באתר?', Art: MessageArt },
  { q: 'איפה רואים מי מטפל בכל משימה?', Art: OwnerArt },
]

export function Pains() {
  return (
    <section className="sx-sec sxp" aria-labelledby="sxp-title">
      <div className="sx-wrap">
        <div className="sx-split">
          <SxTitle id="sxp-title" light="איפה העבודה" bold="נתקעת היום?" />
          <p className="sx-body" data-rv="text">
            כשהמידע עובר בין הודעות, קבצים ואנשים, קשה לדעת <b>מה טופל ומה מחכה למישהו</b>.
            בדרך כלל מגלים את זה <b>כשהלקוח כבר פונה שוב.</b>
          </p>
        </div>
        <ul className="sxp__grid" data-rv-group>
          {ITEMS.map(({ q, Art }) => (
            <li className="sxp-card" key={q} data-rv="item">
              <div aria-hidden="true"><Art /></div>
              <h3 className="sxp-card__q">{q}</h3>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
