import { useId, useState } from 'react'

/*
  Five small demo systems for the map tabs. State is local to this page and lives in memory only:
  no request leaves the browser, even though the repo has a real contact endpoint. Every demo can reset.
*/

/* ───────── CRM ───────── */
const CRM_COLS = ['חדש', 'בטיפול', 'הצעה נשלחה'] as const
type Col = (typeof CRM_COLS)[number]
const CRM_SEED: { id: string; n: string; s: string; col: Col }[] = [
  { id: 'd', n: 'דנה לוי', s: 'טופס באתר', col: 'חדש' },
  { id: 'a', n: 'אורי בן דוד', s: 'הפניה', col: 'חדש' },
  { id: 'r', n: 'רון אלון', s: 'שיחה נכנסת', col: 'בטיפול' },
  { id: 'm', n: 'מיכל שגיא', s: 'טופס באתר', col: 'הצעה נשלחה' },
]

export function CrmDemo({ reset }: { reset: number }) {
  return <CrmInner key={reset} />
}
function CrmInner() {
  const [moved, setMoved] = useState(false)
  const cards = CRM_SEED.map((c) => (c.id === 'd' && moved ? { ...c, col: 'בטיפול' as Col } : c))
  return (
    <div className="dm dm--crm">
      <div className="dm-kan">
        {CRM_COLS.map((col) => (
          <div className="dm-kan__col" key={col}>
            <p className="dm-kan__h"><span>{col}</span><b className="en">{cards.filter((c) => c.col === col).length}</b></p>
            {cards.filter((c) => c.col === col).map((c) => (
              <div key={c.id} className={`dm-kan__card${c.id === 'd' ? ' is-focus' : ''}${c.id === 'd' && moved ? ' is-moved' : ''}`}>
                <b>{c.n}</b><small>{c.s}</small>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="dm-float dm-lead" aria-live="polite">
        <div className="dm-lead__h">
          <span className="dm-ava">ד</span>
          <span><b>דנה לוי</b><small>תיק ליד</small></span>
          <span className={`sx-chip ${moved ? 'sx-chip--live' : 'sx-chip--new'}`}>{moved ? 'בטיפול' : 'חדש'}</span>
        </div>
        <dl className="dm-lead__dl">
          <div><dt>אחראית</dt><dd>{moved ? 'מעיין' : 'טרם שויך'}</dd></div>
          <div><dt>סיכום</dt><dd>{moved ? 'שיחה ראשונה בוצעה. מבקשת הצעה לעיצוב סלון, תקציב עד ₪5,000.' : 'פנתה מהאתר לגבי עיצוב סלון.'}</dd></div>
          <div><dt>הצעד הבא</dt><dd>{moved ? 'לשלוח הצעת מחיר עד מחר' : 'לשייך אחראי ולחזור אליה'}</dd></div>
        </dl>
        <button type="button" className="dm-act" onClick={() => setMoved(true)} disabled={moved}>
          {moved ? 'הליד הועבר לבטיפול' : 'להעביר ל״בטיפול״'}
        </button>
      </div>
    </div>
  )
}

/* ───────── Site admin ───────── */
const SITE_ITEMS = [
  { id: 'p1', t: 'דירת גן ברמת השרון', k: 'פרויקט', on: true },
  { id: 'p2', t: 'משרדי הייטק בהרצליה', k: 'פרויקט', on: true },
  { id: 'p3', t: 'שיפוץ מטבח בגבעתיים', k: 'טיוטה', on: false },
]
export function SiteDemo({ reset }: { reset: number }) {
  return <SiteInner key={reset} />
}
function SiteInner() {
  const uid = useId()
  const [title, setTitle] = useState(SITE_ITEMS[0].t)
  const shown = title.trim() || 'כותרת הפרויקט'
  return (
    <div className="dm dm--site">
      <div className="dm-list">
        <p className="dm-list__h">פרויקטים <span className="en">3</span></p>
        {SITE_ITEMS.map((it, i) => (
          <div key={it.id} className={`dm-list__row${i === 0 ? ' is-on' : ''}`}>
            <i className={`dm-thumb dm-thumb--${i + 1}`} />
            <span><b>{i === 0 ? shown : it.t}</b><small>{it.on ? 'מפורסם' : 'טיוטה'}</small></span>
          </div>
        ))}
      </div>
      <div className="dm-edit">
        <label htmlFor={`${uid}-t`}>כותרת הפרויקט</label>
        <input id={`${uid}-t`} value={title} maxLength={48} onChange={(e) => setTitle(e.target.value)} />
        <div className="dm-edit__row"><span>קטגוריה</span><b>מגורים</b></div>
        <div className="dm-edit__row"><span>גלריה</span><b className="en">8</b></div>
        <div className="dm-edit__row"><span>סטטוס</span><b className="dm-pub">מפורסם</b></div>
      </div>
      <div className="dm-float dm-prev" aria-live="polite">
        <div className="dm-prev__bar"><i /><i /><i /><span className="en">yoursite.co.il/projects</span></div>
        <div className="dm-prev__img" />
        <p className="dm-prev__k">מגורים · <span className="en">2026</span></p>
        <p className="dm-prev__t">{shown}</p>
        <span className="dm-prev__more">לפרויקט המלא</span>
      </div>
    </div>
  )
}

/* ───────── Calendar ───────── */
const DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳']
const APPTS = [
  { id: 'a1', d: 0, s: 2, l: 2, who: 'יעל כהן', svc: 'פגישת ייעוץ', staff: 'נועה', time: '10:00–11:00', rem: 'נשלחה תזכורת אתמול' },
  { id: 'a2', d: 1, s: 8, l: 2, who: 'אבי מור', svc: 'טיפול המשך', staff: 'דני', time: '13:00–14:00', rem: 'תזכורת תישלח מחר ב-09:00' },
  { id: 'a3', d: 2, s: 0, l: 3, who: 'שירן לוי', svc: 'פגישה ראשונה', staff: 'נועה', time: '09:00–10:30', rem: 'אישרה הגעה' },
  { id: 'a4', d: 3, s: 6, l: 2, who: 'עומר גל', svc: 'פגישת ייעוץ', staff: 'מעיין', time: '12:00–13:00', rem: 'ממתין לאישור הגעה' },
  { id: 'a5', d: 4, s: 2, l: 3, who: 'הדס פרץ', svc: 'טיפול המשך', staff: 'דני', time: '10:00–11:30', rem: 'נשלחה תזכורת היום' },
]
export function CalendarDemo({ reset }: { reset: number }) {
  return <CalInner key={reset} />
}
function CalInner() {
  const [sel, setSel] = useState('a2')
  const a = APPTS.find((x) => x.id === sel)!
  return (
    <div className="dm dm--cal">
      <div className="dm-week" role="group" aria-label="שבוע עבודה לדוגמה">
        <div className="dm-week__hd">{DAYS.map((d) => <span key={d}>{d}</span>)}</div>
        <div className="dm-week__body">
          {DAYS.map((d, di) => (
            <div className="dm-week__day" key={d}>
              {di === 2 && <span className="dm-week__free" style={{ gridRow: '11 / span 3' }}>חלון פנוי<small className="en">14:00–15:30</small></span>}
              {APPTS.filter((x) => x.d === di).map((x) => (
                <button
                  type="button"
                  key={x.id}
                  className={`dm-appt${x.id === sel ? ' is-on' : ''}`}
                  style={{ gridRow: `${x.s + 1} / span ${x.l}` }}
                  aria-pressed={x.id === sel}
                  onClick={() => setSel(x.id)}
                >
                  <b>{x.who}</b><small className="en">{x.time.split('–')[0]}</small>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="dm-float dm-appd" aria-live="polite">
        <small>פרטי תור</small>
        <b>{a.who}</b>
        <dl>
          <div><dt>שירות</dt><dd>{a.svc}</dd></div>
          <div><dt>שעה</dt><dd>יום {DAYS[a.d]} · <span className="en">{a.time}</span></dd></div>
          <div><dt>איש צוות</dt><dd>{a.staff}</dd></div>
          <div><dt>תזכורת</dt><dd>{a.rem}</dd></div>
        </dl>
      </div>
    </div>
  )
}

/* ───────── Ops ───────── */
const FLOW = ['חדשה', 'שובצה', 'בדרך', 'הושלמה'] as const
const CALLS_SEED = [
  { id: 'c1', t: 'מזגן לא מקרר', addr: 'הרצל 12, רחובות', tech: 'אבי', st: 1 },
  { id: 'c2', t: 'דוד שמש דולף', addr: 'הגפן 4, נס ציונה', tech: '—', st: 0 },
  { id: 'c3', t: 'החלפת מסנן', addr: 'ויצמן 30, רחובות', tech: 'יוסי', st: 2 },
  { id: 'c4', t: 'בדיקה תקופתית', addr: 'הדקל 7, יבנה', tech: 'אבי', st: 3 },
]
export function OpsDemo({ reset }: { reset: number }) {
  return <OpsInner key={reset} />
}
function OpsInner() {
  const [calls, setCalls] = useState(CALLS_SEED)
  const [sel, setSel] = useState('c1')
  const c = calls.find((x) => x.id === sel)!
  const next = () => setCalls((cs) => cs.map((x) => (x.id === sel ? { ...x, st: Math.min(3, x.st + 1), tech: x.tech === '—' ? 'יוסי' : x.tech } : x)))
  return (
    <div className="dm dm--ops">
      <div className="dm-calls" role="group" aria-label="לוח קריאות שירות לדוגמה">
        {calls.map((x) => (
          <button type="button" key={x.id} className={`dm-call${x.id === sel ? ' is-on' : ''}`} aria-pressed={x.id === sel} onClick={() => setSel(x.id)}>
            <span className="dm-call__t"><b>{x.t}</b><small>{x.addr}</small></span>
            <span className={`dm-st dm-st--${x.st}`}>{FLOW[x.st]}</span>
          </button>
        ))}
      </div>
      <div className="dm-float dm-tech" aria-live="polite">
        <span className="dm-tech__k">{c.st === 0 ? 'ממתינה לשיבוץ' : `שובץ לטכנאי: ${c.tech}`}</span>
        <b>{c.t}</b>
        <small>{c.addr}</small>
        <ol className="dm-flow">
          {FLOW.map((f, i) => <li key={f} className={i <= c.st ? 'is-done' : ''}>{f}</li>)}
        </ol>
        <button type="button" className="dm-act" onClick={next} disabled={c.st === 3}>
          {c.st === 3 ? 'הקריאה הושלמה' : `להעביר ל״${FLOW[c.st + 1]}״`}
        </button>
      </div>
    </div>
  )
}

/* ───────── Quotes & billing ───────── */
const Q_FILTERS = ['הכל', 'ממתינה לחתימה', 'נחתמה', 'שולמה'] as const
const QUOTES = [
  { id: 'q1', n: 'סטודיו נגה', sum: 12400, paid: 4000, st: 'נחתמה' },
  { id: 'q2', n: 'משפחת אברהם', sum: 6800, paid: 0, st: 'ממתינה לחתימה' },
  { id: 'q3', n: 'קפה הגפן', sum: 3900, paid: 3900, st: 'שולמה' },
  { id: 'q4', n: 'גל שיווק', sum: 9200, paid: 0, st: 'ממתינה לחתימה' },
  { id: 'q5', n: 'אדריכלות ברק', sum: 15600, paid: 6000, st: 'נחתמה' },
]
const ils = (n: number) => '₪' + n.toLocaleString('en-US')
export function QuotesDemo({ reset }: { reset: number }) {
  return <QuotesInner key={reset} />
}
function QuotesInner() {
  const [f, setF] = useState<(typeof Q_FILTERS)[number]>('הכל')
  const [sel, setSel] = useState('q1')
  const list = QUOTES.filter((q) => f === 'הכל' || q.st === f)
  const q = QUOTES.find((x) => x.id === sel)!
  const pct = Math.round((q.paid / q.sum) * 100)
  return (
    <div className="dm dm--quotes">
      <div className="dm-quotes">
        <div className="dm-filters" role="group" aria-label="סינון הצעות לפי סטטוס">
          {Q_FILTERS.map((x) => (
            <button type="button" key={x} className={f === x ? 'is-on' : ''} aria-pressed={f === x} onClick={() => setF(x)}>{x}</button>
          ))}
        </div>
        <div className="dm-qlist" aria-live="polite">
          {list.map((x) => (
            <button type="button" key={x.id} className={`dm-q${x.id === sel ? ' is-on' : ''}`} aria-pressed={x.id === sel} onClick={() => setSel(x.id)}>
              <b>{x.n}</b><span className="en">{ils(x.sum)}</span><em data-st={x.st}>{x.st}</em>
            </button>
          ))}
          {!list.length && <p className="dm-empty">אין הצעות בסטטוס הזה</p>}
        </div>
      </div>
      <div className="dm-float dm-pay" aria-live="polite">
        <small>{q.n}</small>
        <b className="en">{ils(q.sum)}</b>
        <div className="dm-pay__bar"><i style={{ width: `${pct}%` }} /></div>
        <dl>
          <div><dt>שולם</dt><dd className="en">{ils(q.paid)}</dd></div>
          <div><dt>יתרה</dt><dd className="en">{ils(q.sum - q.paid)}</dd></div>
        </dl>
        <span className="dm-pay__st">{q.st === 'ממתינה לחתימה' ? 'מקדמה תיפתח אחרי חתימה' : q.paid >= q.sum ? 'שולם במלואו' : 'מקדמה התקבלה'}</span>
      </div>
    </div>
  )
}
