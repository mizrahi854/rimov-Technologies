import { useId, useState } from 'react'
import { Check } from '../../components/Icons'
import { CustomerFile, ils, Pipeline, useCrmStep } from './crm'
import { TLink } from '../../components/Transition'

/*
  Demos for the map tabs. State is local and lives in memory only: no request leaves the browser,
  even though the repo has a real contact endpoint. `reset` remounts a demo to its seed state.
*/

/* ───────── CRM: close-up of the board above ───────── */
export function CrmDemo({ reset }: { reset: number }) {
  return <CrmInner key={reset} />
}
function CrmInner() {
  const { step, next } = useCrmStep()
  return (
    <div className="dx dx--crm">
      <CustomerFile step={step} onNext={next} />
      <Pipeline step={step} mini />
      <TLink className="dx-wide" to="#crm">לתצוגה הרחבה של מסך המכירות</TLink>
    </div>
  )
}

/* ───────── Site admin ───────── */
const IMAGES = [
  { src: '/media/work/tkhelet-1-sm.webp', t: 'תמונה 1' },
  { src: '/media/work/tkhelet-2-sm.webp', t: 'תמונה 2' },
  { src: '/media/work/malachim-1-sm.webp', t: 'תמונה 3' },
]
const SECTIONS = [
  { id: 'top', name: 'ראש העמוד', title: 'סטודיו נגה, עיצוב פנים', text: 'מתכננים בתים שנוח לחיות בהם.', img: 0 },
  { id: 'proj', name: 'פרויקט אחרון', title: 'דירת גן ברמת השרון', text: 'סלון פתוח למרפסת, עץ טבעי ואבן.', img: 1 },
  { id: 'serv', name: 'שירותים', title: 'מה אנחנו עושים', text: 'תכנון, ליווי רכש ופיקוח על הביצוע.', img: 2 },
]
export function SiteDemo({ reset }: { reset: number }) {
  return <SiteInner key={reset} />
}
function SiteInner() {
  const uid = useId()
  const [secs, setSecs] = useState(SECTIONS)
  const [sel, setSel] = useState('proj')
  const [saved, setSaved] = useState(true)
  const s = secs.find((x) => x.id === sel)!
  const edit = (patch: Partial<typeof s>) => { setSecs((a) => a.map((x) => (x.id === sel ? { ...x, ...patch } : x))); setSaved(false) }
  return (
    <div className="dx dx--site">
      <div className="dx-seg" role="group" aria-label="בחירת אזור בעמוד">
        {secs.map((x) => <button type="button" key={x.id} aria-pressed={x.id === sel} onClick={() => setSel(x.id)}>{x.name}</button>)}
      </div>
      <div className="dx-form">
        <label htmlFor={`${uid}-t`}>כותרת</label>
        <input id={`${uid}-t`} value={s.title} maxLength={40} onChange={(e) => edit({ title: e.target.value })} />
        <label htmlFor={`${uid}-x`}>טקסט</label>
        <textarea id={`${uid}-x`} value={s.text} maxLength={90} rows={3} onChange={(e) => edit({ text: e.target.value })} />
        <span className="dx-form__k">תמונה</span>
        <div className="dx-imgs">
          {IMAGES.map((im, i) => (
            <button type="button" key={im.src} aria-pressed={s.img === i} aria-label={`בחירת ${im.t}`} onClick={() => edit({ img: i })}><img src={im.src} alt="" loading="lazy" /></button>
          ))}
        </div>
        <button type="button" className="dx-btn dx-btn--block" disabled={saved} onClick={() => setSaved(true)}>{saved ? 'מפורסם באתר הדמו' : 'לפרסם את השינוי'}</button>
      </div>
      <figure className="dx-prev" aria-live="polite">
        <figcaption><span>תצוגה מקדימה</span><em data-on={saved}>{saved ? 'מפורסם' : 'טיוטה'}</em></figcaption>
        <img src={IMAGES[s.img].src} alt="" loading="lazy" />
        <p className="dx-prev__t">{s.title.trim() || 'כותרת'}</p>
        <p className="dx-prev__x">{s.text}</p>
      </figure>
    </div>
  )
}

/* ───────── Appointments: client phone → business calendar ───────── */
const DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳']
const APPTS = [
  { d: 0, s: 2, l: 2, who: 'יעל כהן' },
  { d: 1, s: 8, l: 2, who: 'אבי מור' },
  { d: 2, s: 0, l: 3, who: 'שירן לוי' },
  { d: 3, s: 6, l: 2, who: 'עומר גל' },
  { d: 4, s: 2, l: 3, who: 'הדס פרץ' },
]
const SERVICES = [{ n: 'פגישת ייעוץ', l: 2 }, { n: 'טיפול המשך', l: 2 }, { n: 'פגישה ראשונה', l: 3 }]
const SLOTS = [{ t: '11:00', s: 4 }, { t: '12:30', s: 7 }, { t: '14:00', s: 10 }]
export function CalendarDemo({ reset }: { reset: number }) {
  return <CalInner key={reset} />
}
function CalInner() {
  const [svc, setSvc] = useState(0)
  const [slot, setSlot] = useState(0)
  const [booked, setBooked] = useState(false)
  const b = { d: 2, s: SLOTS[slot].s, l: SERVICES[svc].l, who: 'נועם ברק' }
  const all = [...APPTS.map((a) => ({ ...a, fresh: false })), ...(booked ? [{ ...b, fresh: true }] : [])]
  return (
    <div className="dx dx--cal">
      <div className="dx-phone">
        <p className="dx-phone__h">קביעת תור</p>
        {booked ? (
          <div className="dx-phone__ok" role="status">
            <span><Check /></span>
            <b>התור אושר</b>
            <p>{SERVICES[svc].n}<br />יום ג׳ · <span className="en">{SLOTS[slot].t}</span></p>
            <button type="button" className="dx-reset" onClick={() => setBooked(false)}>לשנות</button>
          </div>
        ) : (
          <>
            <span className="dx-form__k">שירות</span>
            <div className="dx-stack" role="group" aria-label="בחירת שירות">
              {SERVICES.map((x, i) => <button type="button" key={x.n} aria-pressed={i === svc} onClick={() => setSvc(i)}>{x.n}</button>)}
            </div>
            <span className="dx-form__k">שעה · יום ג׳</span>
            <div className="dx-times" role="group" aria-label="בחירת שעה">
              {SLOTS.map((x, i) => <button type="button" key={x.t} className="en" aria-pressed={i === slot} onClick={() => setSlot(i)}>{x.t}</button>)}
            </div>
            <button type="button" className="dx-btn dx-btn--block" onClick={() => setBooked(true)}>לאשר תור</button>
          </>
        )}
      </div>
      <div className="dx-week">
        <p className="dx-week__cap">היומן של העסק</p>
        <div className="dx-week__hd">{DAYS.map((d) => <span key={d}>{d}</span>)}</div>
        <div className="dx-week__body" aria-live="polite">
          {DAYS.map((d, di) => (
            <ul className="dx-week__day" key={d} aria-label={`יום ${d}`}>
              {!booked && di === 2 && <li className="dx-week__ghost" style={{ gridRow: `${b.s + 1} / span ${b.l}` }}><span className="en">{SLOTS[slot].t}</span></li>}
              {all.filter((a) => a.d === di).map((a) => (
                <li key={a.who} className={a.fresh ? 'is-new' : ''} style={{ gridRow: `${a.s + 1} / span ${a.l}` }}><b>{a.who}</b></li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ───────── Team & field ops ───────── */
const TEAM = ['אבי', 'יוסי', 'רוני']
const FLOW = ['חדשה', 'שובצה', 'יצא', 'הגיע', 'סיים'] as const
const NEXT = ['', 'לסמן יציאה', 'לסמן הגעה', 'לסמן סיום']
type Job = { id: string; t: string; addr: string; tech: string; st: number }
const JOBS: Job[] = [
  { id: 'c3', t: 'החלפת מסנן', addr: 'ויצמן 30, רחובות', tech: 'יוסי', st: 3 },
  { id: 'c1', t: 'מזגן לא מקרר', addr: 'הרצל 12, רחובות', tech: 'אבי', st: 2 },
  { id: 'c4', t: 'בדיקה תקופתית', addr: 'הדקל 7, יבנה', tech: 'רוני', st: 4 },
]
const NEW_JOB: Job = { id: 'new', t: 'התקנה · משפחת אברהם', addr: 'הגפן 4, נס ציונה', tech: '', st: 0 }
export function OpsDemo({ reset }: { reset: number }) {
  return <OpsInner key={reset} />
}
function OpsInner() {
  const [jobs, setJobs] = useState(JOBS)
  const [sel, setSel] = useState('c1')
  const j = jobs.find((x) => x.id === sel)!
  const patch = (p: Partial<Job>) => setJobs((a) => a.map((x) => (x.id === sel ? { ...x, ...p } : x)))
  const has = jobs.some((x) => x.id === 'new')
  return (
    <div className="dx dx--ops">
      <div className="dx-jobs">
        <button type="button" className="dx-add" disabled={has} onClick={() => { setJobs((a) => [NEW_JOB, ...a]); setSel('new') }}>{has ? 'המשימה נפתחה' : '+ לפתוח משימה חדשה'}</button>
        <div role="group" aria-label="משימות צוות לדוגמה">
          {jobs.map((x) => (
            <button type="button" key={x.id} className="dx-job" aria-pressed={x.id === sel} onClick={() => setSel(x.id)}>
              <span><b>{x.t}</b><small>{x.tech || 'ללא אחראי'} · {x.addr}</small></span>
              <em data-st={x.st}>{FLOW[x.st]}</em>
            </button>
          ))}
        </div>
      </div>
      <div className="dx-detail" aria-live="polite">
        <p className="dx-detail__t">{j.t}</p>
        <p className="dx-detail__a">{j.addr}</p>
        <ol className="cf__stages" aria-label="סטטוס המשימה">
          {FLOW.map((f, i) => <li key={f} className={i <= j.st ? 'is-done' : ''} aria-current={i === j.st ? 'step' : undefined}>{f}</li>)}
        </ol>
        <span className="dx-form__k">{j.st === 0 ? 'למי לשבץ?' : 'אחראי'}</span>
        <div className="dx-times" role="group" aria-label="שיבוץ לאיש צוות">
          {TEAM.map((m) => <button type="button" key={m} aria-pressed={j.tech === m} disabled={j.st > 1} onClick={() => patch({ tech: m, st: 1 })}>{m}</button>)}
        </div>
        {j.st >= 1 && j.st < 4 && <button type="button" className="dx-btn dx-btn--block" onClick={() => patch({ st: j.st + 1 })}>{NEXT[j.st]}</button>}
        {j.st === 4 && <p className="dx-done"><Check />המשימה הושלמה ותועדה בתיק.</p>}
      </div>
    </div>
  )
}

/* ───────── Billing: table and chart read the same rows ───────── */
const BILLS = [
  { id: 'b1', n: 'גל שיווק', sum: 3480, paid: false },
  { id: 'b2', n: 'סטודיו נגה', sum: 8400, paid: false },
  { id: 'b3', n: 'קפה הגפן', sum: 3900, paid: true },
  { id: 'b4', n: 'אדריכלות ברק', sum: 6000, paid: true },
  { id: 'b5', n: 'משפחת אברהם', sum: 2200, paid: false },
]
const BILL_FILTERS = ['הכל', 'ממתין', 'שולם'] as const
export function BillingDemo({ reset }: { reset: number }) {
  return <BillInner key={reset} />
}
function BillInner() {
  const [rows, setRows] = useState(BILLS)
  const [f, setF] = useState<(typeof BILL_FILTERS)[number]>('הכל')
  const open = rows.filter((r) => !r.paid).reduce((a, r) => a + r.sum, 0)
  const paid = rows.filter((r) => r.paid).reduce((a, r) => a + r.sum, 0)
  const max = open + paid
  const list = rows.filter((r) => f === 'הכל' || r.paid === (f === 'שולם'))
  return (
    <div className="dx dx--bill">
      <div className="dx-bars" aria-live="polite">
        {[{ k: 'יתרה פתוחה', v: open, c: 'open' }, { k: 'שולם', v: paid, c: 'paid' }].map((b) => (
          <div key={b.c} className="dx-bars__row">
            <span>{b.k}</span>
            <i className={`dx-bars__b dx-bars__b--${b.c}`}><i style={{ transform: `scaleX(${b.v / max})` }} /></i>
            <b className="en">{ils(b.v)}</b>
          </div>
        ))}
      </div>
      <div className="dx-seg" role="group" aria-label="סינון לפי סטטוס">
        {BILL_FILTERS.map((x) => <button type="button" key={x} aria-pressed={f === x} onClick={() => setF(x)}>{x}</button>)}
      </div>
      <table className="dx-table">
        <thead><tr><th scope="col">לקוח</th><th scope="col">סכום</th><th scope="col">סטטוס</th><th scope="col"><span className="sr-only">פעולה</span></th></tr></thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id}>
              <th scope="row">{r.n}</th>
              <td className="en">{ils(r.sum)}</td>
              <td><em data-paid={r.paid}>{r.paid ? 'שולם' : 'ממתין'}</em></td>
              <td>{!r.paid && <button type="button" onClick={() => setRows((a) => a.map((x) => (x.id === r.id ? { ...x, paid: true } : x)))}>לרשום תשלום</button>}</td>
            </tr>
          ))}
          {!list.length && <tr><td colSpan={4} className="dx-empty">אין רשומות בסטטוס הזה</td></tr>}
        </tbody>
      </table>
    </div>
  )
}
