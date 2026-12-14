import { useEffect, useId, useState } from 'react'
import { Check } from '../../components/Icons'
import { ils } from './crm'

/*
  Category demos. State is local and in memory only: no request leaves the browser.
  Each one has its own interface (calendar, project board, ledger, editor), one action and a visible result.
*/

/* ───────── Appointments: free slot → approve → calendar + occupancy ───────── */
const DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳']
const ROWS = 14 // 09:00–16:00 in half hours
const at = (s: number) => { const m = 540 + s * 30; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${m % 60 ? '30' : '00'}` }
type Appt = { d: number; s: number; l: number; who: string; svc: string; fresh?: boolean }
const BOOKED: Appt[] = [
  { d: 0, s: 0, l: 2, who: 'יעל כהן', svc: 'פגישת ייעוץ' }, { d: 0, s: 3, l: 3, who: 'עדי שמש', svc: 'פגישה ראשונה' }, { d: 0, s: 8, l: 2, who: 'רועי ניר', svc: 'טיפול המשך' }, { d: 0, s: 11, l: 2, who: 'ליאת פז', svc: 'פגישת ייעוץ' },
  { d: 1, s: 0, l: 3, who: 'אבי מור', svc: 'טיפול המשך' }, { d: 1, s: 7, l: 2, who: 'נטע גל', svc: 'פגישת ייעוץ' }, { d: 1, s: 10, l: 3, who: 'גיל רון', svc: 'פגישה ראשונה' },
  { d: 2, s: 0, l: 3, who: 'שירן לוי', svc: 'פגישה ראשונה' }, { d: 2, s: 4, l: 2, who: 'דור אשכנזי', svc: 'טיפול המשך' }, { d: 2, s: 7, l: 2, who: 'מור דהן', svc: 'פגישת ייעוץ' },
  { d: 3, s: 1, l: 2, who: 'עומר גל', svc: 'פגישת ייעוץ' }, { d: 3, s: 5, l: 3, who: 'מאיה רז', svc: 'פגישה ראשונה' }, { d: 3, s: 10, l: 2, who: 'יונתן בר', svc: 'טיפול המשך' },
  { d: 4, s: 0, l: 3, who: 'הדס פרץ', svc: 'טיפול המשך' }, { d: 4, s: 4, l: 2, who: 'אלון שגב', svc: 'פגישת ייעוץ' },
]
const FREE = [{ id: 'f1', d: 1, s: 4 }, { id: 'f2', d: 2, s: 10 }, { id: 'f3', d: 4, s: 8 }]
const SERVICES = ['פגישת ייעוץ', 'טיפול המשך']
const occ = (list: Appt[]) => Math.round((list.reduce((a, x) => a + x.l, 0) / (DAYS.length * ROWS)) * 100)

export function CalendarDemo() {
  const [sel, setSel] = useState<string | null>(null)
  const [svc, setSvc] = useState(0)
  const [done, setDone] = useState<Appt | null>(null)
  const slot = FREE.find((f) => f.id === sel)
  const list = done ? [...BOOKED, done] : BOOKED
  const before = occ(BOOKED), now = occ(list)
  return (
    <div className="dx dx--cal">
      <div className="g-card cal">
        <div className="cal__top">
          <b>השבוע · <span className="en">16–20.11</span></b>
          <span className="cal__occ" aria-live="polite">
            <span>תפוסה</span><b className="en">{now}%</b>
            <i className="cal__bar"><i style={{ transform: `scaleX(${now / 100})` }} /></i>
            {done && <small className="en">+{now - before}%</small>}
          </span>
        </div>
        <div className="cal__hd"><span aria-hidden="true" />{DAYS.map((d) => <span key={d}>{d}</span>)}</div>
        <div className="cal__body">
          <ol className="cal__hours" aria-hidden="true">{Array.from({ length: ROWS / 2 }, (_, i) => <li key={i} className="en">{at(i * 2)}</li>)}</ol>
          {DAYS.map((d, di) => (
            <ul className="cal__day" key={d} aria-label={`יום ${d}`}>
              {list.filter((a) => a.d === di).map((a) => (
                <li key={a.who} className={a.fresh ? 'is-new' : ''} style={{ gridRow: `${a.s + 1} / span ${a.l}` }}><b>{a.who}</b><small className="en">{at(a.s)}</small></li>
              ))}
              {!done && FREE.filter((f) => f.d === di).map((f) => (
                <li key={f.id} className="cal__free" style={{ gridRow: `${f.s + 1} / span 2` }}>
                  <button type="button" aria-pressed={sel === f.id} onClick={() => setSel(f.id)}>פנוי <span className="en">{at(f.s)}</span></button>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <div className="g-pop cal-book" aria-live="polite">
        {done ? (
          <div className="dx-ok">
            <span><Check /></span>
            <b>התור אושר ונכנס ליומן</b>
            <p>{done.who} · {done.svc}<br />יום {DAYS[done.d]} · <span className="en">{at(done.s)}–{at(done.s + 2)}</span></p>
          </div>
        ) : slot ? (
          <>
            <p className="dx-k">בקשת תור חדשה</p>
            <b className="cal-book__who">נועם ברק</b>
            <p className="cal-book__when">יום {DAYS[slot.d]} · <span className="en">{at(slot.s)}–{at(slot.s + 2)}</span></p>
            <span className="dx-k">שירות</span>
            <div className="dx-seg" role="group" aria-label="בחירת שירות">
              {SERVICES.map((s, i) => <button type="button" key={s} aria-pressed={svc === i} onClick={() => setSvc(i)}>{s}</button>)}
            </div>
            <button type="button" className="dx-btn dx-btn--block" onClick={() => setDone({ d: slot.d, s: slot.s, l: 2, who: 'נועם ברק', svc: SERVICES[svc], fresh: true })}>לאשר את התור</button>
          </>
        ) : (
          <div className="dx-hint">
            <b>בחרו חלון פנוי ביומן</b>
            <p>החלונות המקווקווים פנויים השבוע. בחירה פותחת בקשת תור.</p>
          </div>
        )}
      </div>
    </div>
  )
}

/* ───────── Projects & team: assign → timer → done → progress ───────── */
const TEAM = [{ id: 'avi', n: 'אבי כהן', r: 'נגר' }, { id: 'yossi', n: 'יוסי לוי', r: 'חשמלאי' }, { id: 'roni', n: 'רוני דיין', r: 'אינסטלטור' }]
type Task = { id: string; t: string; who: string | null; st: 0 | 1 | 2; h: number }
const TASKS: Task[] = [
  { id: 't1', t: 'פירוק המטבח הישן', who: 'avi', st: 2, h: 6 },
  { id: 't2', t: 'הכנת נקודות חשמל', who: 'yossi', st: 2, h: 4 },
  { id: 't3', t: 'אינסטלציה לכיור', who: 'roni', st: 1, h: 3 },
  { id: 't4', t: 'התקנת ארונות', who: null, st: 0, h: 8 },
  { id: 't5', t: 'הרכבת משטח עבודה', who: null, st: 0, h: 3 },
]
const ST = ['לביצוע', 'בעבודה', 'בוצע']
const clock = (s: number) => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

export function OpsDemo() {
  const [tasks, setTasks] = useState(TASKS)
  const [sel, setSel] = useState('t4')
  const [run, setRun] = useState(false)
  const [secs, setSecs] = useState(0)
  useEffect(() => {
    if (!run) return
    const id = window.setInterval(() => setSecs((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [run])
  const k = tasks.find((x) => x.id === sel)!
  const patch = (p: Partial<Task>) => setTasks((a) => a.map((x) => (x.id === sel ? { ...x, ...p } : x)))
  const total = tasks.reduce((a, x) => a + x.h, 0)
  const doneH = tasks.filter((x) => x.st === 2).reduce((a, x) => a + x.h, 0)
  const pct = Math.round((doneH / total) * 100)
  const C = 2 * Math.PI * 40
  return (
    <div className="dx dx--ops">
      <div className="g-card pj">
        <div className="pj__gauge">
          <svg viewBox="0 0 100 100" role="img" aria-label={`התקדמות הפרויקט ${pct} אחוז`}>
            <circle cx="50" cy="50" r="40" className="pj__track" />
            <circle cx="50" cy="50" r="40" className="pj__val" strokeDasharray={`${(pct / 100) * C} ${C}`} />
          </svg>
          <span><b className="en">{pct}%</b><small>הושלם</small></span>
        </div>
        <p className="pj__name"><b>שיפוץ מטבח</b><small>משפחת אברהם · נס ציונה</small></p>
        <p className="pj__hrs"><span className="en">{doneH}</span> מתוך <span className="en">{total}</span> שעות עבודה</p>
        <p className="dx-k">צוות</p>
        <ul className="pj__team">
          {TEAM.map((m) => {
            const open = tasks.filter((x) => x.who === m.id && x.st < 2).length
            return <li key={m.id}><i>{m.n[0]}</i><span><b>{m.n}</b><small>{m.r}</small></span><em className={open ? 'is-busy' : ''}>{open ? `${open} פתוחות` : 'פנוי'}</em></li>
          })}
        </ul>
      </div>
      <div className="g-card pj-tasks">
        <p className="dx-k">משימות</p>
        <div role="group" aria-label="משימות הפרויקט">
          {tasks.map((x) => (
            <button type="button" key={x.id} className="pj-task" aria-pressed={x.id === sel} onClick={() => setSel(x.id)}>
              <span><b>{x.t}</b><small>{x.who ? TEAM.find((m) => m.id === x.who)!.n : 'ללא אחראי'} · <span className="en">{x.h}</span> ש׳</small></span>
              <em data-st={x.st}>{ST[x.st]}</em>
            </button>
          ))}
        </div>
      </div>
      <div className="g-pop pj-do" aria-live="polite">
        <p className="dx-k">{ST[k.st]}</p>
        <b className="pj-do__t">{k.t}</b>
        {k.st === 0 && (
          <>
            <span className="dx-k">לשבץ את</span>
            <div className="dx-seg" role="group" aria-label="שיבוץ לאיש צוות">
              {TEAM.map((m) => <button type="button" key={m.id} aria-pressed={k.who === m.id} onClick={() => patch({ who: m.id })}>{m.n.split(' ')[0]}</button>)}
            </div>
            <button type="button" className="dx-btn dx-btn--block" disabled={!k.who} onClick={() => { patch({ st: 1 }); setSecs(0); setRun(true) }}>{k.who ? 'להתחיל ולהפעיל טיימר' : 'בחרו איש צוות'}</button>
          </>
        )}
        {k.st === 1 && (
          <>
            <p className="pj-do__clock en" aria-label="זמן עבודה">{clock(secs)}</p>
            <button type="button" className="dx-btn dx-btn--block" onClick={() => { patch({ st: 2 }); setRun(false) }}>לסמן כבוצע</button>
          </>
        )}
        {k.st === 2 && <p className="dx-done"><Check />בוצע. ההתקדמות של הפרויקט עודכנה.</p>}
      </div>
    </div>
  )
}

/* ───────── Collections: pending → paid → totals, balance line, target ───────── */
const BILLS = [
  { id: 'b1', n: 'גל שיווק', what: 'ריטיינר נובמבר', sum: 3480, paid: false, due: '20.11' },
  { id: 'b2', n: 'סטודיו נגה', what: 'מקדמה לפרויקט', sum: 8400, paid: false, due: '24.11' },
  { id: 'b3', n: 'קפה הגפן', what: 'חבילת תחזוקה', sum: 3900, paid: true, due: '10.11' },
  { id: 'b4', n: 'אדריכלות ברק', what: 'שלב ב׳', sum: 6000, paid: true, due: '12.11' },
  { id: 'b5', n: 'משפחת אברהם', what: 'יתרה לתשלום', sum: 2200, paid: false, due: '28.11' },
]
const TARGET = 24000
const HISTORY = [22900, 21400, 19800, 18600, 16700] // open balance at the end of each past week
export function BillingDemo() {
  const [rows, setRows] = useState(BILLS)
  const [sel, setSel] = useState<string | null>(null)
  const [how, setHow] = useState('העברה בנקאית')
  const open = rows.filter((r) => !r.paid).reduce((a, r) => a + r.sum, 0)
  const paid = rows.filter((r) => r.paid).reduce((a, r) => a + r.sum, 0)
  const pts = [...HISTORY, open]
  const X = (i: number) => 588 - i * 115, Y = (v: number) => 150 - (v / 24000) * 136
  const r = rows.find((x) => x.id === sel)
  const pct = Math.min(100, Math.round((paid / TARGET) * 100))
  return (
    <div className="dx dx--bill">
      <div className="bl__kpis" aria-live="polite">
        <div className="g-card"><span>יתרה פתוחה</span><b className="en">{ils(open)}</b></div>
        <div className="g-card"><span>נגבה החודש</span><b className="en">{ils(paid)}</b></div>
        <div className="g-card bl__gauge">
          <svg viewBox="0 0 100 56" role="img" aria-label={`${pct} אחוז מיעד הגבייה החודשי`}>
            <path d="M8 50a42 42 0 0 1 84 0" className="bl__track" pathLength={100} />
            <path d="M8 50a42 42 0 0 1 84 0" className="bl__val" pathLength={100} strokeDasharray={`${pct} 100`} />
          </svg>
          <span><b className="en">{pct}%</b> מיעד <span className="en">{ils(TARGET)}</span></span>
        </div>
      </div>
      <figure className="g-card bl__chart">
        <figcaption><b>יתרה פתוחה לפי שבוע</b><span className="en">{ils(open)}</span></figcaption>
        <svg viewBox="0 0 600 160" role="img" aria-label={`היתרה הפתוחה ירדה מ-${ils(HISTORY[0])} ל-${ils(open)}`}>
          {[0, 12000, 24000].map((g) => <line key={g} x1="0" x2="600" y1={Y(g)} y2={Y(g)} className="bl__grid" />)}
          <polyline points={pts.map((v, i) => `${X(i)},${Y(v)}`).join(' ')} className="bl__line" />
          <circle cx={X(pts.length - 1)} cy={Y(open)} r="6" className="bl__dot" />
        </svg>
      </figure>
      <table className="g-card dx-table bl__table">
        <caption className="sr-only">חשבונות לגבייה</caption>
        <thead><tr><th scope="col">לקוח</th><th scope="col">סכום</th><th scope="col">לתשלום עד</th><th scope="col">סטטוס</th></tr></thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.id} className={sel === x.id ? 'is-sel' : ''}>
              <th scope="row">{x.paid ? x.n : <button type="button" onClick={() => setSel(x.id)} aria-pressed={sel === x.id}>{x.n}</button>}<small>{x.what}</small></th>
              <td className="en">{ils(x.sum)}</td>
              <td className="en">{x.due}</td>
              <td><em data-paid={x.paid}>{x.paid ? 'שולם' : 'ממתין'}</em></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="g-pop bl-pay" aria-live="polite">
        {r && !r.paid ? (
          <>
            <p className="dx-k">רישום תשלום</p>
            <b>{r.n}</b>
            <p className="bl-pay__sum en">{ils(r.sum)}</p>
            <div className="dx-seg" role="group" aria-label="אמצעי תשלום">
              {['העברה בנקאית', 'כרטיס אשראי'].map((m) => <button type="button" key={m} aria-pressed={how === m} onClick={() => setHow(m)}>{m}</button>)}
            </div>
            <button type="button" className="dx-btn dx-btn--block" onClick={() => setRows((a) => a.map((x) => (x.id === r.id ? { ...x, paid: true } : x)))}>לסמן כשולם</button>
          </>
        ) : r ? (
          <p className="dx-done"><Check />{r.n} סומן כשולם ({how}). היתרה, היעד והגרף עודכנו.</p>
        ) : (
          <div className="dx-hint"><b>בחרו חשבון שממתין</b><p>לחיצה על שם לקוח פותחת רישום תשלום.</p></div>
        )}
      </div>
    </div>
  )
}

/* ───────── Website & content: edit a draft → preview → publish ───────── */
const IMAGES = ['/media/work/tkhelet-1-sm.webp', '/media/work/tkhelet-2-sm.webp', '/media/work/malachim-1-sm.webp']
const PAGES = [
  { id: 'proj', name: 'פרויקטים', title: 'דירת גן ברמת השרון', text: 'סלון פתוח למרפסת, עץ טבעי ואבן.', img: 1 },
  { id: 'home', name: 'עמוד הבית', title: 'סטודיו נגה, עיצוב פנים', text: 'מתכננים בתים שנוח לחיות בהם.', img: 0 },
  { id: 'serv', name: 'שירותים', title: 'מה אנחנו עושים', text: 'תכנון, ליווי רכש ופיקוח על הביצוע.', img: 2 },
]
export function SiteDemo() {
  const uid = useId()
  const [pages, setPages] = useState(PAGES)
  const [sel, setSel] = useState('proj')
  const [state, setState] = useState<Record<string, 'live' | 'draft' | 'preview'>>({ proj: 'live', home: 'live', serv: 'live' })
  const p = pages.find((x) => x.id === sel)!
  const st = state[sel]
  const edit = (patch: Partial<typeof p>) => { setPages((a) => a.map((x) => (x.id === sel ? { ...x, ...patch } : x))); setState((s) => ({ ...s, [sel]: 'draft' })) }
  const label = { live: 'מפורסם · דמו', draft: 'טיוטה', preview: 'בתצוגה מקדימה' }[st]
  return (
    <div className="dx dx--site">
      <nav className="g-card cms__pages" aria-label="עמודי האתר">
        <p className="dx-k">עמודים</p>
        {pages.map((x) => <button type="button" key={x.id} aria-pressed={x.id === sel} onClick={() => setSel(x.id)}><span>{x.name}</span><em data-st={state[x.id]}>{state[x.id] === 'live' ? 'מפורסם' : 'טיוטה'}</em></button>)}
      </nav>
      <div className="g-card cms__edit">
        <p className="cms__state"><span>עורכים: <b>{p.name}</b></span><em data-st={st}>{label}</em></p>
        <label htmlFor={`${uid}-t`}>כותרת</label>
        <input id={`${uid}-t`} value={p.title} maxLength={40} onChange={(e) => edit({ title: e.target.value })} />
        <label htmlFor={`${uid}-x`}>טקסט</label>
        <textarea id={`${uid}-x`} value={p.text} maxLength={90} rows={2} onChange={(e) => edit({ text: e.target.value })} />
        <span className="dx-k">תמונה ראשית</span>
        <div className="dx-imgs">
          {IMAGES.map((src, i) => <button type="button" key={src} aria-pressed={p.img === i} aria-label={`תמונה ${i + 1}`} onClick={() => edit({ img: i })}><img src={src} alt="" loading="lazy" /></button>)}
        </div>
        <div className="cms__acts">
          <button type="button" className="dx-reset" disabled={st === 'live'} onClick={() => setState((s) => ({ ...s, [sel]: 'preview' }))}>תצוגה מקדימה</button>
          <button type="button" className="dx-btn" disabled={st !== 'preview'} onClick={() => setState((s) => ({ ...s, [sel]: 'live' }))}>{st === 'live' ? 'מפורסם' : 'לפרסם'}</button>
        </div>
      </div>
      <figure className={`g-pop cms__prev${st === 'preview' ? ' is-on' : ''}`} aria-live="polite">
        <figcaption><span className="en">noga-studio.co.il</span><em data-st={st}>{label}</em></figcaption>
        <img src={IMAGES[p.img]} alt="" loading="lazy" />
        <p className="cms__t">{p.title.trim() || 'כותרת'}</p>
        <p className="cms__x">{p.text}</p>
      </figure>
    </div>
  )
}
