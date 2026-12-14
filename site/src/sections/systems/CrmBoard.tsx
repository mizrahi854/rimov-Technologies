import { useState } from 'react'
import { Bell, Calendar, Chart, Form, Layers, Search, Users } from '../../components/Icons'
import { DemoTag, SxBtn, SxTitle } from './bits'
import { NewLeadCard } from './LeadCard'
import { CustomerFile, ils, Pipeline, useCrmStep } from './crm'

const NAV = [
  { t: 'ראשי', i: <Layers /> }, { t: 'לידים', i: <Form /> }, { t: 'לקוחות', i: <Users /> },
  { t: 'יומן', i: <Calendar /> }, { t: 'דוחות', i: <Chart /> },
]
const GOAL = 60000
const CLOSED = 41200

export function CrmBoard() {
  const { step, next, reset } = useCrmStep()
  const [open, setOpen] = useState(false)
  const pct = Math.round((CLOSED / GOAL) * 100)

  return (
    <section className="cb" id="crm" aria-labelledby="cb-title">
      <div className="sx-wrap">
        <div className="sx-split cb__head">
          <SxTitle id="cb-title" light="מליד חדש" bold="להצעת מחיר" />
          <p className="sx-body">
            <b>מה זה פותר:</b> פניות שמתפזרות בין וואטסאפ, טלפון ופתקים. כאן כל ליד נפתח עם תיק, שלב ופעולה הבאה.
            פתחו את דנה לוי וקדמו אותה עד להצעה.
          </p>
        </div>

        <div className="cb__app">
          <aside className="cb__side" aria-hidden="true">
            <span className="cb__logo">R</span>
            {NAV.map((n, i) => <span key={n.t} className={i === 1 ? 'is-on' : ''}>{n.i}<small>{n.t}</small></span>)}
          </aside>

          <div className="cb__main">
            <div className="cb__bar">
              <b>לידים ומכירות</b>
              <span className="cb__search" aria-hidden="true"><Search />חיפוש לקוח</span>
              <span className="cb__bell" aria-hidden="true"><Bell /></span>
              <DemoTag>מערכת דמו · נתוני דוגמה</DemoTag>
              <button type="button" className="dx-reset" onClick={() => { reset(); setOpen(false) }}>איפוס</button>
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
                <p className="cb-card__k">לידים חמים</p>
                <button type="button" className={`cb-slot${open ? ' is-open' : ''}`} data-lead-slot aria-expanded={open} aria-controls="cb-file" onClick={() => setOpen(true)}>
                  <NewLeadCard />
                  <span className="sr-only">פתיחת תיק הלקוח</span>
                </button>
                <ul className="cb-hot__list">
                  <li><span>אורי בן דוד</span><small>הפניה · אתמול</small></li>
                  <li><span>רון אלון</span><small>שיחה נכנסת · יום א׳</small></li>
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

        <div className="cb__cta">
          <p>כל שלב, שדה וסטטוס מותאמים לדרך שבה אתם מוכרים.</p>
          <SxBtn to="#contact">לאפיין CRM לעסק שלי</SxBtn>
        </div>
      </div>
    </section>
  )
}
