import { useState } from 'react'
import { Check } from '../../components/Icons'

/* One sample story, shared by the wide board and the close-up tab: new lead → file → stage → quote. */
export const STAGES = ['חדש', 'בטיפול', 'הצעה נשלחה', 'נסגר'] as const
const ACTIONS = ['להעביר ל״בטיפול״', 'ליצור ולשלוח הצעת מחיר'] as const
export const ils = (n: number) => '₪' + n.toLocaleString('en-US')

export const DEALS = [
  { id: 'dana', n: 'דנה לוי', sum: 4800, stage: 0 },
  { id: 'uri', n: 'אורי בן דוד', sum: 2900, stage: 0 },
  { id: 'ron', n: 'רון אלון', sum: 7200, stage: 1 },
  { id: 'michal', n: 'מיכל שגיא', sum: 5600, stage: 2 },
  { id: 'noga', n: 'סטודיו נגה', sum: 12400, stage: 3 },
]
export const dealsAt = (step: number) => DEALS.map((d) => (d.id === 'dana' ? { ...d, stage: step } : d))

export function CustomerFile({ step, onNext }: { step: number; onNext: () => void }) {
  const log = [
    step >= 2 && { t: 'הצעת מחיר נשלחה בוואטסאפ', w: '11:05' },
    step >= 1 && { t: 'שיחה ראשונה, מעוניינת בעיצוב סלון', w: '09:40' },
    { t: 'פנייה חדשה מטופס באתר', w: '09:12' },
  ].filter(Boolean) as { t: string; w: string }[]
  return (
    <div className="cf">
      <div className="cf__h">
        <span className="cf__ava">ד</span>
        <span><b>דנה לוי</b><small>סטודיו לעיצוב פנים · <span className="en">052-000-0000</span></small></span>
        <span className={`sx-chip ${step ? 'sx-chip--live' : 'sx-chip--new'}`}>{STAGES[step]}</span>
      </div>
      <ol className="cf__stages" aria-label="שלב בתהליך">
        {STAGES.map((s, i) => <li key={s} className={i <= step ? 'is-done' : ''} aria-current={i === step ? 'step' : undefined}>{s}</li>)}
      </ol>
      <p className="cf__k">פעילות אחרונה</p>
      <ul className="cf__log" aria-live="polite">
        {log.map((l) => <li key={l.t}><span>{l.t}</span><time className="en">{l.w}</time></li>)}
      </ul>
      {step >= 2 && (
        <div className="cf__quote">
          <p><b>הצעת מחיר <span className="en">1042</span></b><span>ממתינה לאישור</span></p>
          <dl>
            <div><dt>תכנון וייעוץ לסלון</dt><dd className="en">₪1,800</dd></div>
            <div><dt>ליווי רכש והתקנה</dt><dd className="en">₪3,000</dd></div>
            <div className="cf__total"><dt>סה״כ</dt><dd className="en">₪4,800</dd></div>
          </dl>
        </div>
      )}
      {step < 2
        ? <button type="button" className="dx-btn dx-btn--block" onClick={onNext}>{ACTIONS[step]}</button>
        : <p className="dx-done"><Check />ההצעה נשלחה. תזכורת לחזור אליה ביום ה׳.</p>}
    </div>
  )
}

export function Pipeline({ step, mini }: { step: number; mini?: boolean }) {
  const deals = dealsAt(step)
  return (
    <div className={`pl${mini ? ' pl--mini' : ''}`}>
      {STAGES.map((s, i) => {
        const col = deals.filter((d) => d.stage === i)
        return (
          <div className="pl__col" key={s}>
            <p className="pl__h"><span>{s}</span><b className="en">{col.length}</b></p>
            <p className="pl__sum en">{ils(col.reduce((a, d) => a + d.sum, 0))}</p>
            {!mini && col.map((d) => (
              <div key={d.id} className={`pl__deal${d.id === 'dana' ? ' is-focus' : ''}`}><b>{d.n}</b><small className="en">{ils(d.sum)}</small></div>
            ))}
          </div>
        )
      })}
    </div>
  )
}

export function useCrmStep() {
  const [step, setStep] = useState(0)
  return { step, next: () => setStep((s) => Math.min(2, s + 1)), reset: () => setStep(0) }
}
