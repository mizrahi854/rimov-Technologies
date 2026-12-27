import { useEffect, useRef, useState } from 'react'
import { ArrowUp, CornerDownLeft, Search, X } from 'lucide-react'
import { CLOSING, CUSTOMERS, DEALS, OPEN, pick, QUARTER as Q, STAGES, TEAM, type Deal } from './data'
import { Face, fmt, Mono, N, nav, short, Symbol, type Over } from './ui'

type P = { close: () => void }
const X_ = ({ close }: P) => <button type="button" className="v-go" aria-label="סגירה" onClick={close}><X size={19} strokeWidth={1.4} /></button>

function Find({ close, pages }: P & { pages: { id: string; name: string }[] }) {
  const [q, set] = useState(''), [on, setOn] = useState(0)
  const has = (...t: string[]) => t.some((x) => x.includes(q.trim()))
  const groups = [
    { name: 'לקוחות', rows: CUSTOMERS.map((c, i) => ({ c, i })).filter(({ c }) => has(c.org, c.contact, c.field)).slice(0, 3).map(({ c, i }) => ({ key: c.org, a: c.org, b: c.contact, end: short(c.year), run: () => { pick.customer = i; nav('customer') } })) },
    { name: 'עסקאות', rows: DEALS.flat().filter((d) => has(d.org, d.title)).sort((a, b) => b.value - a.value).slice(0, 3).map((d) => ({ key: d.org + d.title, a: d.title, b: d.org, end: short(d.value), run: () => { pick.deal = d; nav('deal') } })) },
    { name: 'מסכים', rows: pages.filter((p) => has(p.name)).slice(0, 3).map((p) => ({ key: p.id, a: p.name, b: 'מעבר למסך', end: <></>, run: () => nav(p.id) })) },
  ].filter((g) => g.rows.length)
  const all = groups.flatMap((g) => g.rows)
  const run = (i: number) => { if (all[i]) { all[i].run(); close() } }
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') run(on)
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOn((on + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % Math.max(1, all.length)) }
  }
  let n = -1
  return (
    <div className="v-win v-find">
      <label><Search size={24} strokeWidth={1.3} /><input id="v-find" autoFocus value={q} onKeyDown={key} onChange={(e) => { set(e.target.value); setOn(0) }} placeholder="לקוח, עסקה או מסך" aria-label="חיפוש במערכת" /><X_ close={close} /></label>
      <div className="v-find__list">{groups.map((g) => <section key={g.name}><h3>{g.name}</h3>{g.rows.map((r) => { const i = ++n; return <button key={r.key} type="button" className={i === on ? 'is-on' : ''} onMouseEnter={() => setOn(i)} onClick={() => run(i)}><Mono name={r.a} size={42} /><span><b>{r.a}</b><small>{r.b}</small></span>{r.end}<CornerDownLeft size={17} strokeWidth={1.4} /></button> })}</section>)}
        {!all.length && <p>אין תוצאות עבור ״{q}״. אפשר לחפש לפי שם חברה, איש קשר או עסקה.</p>}</div>
    </div>
  )
}

function NewDeal({ close, done }: P & { done: (t: string) => void }) {
  const [org, setOrg] = useState(CUSTOMERS[3].org), [title, setTitle] = useState('תכנית שירות שנתית'), [value, setValue] = useState('54,000'), [stage, setStage] = useState(1), [who, setWho] = useState('maayan')
  const amount = +value.replace(/\D/g, ''), ok = title.trim() && amount >= 1000
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!ok) return
    const d: Deal = { title: title.trim(), org, value: Math.round(amount / 1000), who, note: 'נוצרה עכשיו' }
    DEALS[stage].unshift(d); STAGES[stage].deals++; STAGES[stage].value += d.value; OPEN.deals++; OPEN.value += d.value
    close(); done('העסקה נוספה ללוח')
  }
  return (
    <form className="v-win v-new-deal" onSubmit={save}>
      <header><h2>עסקה חדשה</h2><X_ close={close} /></header>
      <fieldset><legend>לקוח</legend><div className="v-chips">{CUSTOMERS.slice(0, 5).map((c) => <button key={c.org} type="button" aria-pressed={c.org === org} onClick={() => setOrg(c.org)}>{c.org}</button>)}</div></fieldset>
      <div className="v-two"><label>שם העסקה<input id="v-deal-name" value={title} onChange={(e) => setTitle(e.target.value)} /></label><label>שווי בשקלים<input id="v-deal-value" inputMode="numeric" dir="ltr" value={value} onChange={(e) => { const n = e.target.value.replace(/\D/g, '').slice(0, 9); setValue(n && fmt(+n)) }} /></label></div>
      <fieldset><legend>שלב</legend><div className="v-seg">{STAGES.slice(0, 4).map((s, i) => <button key={s.name} type="button" aria-pressed={i === stage} onClick={() => setStage(i)}>{s.name}</button>)}</div></fieldset>
      <fieldset><legend>אחראי</legend><div className="v-people">{TEAM.map((t) => <button key={t.id} type="button" aria-pressed={t.id === who} onClick={() => setWho(t.id)}><Face src={t.pic} name="" size={52} /><span>{t.name.split(' ')[0]}</span></button>)}</div></fieldset>
      <footer><p>{ok ? <>תתווסף ל{STAGES[stage].name} בשווי {short(Math.round(amount / 1000))}</> : 'צריך שם עסקה ושווי של אלף ₪ ומעלה'}</p><button className="v-btn v-btn--ink" disabled={!ok}>יצירת עסקה</button></footer>
    </form>
  )
}

const best = [...TEAM].sort((a, b) => b.won / b.quota - a.won / a.quota)[0]
const ASK: [string, React.ReactNode, string, string][] = [
  ['מה חסר לי כדי להגיע ליעד?', <>חסרים {short(Q.target - Q.won)}. העסקאות שהכי קרובות לסגירה הן סאנליין אנרגיה וקבוצת נורדן, יחד {short(CLOSING[0][1] + CLOSING[1][1])}. אם שתיהן נסגרות, נשארים {short(Q.target - Q.won - CLOSING[0][1] - CLOSING[1][1])}.</>, 'לתחזיות', 'forecasts'],
  ['על מי כדאי לי לחזור היום?', <>בית קמה, שמחכה 8 ימים למענה, וקבוצת נורדן, שפתחה את ההצעה 4 פעמים וביקשה לחלק את התשלום.</>, 'להודעות', 'messages'],
  ['מי מוביל ברבעון?', <>{best.name}, עם {short(best.won)} שהם <N>{Math.floor((best.won / best.quota) * 100)}%</N> מהיעד האישי.</>, 'לדוחות', 'reports'],
]
function Assistant({ close }: P) {
  const [log, add] = useState<{ q: string; a: React.ReactNode; go?: [string, string, (() => void)?] }[]>([{ q: ASK[0][0], a: ASK[0][1], go: [ASK[0][2], ASK[0][3]] }]), [q, set] = useState('')
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { if (log.length > 1) end.current!.scrollTo({ top: 1e6, behavior: 'smooth' }) }, [log])
  const ask = (t: string) => {
    if (!t.trim()) return
    const k = ASK.find((x) => x[0] === t.trim()), i = CUSTOMERS.findIndex((c) => t.includes(c.org) || t.includes(c.org.split(' ').at(-1)!)), c = CUSTOMERS[i]
    add([...log, k ? { q: t, a: k[1], go: [k[2], k[3]] } : c ? { q: t, a: <>{c.org}: {c.state}, שווי שנתי {short(c.year)}. איש הקשר הוא {c.contact}, והמפגש הבא: {c.next}.</>, go: ['לכרטיס הלקוח', 'customer', () => { pick.customer = i }] } : { q: t, a: 'לא מצאתי על זה נתון. אפשר לשאול על לקוח בשם, על היעד או על הצוות.' }]); set('')
  }
  return (
    <div className="v-win v-ai">
      <header><span className="v-ai__mark"><Symbol size={24} /></span><div><h2>העוזר של Velora</h2><p>עונה מתוך הנתונים של הצוות</p></div><X_ close={close} /></header>
      <div className="v-ai__log" ref={end} aria-live="polite">{log.map((x, i) => <div key={i}><p className="is-me">{x.q}</p><div className="v-ai__a">{x.a}{x.go && <button type="button" className="v-btn v-btn--light" onClick={() => { x.go![2]?.(); nav(x.go![1]); close() }}>{x.go[0]}</button>}</div></div>)}</div>
      <div className="v-ai__ask">{ASK.filter((x) => !log.some((l) => l.q === x[0])).map((x) => <button key={x[0]} type="button" onClick={() => ask(x[0])}>{x[0]}</button>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); ask(q) }}><input id="v-ask" value={q} onChange={(e) => set(e.target.value)} placeholder="שאלה על לקוח, יעד או צוות" aria-label="שאלה לעוזר" /><button className="v-round v-send" aria-label="שליחת השאלה"><ArrowUp size={20} strokeWidth={1.6} /></button></form>
    </div>
  )
}

export function Windows({ at, close, pages, done }: P & { at: Over | null; pages: { id: string; name: string }[]; done: (t: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!at) return
    const from = document.activeElement as HTMLElement | null
    if (!box.current!.contains(from)) box.current!.focus({ preventScroll: true })
    return () => from?.focus?.({ preventScroll: true })
  }, [at])
  if (!at) return null
  return <div className={`v-over v-over--${at}`}><div className="v-over__veil" onClick={close} /><div ref={box} className="v-over__box" role="dialog" aria-modal="true" aria-label={{ search: 'חיפוש', new: 'עסקה חדשה', ai: 'העוזר של Velora' }[at]} tabIndex={-1}>{at === 'search' ? <Find close={close} pages={pages} /> : at === 'new' ? <NewDeal close={close} done={done} /> : <Assistant close={close} />}</div></div>
}
