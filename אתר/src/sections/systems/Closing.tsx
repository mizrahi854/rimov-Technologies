import { Arcs, DemoTag, SxBtn, SxTitle } from './bits'

const EXAMPLES = [
  {
    t: 'כל פנייה מקבלת אחראי',
    story: 'ביום שלישי ב-16:40 נכנסת פנייה מהאתר. היא נפתחת כליד, משויכת למעיין, ומחר בבוקר מחכה לה משימה לחזור ללקוח.',
    art: (
      <div className="ex-art">
        <div className="ex-row"><span className="ex-ava">ר</span><span><b>רון אלון</b><small>טופס באתר · <span className="en">16:40</span></small></span><span className="ex-own"><span className="ex-ava ex-ava--ink">מ</span>מעיין</span></div>
      </div>
    ),
  },
  {
    t: 'תוכן באתר מתעדכן ממסך ניהול',
    story: 'פרויקט חדש הסתיים. בעלת העסק מעלה תמונות, כותבת שתי שורות ומסמנת "מפורסם". האתר מתעדכן בלי לשלוח הודעה לאף אחד.',
    art: (
      <div className="ex-art">
        <div className="ex-row"><i className="ex-thumb" /><span><b>שיפוץ מטבח בגבעתיים</b><small>פרויקט · <span className="en">12</span> תמונות</small></span><span className="ex-toggle" aria-hidden="true"><i /></span></div>
      </div>
    ),
  },
  {
    t: 'משימות פתוחות מופיעות בזמן',
    story: 'בבוקר כל אחד בצוות רואה מה פתוח אצלו היום: שיחת המשך, הצעה שמחכה לחתימה, מסמך שצריך לבקש. מה שלא נסגר עובר למחר, לא נעלם.',
    art: (
      <div className="ex-art">
        <div className="ex-row ex-row--alert"><span className="ex-clock"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg></span><span><b>היום · <span className="en">10:00</span></b><small>שיחת המשך עם דנה לוי</small></span><span className="ex-n en">3</span></div>
      </div>
    ),
  },
]

export function Examples() {
  return (
    <section className="sx-sec sxe" aria-labelledby="sxe-title">
      <div className="sx-wrap">
        <div className="sx-split">
          <SxTitle id="sxe-title" light="ככה זה נראה" bold="ביום עבודה רגיל" />
          <p className="sx-body" data-rv="text">
            <b>שלושה תרחישי שימוש לדוגמה</b>, כמו שהם נראים בתוך מערכת. הם ממחישים את העבודה ולא מתארים לקוח מסוים.
          </p>
        </div>
        <ul className="sxe__grid" data-rv-group>
          {EXAMPLES.map((e) => (
            <li className="sxe-card" key={e.t} data-rv="item">
              <DemoTag>תרחיש לדוגמה</DemoTag>
              <div aria-hidden="true">{e.art}</div>
              <h3>{e.t}</h3>
              <p>{e.story}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function FinalCta() {
  return (
    <section className="sx-sec sxf" aria-labelledby="sxf-title">
      <div className="sx-wrap">
        <div className="sxf__card on-dark">
          <Arcs variant="cta" />
          <h2 className="sx-t sx-t--c" id="sxf-title">
            <span className="sx-t__l">ספרו לנו מה אתם רוצים</span>
            <span className="sx-t__b sx-t__b--lime">לנהל טוב יותר</span>
          </h2>
          <p className="sxf__p">שיחת אפיון קצרה: מה קורה היום, איפה זה נתקע ואיך מערכת יכולה לעזור.</p>
          <div className="sxf__btns">
            <SxBtn to="#contact" tone="lime">לקביעת שיחת אפיון</SxBtn>
            <SxBtn to="/demo" tone="light">לפתוח את דמו ה-CRM</SxBtn>
          </div>
        </div>
      </div>
    </section>
  )
}
