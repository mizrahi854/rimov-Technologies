import type { ServiceKey } from '../../data/home'

/*
  Small product scenes, one per service, drawn in HTML so they stay sharp and light:
  a real-looking piece of the thing we build, not an icon. Decorative (aria-hidden); the card text carries the meaning.
*/

function Site() {
  return (
    <div className="sv sv--site">
      <div className="sv-win">
        <p className="sv-bar"><i /><i /><i /><span className="sv-url en">yourbrand.co.il</span></p>
        <div className="sv-page">
          <p className="sv-nav"><b /><span /><span /><span /></p>
          <div className="sv-hero"><span className="sv-h1" /><span className="sv-h2" /><span className="sv-btn" /></div>
          <span className="sv-art" />
        </div>
      </div>
    </div>
  )
}

function Landing() {
  return (
    <div className="sv sv--landing">
      <div className="sv-lp">
        <span className="sv-h1" /><span className="sv-h2" />
        <div className="sv-form">
          <span className="sv-field">שם מלא</span>
          <span className="sv-field en">050-0000000</span>
          <span className="sv-cta">שלחו לי פרטים</span>
        </div>
      </div>
      <span className="sv-toast"><i />ליד חדש התקבל</span>
    </div>
  )
}

function Store() {
  return (
    <div className="sv sv--store">
      <div className="sv-grid">
        {[0, 1, 2].map((i) => <span key={i} className={`sv-prod sv-prod--${i}`}><i /><b /><em className="en">₪{[189, 249, 129][i]}</em></span>)}
      </div>
      <span className="sv-cart"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2.5l2.2 11h10.6L20.5 7H6.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg><b className="en">2</b></span>
    </div>
  )
}

function Crm() {
  return (
    <div className="sv sv--crm">
      <div className="sv-table">
        {[['ד', 'דנה ל.', 'חדש'], ['א', 'אורי ב.', 'בטיפול'], ['ר', 'רון א.', 'נסגר']].map(([a, n, s], i) => (
          <p key={n} className="sv-row"><i>{a}</i><b>{n}</b><em className={`st${i}`}>{s}</em></p>
        ))}
      </div>
      <div className="sv-chart">{[38, 54, 46, 70, 62, 84].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div>
    </div>
  )
}

function App() {
  return (
    <div className="sv sv--app">
      <div className="sv-phone">
        <span className="sv-notch" />
        <p className="sv-ph-t">תהליך אוטומטי</p>
        <span className="sv-node"><i />טופס נשלח</span>
        <span className="sv-link" />
        <span className="sv-node"><i />נפתח ליד</span>
        <span className="sv-link" />
        <span className="sv-node is-on"><i />הודעה ללקוח</span>
      </div>
    </div>
  )
}

function Care() {
  return (
    <div className="sv sv--care">
      <p className="sv-st"><i className="ok" /><span>גיבוי</span><em>הושלם</em></p>
      <p className="sv-st"><i className="ok" /><span>בדיקת אבטחה</span><em>תקין</em></p>
      <p className="sv-st"><i className="run" /><span>עדכון גרסה</span><em className="sv-prog"><b /></em></p>
    </div>
  )
}

export function ServiceVisual({ k }: { k: ServiceKey }) {
  const map = { site: Site, landing: Landing, store: Store, crm: Crm, app: App, care: Care }
  const C = map[k]
  return <div className="svw" aria-hidden="true"><C /></div>
}
