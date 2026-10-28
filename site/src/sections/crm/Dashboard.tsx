import { useState } from 'react'
import { Wordmark } from '../../components/Wordmark'
import { ArrowUpRight, Bell, Calendar, Check, Plus, Search } from '../../components/Icons'

/* All data below is illustrative demo content, labelled as such in the UI. */
export type Lead = { id: number; name: string; biz: string; source: string; value: string; stage: number; note: string }

const STAGES = ['ליד חדש', 'בשיחה', 'הצעת מחיר', 'נסגר']

const INITIAL: Lead[] = [
  { id: 1, name: 'דנה לוי', biz: 'סטודיו לעיצוב פנים', source: 'טופס באתר', value: '₪ 8,400', stage: 0, note: 'ביקשה הצעה לאתר תדמית + טופס לידים.' },
  { id: 2, name: 'אבי כהן', biz: 'מוסך שירות', source: 'שיחה', value: '₪ 5,200', stage: 0, note: 'רוצה דף נחיתה לקמפיין חורף.' },
  { id: 3, name: 'נועה ברק', biz: 'קליניקה', source: 'טופס באתר', value: '₪ 12,000', stage: 1, note: 'מתעניינת במערכת תורים וניהול לקוחות.' },
  { id: 4, name: 'יוסי מזרחי', biz: 'חנות כלי בית', source: 'הפניה', value: '₪ 18,500', stage: 2, note: 'חנות אונליין, כ־200 מוצרים.' },
  { id: 5, name: 'מיכל שחר', biz: 'משרד רו״ח', source: 'אימייל', value: '₪ 9,900', stage: 1, note: 'צריכים מעקב משימות לצוות.' },
  { id: 6, name: 'רון אלון', biz: 'חברת הסעות', source: 'טופס באתר', value: '₪ 7,300', stage: 3, note: 'אתר חדש עלה לאוויר.' },
]

const BARS = [
  { d: 'א׳', a: 6, b: 3 }, { d: 'ב׳', a: 8, b: 4 }, { d: 'ג׳', a: 5, b: 5 }, { d: 'ד׳', a: 9, b: 3 },
  { d: 'ה׳', a: 7, b: 6 }, { d: 'ו׳', a: 3, b: 2 },
]

type Props = { interactive?: boolean; compact?: boolean; id?: string }

export function Dashboard({ interactive = false, compact = false, id = 'dash' }: Props) {
  const [leads, setLeads] = useState(INITIAL)
  const [sel, setSel] = useState(3)
  const [tab, setTab] = useState(0)
  const [tasks, setTasks] = useState([
    { t: 'לחזור לנועה עם הצעת מחיר', due: 'היום · 14:00', done: false },
    { t: 'לשלוח לאבי סקיצה ראשונה', due: 'מחר · 10:30', done: false },
    { t: 'פגישת אפיון – יוסי', due: 'יום ה׳', done: true },
  ])
  const lead = leads.find((l) => l.id === sel) ?? leads[0]
  const advance = () => setLeads((ls) => ls.map((l) => (l.id === sel ? { ...l, stage: Math.min(3, l.stage + 1) } : l)))
  const Tag = interactive ? 'button' : 'div'
  const tabs = ['לוח בקרה', 'לידים', 'משימות', 'דוחות']

  return (
    <div className={`dash${compact ? ' dash--compact' : ''}`} role="figure" aria-label="הדגמת מערכת CRM עם נתוני דוגמה">
      <div className="dash__top">
        <div className="dash__brand"><Wordmark title={null} /><span>CRM</span></div>
        <div className="dash__tabs" role={interactive ? 'tablist' : undefined}>
          {tabs.map((t, i) =>
            interactive ? (
              <button key={t} role="tab" aria-selected={tab === i} className={tab === i ? 'is-on' : ''} onClick={() => setTab(i)} type="button">{t}</button>
            ) : (
              <span key={t} className={i === 0 ? 'is-on' : ''}>{t}</span>
            ),
          )}
        </div>
        <div className="dash__icons" aria-hidden="true"><span><Search /></span><span><Bell /></span><span className="dash__avatar">ד</span></div>
      </div>

      <div className="dash__titlebar dash__l">
        <div>
          <p className="dash__h">{tabs[tab]}</p>
          <p className="dash__sub">סקירה של תהליך המכירה <span className="demo-badge">נתוני דוגמה</span></p>
        </div>
        <div className="dash__actions">
          <span className="dash__date"><Calendar /> אוקטובר</span>
          <span className="dash__new"><Plus /> ליד חדש</span>
        </div>
      </div>

      <div className="dash__kpis">
        {[
          { k: 'לידים חדשים', v: '24', d: '+6' },
          { k: 'עסקאות פתוחות', v: '12', d: '+2' },
          { k: 'משימות להיום', v: '7', d: '3 דחופות' },
          { k: 'שיעור סגירה', v: '18%', d: '+1.4%' },
        ].map((c) => (
          <div className="dash__kpi dash__l" key={c.k}>
            <div className="dash__kpi-top"><span>{c.k}</span><span className="dash__arrow"><ArrowUpRight /></span></div>
            <div className="dash__kpi-v"><b className="en">{c.v}</b><em className="en">{c.d}</em></div>
            <span className="dash__kpi-c">לעומת החודש הקודם</span>
          </div>
        ))}
      </div>

      <div className="dash__grid">
        <div className="dash__pipe dash__l">
          <div className="dash__card-h"><b>צנרת מכירה</b><span>{leads.length} לידים</span></div>
          <div className="dash__cols">
            {STAGES.map((st, si) => (
              <div className="dash__col" key={st}>
                <p className="dash__col-h"><span className={`dash__dot s${si}`} />{st}<em className="en">{leads.filter((l) => l.stage === si).length}</em></p>
                {leads.filter((l) => l.stage === si).map((l) => (
                  <Tag
                    key={l.id}
                    className={`dash__lead${l.id === sel ? ' is-sel' : ''}`}
                    {...(interactive ? { type: 'button' as const, onClick: () => setSel(l.id), 'aria-pressed': l.id === sel } : {})}
                  >
                    <span className="dash__lead-n">{l.name}</span>
                    <span className="dash__lead-b">{l.biz}</span>
                    <span className="dash__lead-f"><i>{l.source}</i><b className="en">{l.value}</b></span>
                  </Tag>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="dash__side">
          <div className="dash__detail dash__l">
            <div className="dash__card-h"><b>כרטיס ליד</b><span className={`dash__stage s${lead.stage}`}>{STAGES[lead.stage]}</span></div>
            <div className="dash__person"><span className="dash__ava">{lead.name[0]}</span><span><b>{lead.name}</b><small>{lead.biz}</small></span></div>
            <p className="dash__note">{lead.note}</p>
            <dl className="dash__facts"><div><dt>מקור</dt><dd>{lead.source}</dd></div><div><dt>שווי משוער</dt><dd className="en">{lead.value}</dd></div></dl>
            {interactive && (
              <button type="button" className="dash__move" onClick={advance} disabled={lead.stage === 3}>
                {lead.stage === 3 ? 'העסקה נסגרה' : `העברה ל"${STAGES[lead.stage + 1]}"`}
              </button>
            )}
          </div>
          <div className="dash__tasks dash__l">
            <div className="dash__card-h"><b>משימות</b><span>{tasks.filter((t) => !t.done).length} פתוחות</span></div>
            <ul>
              {tasks.map((t, i) => (
                <li key={t.t} className={t.done ? 'is-done' : ''}>
                  {interactive ? (
                    <button type="button" className="dash__check" aria-pressed={t.done} aria-label={`סימון: ${t.t}`} onClick={() => setTasks((ts) => ts.map((x, k) => (k === i ? { ...x, done: !x.done } : x)))}>
                      {t.done && <Check />}
                    </button>
                  ) : (
                    <span className="dash__check" aria-hidden="true">{t.done && <Check />}</span>
                  )}
                  <span><b>{t.t}</b><small>{t.due}</small></span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="dash__activity dash__l">
          <div className="dash__card-h"><b>פעילות השבוע</b><span className="dash__legend"><i className="l" />לידים <i className="g" />פגישות</span></div>
          <div className="dash__bars" aria-hidden="true">
            {BARS.map((b) => (
              <div key={b.d} className="dash__bar">
                <span className="dash__bar-a" style={{ height: `${b.a * 10}%` }} />
                <span className="dash__bar-b" style={{ height: `${b.b * 10}%` }} />
                <em>{b.d}</em>
              </div>
            ))}
          </div>
        </div>
      </div>
      <span className="sr-only" id={`${id}-note`}>כל השמות, הסכומים והנתונים בהדגמה הם לדוגמה בלבד.</span>
    </div>
  )
}
