import { useState } from 'react'
import { Bell, Calendar, Chart, Form, Layers, Search, Users } from '../../components/Icons'
import { NewLeadCard } from './LeadCard'
import '../../styles/robot.css'
import { CustomerFile, ils, Pipeline, useCrmStep } from './crm'

const NAV = [
  { t: 'ראשי', i: <Layers /> }, { t: 'לידים', i: <Form /> }, { t: 'לקוחות', i: <Users /> },
  { t: 'יומן', i: <Calendar /> }, { t: 'דוחות', i: <Chart /> },
]
const GOAL = 60000
const CLOSED = 41200

/** The sales CRM (coral dashboard): quarterly target, hot leads, today's agenda, pipeline and the customer file. */
export function CrmApp() {
  const { step, next } = useCrmStep()
  const [open, setOpen] = useState(false)
  const pct = Math.round((CLOSED / GOAL) * 100)
  const agenda = [
    { w: '10:00', t: 'שיחת המשך', who: 'רון אלון' },
    { w: '12:30', t: 'פגישת היכרות', who: 'אורי בן דוד' },
    { w: '15:00', t: 'הצגת הצעה', who: 'מיכל שגיא' },
  ]

  return (
    <div className="cb__app">
      <aside className="cb__side" aria-hidden="true">
        <span className="cb__logo">R</span>
        {NAV.map((n, i) => <span key={n.t} className={i === 1 ? 'is-on' : ''}>{n.i}<small>{n.t}</small></span>)}
      </aside>

      <div className="cb__main">
        <div className="cb__bar">
          <b>לידים ומכירות</b>
          <span className="cb__search" aria-hidden="true"><Search />חיפוש לקוח</span>
          <span className="cb__bell" aria-hidden="true"><Bell /><i /></span>
        </div>

        <div className="cb__grid">
          <div className="cb-card cb-goal">
            <p className="cb-card__k">יעד רבעוני</p>
            <p className="cb-goal__n en">{ils(CLOSED)}</p>
            <p className="cb-goal__of">מתוך <span className="en">{ils(GOAL)}</span> · <span className="en">{pct}%</span></p>
            <div className="cb-goal__bar" role="img" aria-label={`${pct} אחוז מהיעד הרבעוני`}><i style={{ width: `${pct}%` }} /></div>
            <p className="cb-goal__pipe">בצינור, עוד לא נסגר: <b className="en">{ils(4800 + 2900 + 7200 + 5600)}</b></p>
          </div>

          <div className="cb-card cb-hot">
            <p className="cb-card__k">לידים חמים <span className="en">3</span></p>
            <button type="button" className={`cb-slot${open ? ' is-open' : ''}`} aria-expanded={open} aria-controls="cb-file" onClick={() => setOpen(true)}>
              <NewLeadCard />
              <span className="sr-only">פתיחת תיק הלקוח</span>
            </button>
            <ul className="cb-hot__list">
              <li><span>אורי בן דוד</span><small>הפניה · אתמול</small></li>
              <li><span>רון אלון</span><small>שיחה נכנסת · יום א׳</small></li>
            </ul>
          </div>

          <div className="cb-card cb-agenda">
            <p className="cb-card__k">היום ביומן</p>
            <ul aria-live="polite">
              {step >= 2 && <li className="is-new"><time className="en">יום ה׳</time><span><b>לחזור לדנה לוי</b><small>מעקב אחרי הצעה <span className="en">1042</span></small></span></li>}
              {agenda.map((a) => <li key={a.w}><time className="en">{a.w}</time><span><b>{a.t}</b><small>{a.who}</small></span></li>)}
            </ul>
          </div>

          <div className="cb-card cb-file" id="cb-file">
            {open
              ? <CustomerFile step={step} onNext={next} />
              : (
                <div className="cb-file__empty">
                  <span className="cf__ava">ד</span>
                  <b>תיק לקוח</b>
                  <p>לחצו על הליד החדש כדי לראות מה קרה איתו ומה הצעד הבא.</p>
                  <button type="button" className="dx-btn" onClick={() => setOpen(true)}>לפתוח את התיק של דנה</button>
                </div>
              )}
          </div>

          <div className="cb-card cb-pipe">
            <p className="cb-card__k">צינור מכירות</p>
            <Pipeline step={step} />
          </div>
        </div>
      </div>
    </div>
  )
}
