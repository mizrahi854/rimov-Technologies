import { Bell, Check } from '../../components/Icons'

/* ═════════ 3 · What a tailored system can do (Ottorize "Find out what we offer": tabs + panel) ═════════ */

export function LeadJourney() {
  return (
    <div className="jr" aria-label="מסלול ליד: טופס באתר, ליד חדש, צנרת מכירה" role="img">
      <div className="jr__node jr__form">
        <p className="jr__k">טופס באתר</p>
        <span className="jr__in">שם: דנה לוי</span>
        <span className="jr__in">טלפון: 050-0000000</span>
        <span className="jr__in jr__in--l">אתר תדמית + טופס</span>
        <span className="jr__send">שליחה</span>
      </div>
      <div className="jr__path"><i className="jr__dot" /></div>
      <div className="jr__node jr__lead">
        <p className="jr__k"><span className="jr__ping" />ליד חדש</p>
        <b>דנה לוי</b>
        <small>מקור: טופס באתר</small>
        <span className="jr__tag">משימה: לחזור היום</span>
      </div>
      <div className="jr__path"><i className="jr__dot jr__dot--2" /></div>
      <div className="jr__node jr__pipe">
        <p className="jr__k">צנרת מכירה</p>
        <div className="jr__cols">
          <span className="is-hit">חדש</span><span>בשיחה</span><span>הצעה</span><span>נסגר</span>
        </div>
      </div>
      <span className="jr__note">דוגמה · פועל כשמגדירים חיבור בין האתר למערכת</span>
    </div>
  )
}

export function PipeVisual() {
  const cols = [['דנה', 'אבי'], ['נועה', 'מיכל'], ['יוסי'], ['רון']]
  return (
    <div className="ofv ofv--pipe" role="img" aria-label="צנרת מכירה לדוגמה עם ארבעה שלבים">
      {['ליד חדש', 'בשיחה', 'הצעת מחיר', 'נסגר'].map((h, i) => (
        <div key={h} className="ofv__col"><p><span className={`dash__dot s${i}`} />{h}</p>{cols[i].map((n) => (<span key={n} className="ofv__card">{n}<i /></span>))}</div>
      ))}
    </div>
  )
}

export function TaskVisual() {
  return (
    <div className="ofv ofv--tasks" role="img" aria-label="רשימת משימות ותזכורות לדוגמה">
      {[
        ['לחזור לדנה עם הצעה', 'היום · 14:00', true],
        ['תזכורת: פגישת אפיון', 'מחר · 09:30', false],
        ['לשלוח חשבונית', 'יום ה׳', false],
      ].map(([t, d, hot]) => (
        <div key={t as string} className={`ofv__task${hot ? ' is-hot' : ''}`}>
          <span className="ofv__chk">{!hot && <Check />}</span>
          <span><b>{t}</b><small>{d}</small></span>
          {hot && <span className="ofv__bell"><Bell /></span>}
        </div>
      ))}
    </div>
  )
}
