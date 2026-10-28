const REASONS = [
  { n: '01', t: 'עיצוב שמייצר רושם', d: 'כל אתר מתחיל מהמותג שלכם: טיפוגרפיה, צבע ותנועה שנבחרים בכוונה, כדי שהעסק ייראה כמו שהוא באמת.' },
  { n: '02', t: 'טכנולוגיה שמתאימה לעסק', d: 'לא כל עסק צריך את אותו הכלי. בוחרים פתרון לפי מה שתצטרכו לנהל, לעדכן ולהרחיב בהמשך.' },
  { n: '03', t: 'חוויה שעובדת בכל מסך', d: 'בנייד, בטאבלט ובמחשב: המבנה מותאם לכל מסך, כדי שהלקוחות ימצאו מה שהם מחפשים בקלות.' },
]

export function Reasons() {
  return (
    <section className="reasons section" aria-labelledby="reasons-title">
      <div className="wrap">
        <div className="reasons__head">
          <span className="eyebrow" data-rv="text">Why RIMOV</span>
          <h2 className="h-2" id="reasons-title" data-scramble>למה לעבוד איתנו</h2>
        </div>
        <ol className="reasons__list" data-rv-group>
          {REASONS.map((r) => (
            <li key={r.n} className="reasons__row" data-rv="item">
              <span className="reasons__n en">{r.n}</span>
              <h3 className="reasons__t">{r.t}</h3>
              <p className="reasons__d">{r.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
