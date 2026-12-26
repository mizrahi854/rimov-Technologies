import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { actions, useDemo, STAFF, PERIOD, DOC_LABEL, DOC_TONE, fmt, type Doc, type DocStatus, type StaffId } from '../data'
import { Avatar, Check, Dialog, Ico, Pill } from '../ui'
import { RowMenu, SearchBar, UserStrip, staffOptions } from '../parts'

type F = 'all' | DocStatus
type SortK = 'client' | 'type' | 'period' | 'staff' | 'requested' | 'status'
const FILTERS: { k: F; t: string; dot?: string }[] = [
  { k: 'all', t: 'כל המסמכים' }, { k: 'missing', t: 'ממתינים ללקוח', dot: 'red' }, { k: 'review', t: 'ממתינים לבדיקה', dot: 'blue' }, { k: 'received', t: 'הושלם', dot: 'green' },
]
const ORDER: Record<DocStatus, number> = { missing: 0, review: 1, received: 2 }

function FileIcon({ f }: { f: Doc['file'] }) {
  const c = f === 'pdf' ? '#e5484d' : f === 'xls' ? '#9b4f2e' : '#6b5bd6'
  return (
    <svg className="dm-fileico" width="22" height="26" viewBox="0 0 22 26" aria-hidden="true">
      <path d="M3 1h11l6 6v16a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2z" fill="#fff" stroke={c} strokeWidth="1.4" />
      <path d="M14 1v6h6" fill="none" stroke={c} strokeWidth="1.4" />
      {f === 'img' ? <path d="M5 19l4-5 3 3 2-2 3 4z" fill={c} /> : <text x="11" y="19.5" textAnchor="middle" fontSize="6.4" fontWeight="800" fill={c} fontFamily="Michal, sans-serif">{f.toUpperCase()}</text>}
    </svg>
  )
}

export function Documents() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const clients = useDemo((s) => s.clients)
  const docs = useDemo((s) => s.docs)
  const tasks = useDemo((s) => s.tasks)
  const [f, setF] = useState<F>((params.get('f') as F) || 'all')
  const [sort, setSort] = useState<{ k: SortK; dir: 1 | -1 }>({ k: 'status', dir: 1 })
  const [closed, setClosed] = useState<Set<string>>(new Set())
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [req, setReq] = useState(false)
  const selId = params.get('doc') ?? docs.find((d) => d.status === 'received' && d.clientId === 'c1')?.id ?? null
  const sel = docs.find((d) => d.id === selId) ?? null
  const select = (id: string | null) => setParams(id ? { doc: id } : {}, { replace: true })

  const month = docs.filter((d) => d.period === PERIOD)
  const done = month.filter((d) => d.status === 'received').length
  const pct = Math.round((done / Math.max(1, month.length)) * 100)
  const name = (id: string) => clients.find((c) => c.id === id)?.name ?? ''

  const groups = useMemo(() => {
    const list = docs.filter((d) => f === 'all' || d.status === f)
    const val = (d: Doc): string | number => sort.k === 'client' ? name(d.clientId) : sort.k === 'staff' ? STAFF[d.staff].name : sort.k === 'status' ? ORDER[d.status] : sort.k === 'requested' ? d.requested : d[sort.k]
    list.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * sort.dir)
    const by = new Map<string, Doc[]>()
    list.forEach((d) => by.set(d.clientId, [...(by.get(d.clientId) ?? []), d]))
    return [...by.entries()].sort((a, b) => b[1].filter((d) => d.status !== 'received').length - a[1].filter((d) => d.status !== 'received').length || (a[0] === 'c1' ? -1 : b[0] === 'c1' ? 1 : 0))
  }, [docs, f, sort, clients]) // eslint-disable-line react-hooks/exhaustive-deps

  const th = (k: SortK, t: string) => (
    <th aria-sort={sort.k === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="dm-sort" onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : 1 }))}>{t}<Ico n="chevUD" s={14} /></button>
    </th>
  )
  const idx = groups.flatMap((g) => g[1]).findIndex((d) => d.id === selId)
  const flat = groups.flatMap((g) => g[1])
  const related = sel ? tasks.filter((t) => t.docId === sel.id || (t.clientId === sel.clientId && t.title.includes(sel.type.split(' ')[0]))).slice(0, 2) : []

  return (
    <>
      <main className="dm-main dm-docs" id="dm-main">
        <div className="dm-top dm-top--bell">
          <SearchBar placeholder="חיפוש לקוחות, מסמכים, סוגי מסמכים..." />
          <button type="button" className="dm-icobtn dm-bell" aria-label="התראות" onClick={() => actions.toast('אין התראות חדשות בדמו')}><Ico n="bell" s={21} /></button>
        </div>
        <header className="dm-head dm-head--docs">
          <h1>מעקב מסמכים</h1>
          <p>רואים מה התקבל, מה חסר ומי מטפל.</p>
          <div className="dm-progress glass">
            <span className="dm-progress__l">מסמכי {PERIOD}</span>
            <b>{pct}%</b>
            <span className="dm-progress__bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="מסמכים שהתקבלו החודש"><i style={{ transform: `scaleX(${pct / 100})` }} /></span>
            <small>{done} מתוך {month.length} מסמכים</small>
          </div>
          <button type="button" className="dm-btn dm-btn--lime dm-btn--xl" onClick={() => setReq(true)}><Ico n="plus" s={24} stroke={2.2} />בקשת מסמכים חדשה</button>
        </header>

        <div className="dm-seg glass" role="group" aria-label="סינון לפי סטטוס">
          {FILTERS.map((x) => (
            <button key={x.k} type="button" aria-pressed={f === x.k} className={`dm-seg__b${f === x.k ? ' is-on' : ''}`} onClick={() => setF(x.k)}>
              {x.t}{x.dot && <i className={`dm-dot dm-dot--${x.dot}`} />}
              <span className="sr-only"> ({docs.filter((d) => x.k === 'all' || d.status === x.k).length})</span>
            </button>
          ))}
        </div>

        <section className="dm-card glass dm-doctable">
          <div className="dm-tablewrap">
            <table className="dm-table dm-table--docs" aria-label="מסמכים לפי לקוח">
              <thead>
                <tr>
                  <th className="c-chk"><Check checked={flat.length > 0 && flat.every((d) => checked.has(d.id))} onChange={() => setChecked((s) => (flat.every((d) => s.has(d.id)) ? new Set() : new Set(flat.map((d) => d.id))))} label="סימון כל המסמכים" /></th>
                  {th('client', 'לקוח')}{th('type', 'סוג מסמך')}{th('period', 'תקופה')}{th('staff', 'רואה חשבון מטפל')}{th('requested', 'תאריך בקשה')}{th('status', 'סטטוס')}
                  <th className="c-act"><button type="button" className="dm-icobtn" aria-label={closed.size ? 'פתיחת כל הקבוצות' : 'כיווץ כל הקבוצות'} onClick={() => setClosed(closed.size ? new Set() : new Set(groups.map((g) => g[0])))}><Ico n="chevD" s={18} /></button></th>
                </tr>
              </thead>
              {groups.map(([cid, list]) => {
                const isClosed = closed.has(cid)
                return (
                  <tbody key={cid}>
                    <tr className="dm-group">
                      <td colSpan={8}>
                        <button type="button" className="dm-group__b" aria-expanded={!isClosed} onClick={() => setClosed((s) => { const n = new Set(s); if (n.has(cid)) n.delete(cid); else n.add(cid); return n })}>
                          <Ico n="chevD" s={20} className={isClosed ? 'is-closed' : ''} /><b>{name(cid)}</b><span className="dm-group__n">{list.length}</span>
                        </button>
                      </td>
                    </tr>
                    {!isClosed && list.map((d) => (
                      <tr key={d.id} className={d.id === selId ? 'is-sel' : ''} onClick={(e) => { if (!(e.target as HTMLElement).closest('button, input, select, label')) select(d.id) }}>
                        <td className="c-chk"><Check checked={checked.has(d.id) || d.id === selId} onChange={() => setChecked((s) => { const n = new Set(s); if (n.has(d.id)) n.delete(d.id); else n.add(d.id); return n })} label={`סימון ${d.type} של ${name(cid)}`} /></td>
                        <td>{name(cid)}</td>
                        <td><button type="button" className="dm-doc" onClick={() => select(d.id)}><FileIcon f={d.file} /><span>{d.type}</span></button></td>
                        <td>{d.period}</td>
                        <td><span className="dm-who"><Avatar src={STAFF[d.staff].img} size={34} /><span>{STAFF[d.staff].name}</span></span></td>
                        <td>{fmt(d.requested)}</td>
                        <td><Pill tone={DOC_TONE[d.status]}>{d.status === 'review' ? 'בבדיקה' : DOC_LABEL[d.status]}</Pill></td>
                        <td className="c-act"><RowMenu label={`פעולות למסמך ${d.type}`} items={[
                          ...(['received', 'review', 'missing'] as DocStatus[]).filter((s) => s !== d.status).map((s) => ({ t: `סימון: ${DOC_LABEL[s]}`, on: () => actions.setDocStatus(d.id, s) })),
                          { t: 'תיק הלקוח', on: () => nav(`/demo/clients/${cid}`) },
                        ]} /></td>
                      </tr>
                    ))}
                  </tbody>
                )
              })}
            </table>
            {!groups.length && <p className="dm-empty">אין מסמכים בסטטוס הזה.</p>}
          </div>
        </section>
      </main>

      <aside className="dm-panel dm-panel--docs" aria-label="פרטי מסמך">
        <UserStrip status />
        {sel ? (
          <section className="dm-card glass dm-drawer" aria-labelledby="dm-doc-title">
            <div className="dm-drawer__top">
              <button type="button" className="dm-icobtn" aria-label="סגירת פרטי המסמך" onClick={() => select(null)}><Ico n="x" s={22} /></button>
              <RowMenu label="עוד פעולות למסמך" className="dm-icobtn" trigger={<Ico n="moreH" s={18} />} items={[{ t: 'תיק הלקוח', on: () => nav(`/demo/clients/${sel.clientId}`) }, ...(['received', 'review', 'missing'] as DocStatus[]).filter((s) => s !== sel.status).map((s) => ({ t: `סימון: ${DOC_LABEL[s]}`, on: () => actions.setDocStatus(sel.id, s) }))]} />
            </div>
            <div className="dm-drawer__h">
              <span className="dm-drawer__ico"><Ico n="fileText" s={24} /></span>
              <span><b id="dm-doc-title">{sel.type}</b><small>{name(sel.clientId)} · {sel.period}</small></span>
              <span className="dm-drawer__nav">
                <button type="button" className="dm-icobtn" aria-label="המסמך הקודם" disabled={idx <= 0} onClick={() => select(flat[idx - 1].id)}><Ico n="chevR" s={20} /></button>
                <button type="button" className="dm-icobtn" aria-label="המסמך הבא" disabled={idx < 0 || idx >= flat.length - 1} onClick={() => select(flat[idx + 1].id)}><Ico n="chevL" s={20} /></button>
              </span>
            </div>
            <div className="dm-drawer__body">
              <dl className="dm-kv dm-kv--stack">
                <dt>לקוח</dt><dd>{name(sel.clientId)}</dd>
                <dt>סוג מסמך</dt><dd>{sel.type}</dd>
                <dt>תקופה</dt><dd>{sel.period}</dd>
                <dt>תאריך בקשה</dt><dd>{fmt(sel.requested)}</dd>
                <dt>רואה חשבון מטפל</dt><dd><span className="dm-who dm-who--sm"><Avatar src={STAFF[sel.staff].img} size={34} />{STAFF[sel.staff].name}</span></dd>
              </dl>
              <div className={`dm-preview${sel.status === 'missing' ? ' is-empty' : ''}`}>
                {sel.status === 'missing' ? (
                  <p><Ico n="clock" s={26} />המסמך עוד לא התקבל</p>
                ) : (
                  <>
                    <div className="dm-preview__page" aria-hidden="true">
                      <span className="dm-preview__brand"><i />{sel.file === 'xls' ? 'גיליון נתונים' : 'דף חשבון'}</span>
                      {Array.from({ length: 4 }, (_, i) => <i key={`a${i}`} className="ln" style={{ width: `${70 - i * 12}%` }} />)}
                      <span className="dm-preview__tbl">{Array.from({ length: 24 }, (_, i) => <i key={i} />)}</span>
                    </div>
                    <span className="dm-preview__meta en">{sel.localFile ? sel.localFile : `${sel.file.toUpperCase()} · ${sel.size}`}</span>
                    <button type="button" className="dm-preview__dl" aria-label="הורדת הקובץ" onClick={() => actions.toast('בדמו אין קובץ אמיתי להורדה')}><Ico n="download" s={18} /></button>
                  </>
                )}
              </div>
            </div>
            <h3 className="dm-drawer__sec">היסטוריית בקשה</h3>
            <ol className="dm-hist">
              {sel.history.map((h, i) => (
                <li key={i} className={i === 0 && sel.status !== 'missing' ? 'is-ok' : ''}>
                  <i />
                  <span><b>{h.text}</b><small>{STAFF[h.by].name} &nbsp; {fmt(h.at)}, {h.at.slice(11)}</small></span>
                  <RowMenu label="פעולות לרשומה" items={[{ t: 'העתקה', on: () => actions.toast('הרשומה הועתקה (דמו)') }]} />
                </li>
              ))}
            </ol>
            <h3 className="dm-drawer__sec">משימות קשורות</h3>
            {related.length ? related.map((t) => (
              <div className="dm-reltask" key={t.id}>
                <Check checked={t.status === 'done'} onChange={() => actions.toggleTask(t.id)} label={`סימון "${t.title}"`} />
                <span><b>{t.title}</b><small>{name(t.clientId)}</small><small className="dm-reltask__who"><Avatar src={STAFF[t.staff].img} size={24} />{STAFF[t.staff].name} · {fmt(t.due)}</small></span>
                <Ico n="clock" s={20} />
              </div>
            )) : <p className="dm-empty dm-empty--sm">אין משימות קשורות.</p>}
            <div className="dm-drawer__foot">
              <button type="button" className="dm-btn dm-btn--lime dm-btn--block" onClick={() => actions.remind(sel.id)}><Ico n="send" s={22} />שליחת תזכורת ללקוח</button>
              <RowMenu label="פעולות נוספות" className="dm-icobtn dm-icobtn--glass" trigger={<Ico n="moreH" s={20} />} items={[{ t: 'סימון כהתקבל', on: () => actions.setDocStatus(sel.id, 'received') }, { t: 'תיק הלקוח', on: () => nav(`/demo/clients/${sel.clientId}`) }]} />
            </div>
          </section>
        ) : (
          <section className="dm-card glass dm-drawer dm-drawer--empty"><p className="dm-empty"><Ico n="fileText" s={28} />בחרו מסמך מהטבלה כדי לראות את הפרטים, ההיסטוריה והמשימות הקשורות.</p></section>
        )}
      </aside>
      {req && <RequestDialog onClose={() => setReq(false)} onDone={(id) => { setReq(false); setF('all'); select(id) }} />}
    </>
  )
}

function RequestDialog({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const clients = useDemo((s) => s.clients)
  const [client, setClient] = useState('c1')
  const [type, setType] = useState('דפי בנק')
  const [staff, setStaff] = useState<StaffId>('dani')
  return (
    <Dialog title="בקשת מסמכים חדשה" onClose={onClose}>
      <form className="dm-form" onSubmit={(e) => { e.preventDefault(); onDone(actions.addDoc(client, type.trim() || 'מסמך', staff)) }}>
        <label>לקוח<select value={client} onChange={(e) => setClient(e.target.value)}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <div className="dm-form__row">
          <label>סוג מסמך<input value={type} onChange={(e) => setType(e.target.value)} list="dm-doc-types" /></label>
          <label>מטפל<select value={staff} onChange={(e) => setStaff(e.target.value as StaffId)}>{staffOptions().map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}</select></label>
        </div>
        <datalist id="dm-doc-types">{['דפי בנק', 'חשבוניות ספקים', 'חשבוניות הכנסות', 'תלושי שכר', 'אישורי יתרות', 'דוח מע"מ'].map((t) => <option key={t} value={t} />)}</datalist>
        <p className="dm-form__note">הבקשה נוספת למעקב בדמו. לא נשלחת הודעה ללקוח.</p>
        <div className="dm-form__acts"><button type="button" className="dm-btn dm-btn--ghost" onClick={onClose}>ביטול</button><button type="submit" className="dm-btn dm-btn--lime">הוספה למעקב</button></div>
      </form>
    </Dialog>
  )
}
