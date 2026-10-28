import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { actions, useDemo, STAFF, DOC_LABEL, DOC_TONE, fmt, monthName, open, type Activity, type DocStatus, type Task } from '../data'
import { Avatar, Ico, Pill } from '../ui'
import { ME, Panel, RowMenu, SearchBar, TaskTable, TaskStatusPill, AddTaskDialog, CallDialog, UploadDialog } from '../parts'

const TABS = [
  { k: 'overview', t: 'סקירה', i: null },
  { k: 'docs', t: 'מסמכים', i: 'file' },
  { k: 'tasks', t: 'משימות', i: 'check' },
  { k: 'comms', t: 'תקשורת', i: 'msg' },
  { k: 'billing', t: 'חיובים', i: 'card' },
] as const
type Tab = (typeof TABS)[number]['k']
const ACT_ICON = { doc: 'fileText', task: 'check', comment: 'msg', mail: 'mail', call: 'msg', request: 'send' } as const

export function ClientFile() {
  const { id = 'c1' } = useParams()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const clients = useDemo((s) => s.clients)
  const allDocs = useDemo((s) => s.docs)
  const allTasks = useDemo((s) => s.tasks)
  const activity = useDemo((s) => s.activity)
  const [dlg, setDlg] = useState<null | 'task' | 'call' | 'upload'>(null)
  const [quick, setQuick] = useState(false)
  const [edit, setEdit] = useState(false)
  const [actFilter, setActFilter] = useState('all')
  const c = clients.find((x) => x.id === id)
  if (!c) return <main className="dm-main"><p className="dm-empty">התיק לא נמצא. <button type="button" className="dm-ulink" onClick={() => nav('/demo/clients')}>חזרה לרשימת הלקוחות</button></p></main>

  const tab = (params.get('tab') as Tab) || 'overview'
  const setTab = (k: Tab) => setParams(k === 'overview' ? {} : { tab: k }, { replace: true })
  const docs = allDocs.filter((d) => d.clientId === c.id)
  const missing = docs.filter((d) => d.status === 'missing')
  const docsSorted = [...docs].sort((a, b) => (a.status === 'missing' ? -1 : 0) - (b.status === 'missing' ? -1 : 0))
  const tasks = allTasks.filter((t) => t.clientId === c.id).sort((a, b) => a.due.localeCompare(b.due))
  const acts = activity.filter((a) => a.clientId === c.id)
  const actsShown = acts.filter((a) => actFilter === 'all' || a.kind === actFilter)
  const next = tasks.filter(open)[0]
  const tabKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const k = TABS[(i + d + TABS.length) % TABS.length].k
    setTab(k)
    document.getElementById(`dm-tab-${k}`)?.focus()
  }

  return (
    <>
      <main className="dm-main dm-cf" id="dm-main">
        <div className="dm-top dm-top--user">
          <SearchBar placeholder="חיפוש לקוחות, מסמכים, משימות, כל דבר..." />
          <span className="dm-top__me">
            <button type="button" className="dm-icobtn dm-bell" aria-label="התראות" onClick={() => actions.toast('אין התראות חדשות בדמו')}><Ico n="bell" s={21} /></button>
            <span className="dm-top__who"><b>{ME.name}</b><small>רואת חשבון</small></span>
            <Avatar src={ME.img} size={48} dot />
          </span>
        </div>
        <header className="dm-head dm-head--file">
          <h1>{c.name}</h1>
          <p>תיק לקוח · {c.type}</p>
          <div className="dm-head__btns">
            <span className="dm-rowmenu">
              <button type="button" className="dm-btn dm-btn--lime" aria-expanded={quick} aria-haspopup="menu" onClick={() => setQuick((v) => !v)} onKeyDown={(e) => { if (e.key === 'Escape') setQuick(false) }}><Ico n="plus" s={20} stroke={2.2} />פעולה מהירה<Ico n="chevD" s={18} /></button>
              {quick && (
                <span className="dm-menu glass-solid" role="menu" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setQuick(false) }}>
                  <button type="button" role="menuitem" onClick={() => { setQuick(false); setDlg('task') }}>הוספת משימה</button>
                  <button type="button" role="menuitem" onClick={() => { setQuick(false); setDlg('call') }}>תיעוד שיחה</button>
                  <button type="button" role="menuitem" onClick={() => { setQuick(false); setDlg('upload') }}>העלאת מסמך</button>
                </span>
              )}
            </span>
            <RowMenu label="עוד פעולות לתיק" className="dm-icobtn dm-icobtn--glass" items={[{ t: 'חזרה לרשימת הלקוחות', on: () => nav('/demo/clients') }, { t: 'בקשת מסמכים (דמו)', on: () => actions.requestDocs(c.id) }]} />
          </div>
        </header>

        <div className="dm-tabs glass" role="tablist" aria-label="אזורי התיק">
          {TABS.map((t, i) => (
            <button key={t.k} type="button" role="tab" id={`dm-tab-${t.k}`} aria-selected={tab === t.k} aria-controls="dm-tabpanel" tabIndex={tab === t.k ? 0 : -1}
              className={`dm-tab${tab === t.k ? ' is-on' : ''}`} onClick={() => setTab(t.k)} onKeyDown={(e) => tabKey(e, i)}>
              {t.i && <Ico n={t.i} s={22} />}{t.t}
            </button>
          ))}
        </div>

        <div className="dm-tabpanel" id="dm-tabpanel" role="tabpanel" aria-labelledby={`dm-tab-${tab}`} key={tab}>
          {tab === 'overview' && (
            <div className="dm-cf__grid">
              <Panel className="dm-details" title="פרטי לקוח" action={<button type="button" className="dm-chipbtn" aria-pressed={edit} onClick={() => { setEdit((v) => !v); if (edit) actions.toast('בדמו פרטי הלקוח לקריאה בלבד') }}><Ico n="pencil" s={17} />{edit ? 'סיום' : 'עריכה'}</button>}>
                <dl className="dm-kv dm-kv--table">
                  <dt>שם עסק</dt><dd>{c.name}</dd>
                  <dt>סוג תיק</dt><dd>{c.type}</dd>
                  <dt>ענף פעילות</dt><dd>{c.field}</dd>
                  <dt>איש קשר</dt><dd>{c.contact}</dd>
                  <dt>סטטוס לקוח</dt><dd><Pill tone="green" dot>פעיל</Pill></dd>
                  <dt>רואת חשבון אחראית</dt><dd><span className="dm-who dm-who--sm"><Avatar src={STAFF[c.accountant].img} size={34} />{STAFF[c.accountant].name}</span></dd>
                  <dt>תקופת דיווח נוכחית</dt><dd>אוקטובר 2026</dd>
                  <dt>הערות</dt><dd><p className="dm-note">{c.notes || 'אין הערות לתיק.'}</p></dd>
                </dl>
              </Panel>
              <Panel className="dm-todo" title="מסמכים להשלמה" action={<span className="dm-pill dm-pill--amber dm-pill--lg">{missing.length} מתוך {docs.length}</span>}>
                <ul className="dm-doclist">
                  {docsSorted.map((d) => (
                    <li key={d.id}>
                      <button type="button" className="dm-icobtn dm-doclist__go" aria-label={`פתיחת ${d.type} במעקב מסמכים`} onClick={() => nav(`/demo/documents?doc=${d.id}`)}><Ico n="chevL" s={16} /></button>
                      <span className="dm-doclist__t"><b>{d.type}</b><small>{d.due ? `נכון ל־${fmt(d.due)}` : d.period}</small></span>
                      <span className="dm-doclist__s">{d.status === 'received' ? <span className="dm-okdot"><Ico n="ok" s={11} stroke={3} /></span> : <i className={`dm-dot dm-dot--${d.status === 'missing' ? 'red' : 'blue'}`} />}<Pill tone={DOC_TONE[d.status]}>{DOC_LABEL[d.status]}</Pill></span>
                      <RowMenu label={`פעולות למסמך ${d.type}`} items={(['received', 'review', 'missing'] as DocStatus[]).filter((s) => s !== d.status).map((s) => ({ t: `סימון: ${DOC_LABEL[s]}`, on: () => actions.setDocStatus(d.id, s) }))} />
                    </li>
                  ))}
                </ul>
                <button type="button" className="dm-btn dm-btn--lime dm-btn--block" onClick={() => actions.requestDocs(c.id)} disabled={!missing.length}><Ico n="send" s={20} />בקשת מסמכים מהלקוח</button>
              </Panel>
              <Panel className="dm-log" title="פעילות אחרונה" action={
                <span className="dm-select glass-chip"><label className="sr-only" htmlFor="dm-actf">סינון פעילות</label>
                  <select id="dm-actf" value={actFilter} onChange={(e) => setActFilter(e.target.value)}><option value="all">הצג: הכל</option><option value="doc">מסמכים</option><option value="mail">מיילים</option><option value="call">שיחות</option><option value="task">משימות</option></select><Ico n="chevD" s={16} /></span>}>
                <Timeline acts={actsShown} />
              </Panel>
              <Panel className="dm-near" title="משימות קרובות במשרד" action={<button type="button" className="dm-chipbtn" onClick={() => setDlg('task')}><Ico n="plus" s={17} />הוספת משימה</button>}>
                <ClientTasks tasks={tasks.filter(open).slice(0, 4)} />
              </Panel>
            </div>
          )}
          {tab === 'docs' && (
            <Panel className="dm-full" title={`המסמכים של ${c.name}`} action={<button type="button" className="dm-chipbtn" onClick={() => setDlg('upload')}><Ico n="upload" s={17} />העלאת מסמך</button>}>
              <div className="dm-tablewrap">
                <table className="dm-table" aria-label="מסמכי הלקוח">
                  <thead><tr><th>סוג מסמך</th><th>תקופה</th><th>מטפל</th><th>תאריך בקשה</th><th>סטטוס</th><th className="c-act"><span className="sr-only">פעולות</span></th></tr></thead>
                  <tbody>{docsSorted.map((d) => (
                    <tr key={d.id}>
                      <td><button type="button" className="dm-link" onClick={() => nav(`/demo/documents?doc=${d.id}`)}>{d.type}</button></td><td>{d.period}</td>
                      <td><span className="dm-who"><Avatar src={STAFF[d.staff].img} size={32} />{STAFF[d.staff].name}</span></td><td>{fmt(d.requested)}</td>
                      <td><Pill tone={DOC_TONE[d.status]}>{DOC_LABEL[d.status]}</Pill></td>
                      <td className="c-act"><RowMenu label={`פעולות למסמך ${d.type}`} items={(['received', 'review', 'missing'] as DocStatus[]).filter((s) => s !== d.status).map((s) => ({ t: `סימון: ${DOC_LABEL[s]}`, on: () => actions.setDocStatus(d.id, s) }))} /></td>
                    </tr>))}</tbody>
                </table>
              </div>
            </Panel>
          )}
          {tab === 'tasks' && (
            <Panel className="dm-full" title={`המשימות של ${c.name}`} action={<button type="button" className="dm-chipbtn" onClick={() => setDlg('task')}><Ico n="plus" s={17} />הוספת משימה</button>}>
              <TaskTable tasks={tasks} showClient={false} label="משימות הלקוח" />
            </Panel>
          )}
          {tab === 'comms' && <Panel className="dm-full" title="תקשורת ופעילות"><Timeline acts={acts} /></Panel>}
          {tab === 'billing' && (
            <Panel className="dm-full" title="חיובים">
              <p className="dm-empty">{c.billing === 'pending' ? 'יש חיוב פתוח אחד ללקוח הזה.' : 'אין חיובים פתוחים.'} מסך החיובים המלא לא כלול בדמו.</p>
            </Panel>
          )}
        </div>
      </main>

      <aside className="dm-panel dm-panel--file" aria-label={`סיכום ${c.name}`}>
        <section className="dm-card glass dm-sum">
          <div className="dm-me__top">
            <span className="dm-live"><i />לקוח פעיל</span>
            <span className="dm-me__ctl">
              <button type="button" className="dm-icobtn" aria-label="סגירת התיק" onClick={() => nav('/demo/clients')}><Ico n="x" s={20} /></button>
              <button type="button" className="dm-icobtn" aria-label="אפשרויות" onClick={() => actions.toast('אין אפשרויות נוספות בדמו')}><Ico n="more" s={20} /></button>
            </span>
          </div>
          <div className="dm-me__id">
            <span className="dm-mono" aria-hidden="true">{c.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}</span>
            <span><b>{c.name}</b><small>{c.field}</small><small>{c.type}</small></span>
          </div>
          <div className="dm-acts dm-acts--4">
            {[['mail', 'מייל'], ['phone', 'שיחה'], ['check', 'משימה'], ['moreH', 'עוד']].map(([i, t]) => (
              <button key={t} type="button" className="dm-act" onClick={() => (t === 'שיחה' ? setDlg('call') : t === 'משימה' ? setDlg('task') : t === 'עוד' ? setQuick(true) : actions.toast('בדמו לא נשלחים מיילים'))}><span><Ico n={i} s={22} /></span>{t}</button>
            ))}
          </div>
          <dl className="dm-kv dm-kv--icons">
            <dt><Ico n="user" s={20} />איש קשר</dt><dd>{c.contact}</dd>
            <dt><Ico n="brief" s={20} />סוג לקוח</dt><dd>{c.type}</dd>
            <dt><Ico n="tag" s={20} />ענף פעילות</dt><dd>{c.field}</dd>
            <dt><Ico n="pin" s={20} />אזור</dt><dd>{c.city}</dd>
            <dt><Ico n="star" s={20} />סטטוס</dt><dd><Pill tone="green">פעיל</Pill></dd>
            <dt><Ico n="calSm" s={20} />לקוח מאז</dt><dd>{monthName(c.since)}</dd>
          </dl>
        </section>
        <Panel className="dm-contact" title="פרטי תקשורת" action={<button type="button" className="dm-ulink" onClick={() => setTab('comms')}>הצג הכל</button>}>
          <dl className="dm-kv dm-kv--icons dm-kv--ltrval">
            <dt><Ico n="mail" s={20} />מייל</dt><dd>{c.email}</dd>
            <dt><Ico n="phone" s={20} />טלפון</dt><dd>{c.phone}</dd>
            <dt><Ico n="pin" s={20} />כתובת</dt><dd>{c.city}{c.city !== '—' ? ', ישראל' : ''}</dd>
          </dl>
        </Panel>
        <Panel className="dm-mini" title="פעילות אחרונה" action={<button type="button" className="dm-ulink" onClick={() => setTab('comms')}>הצג הכל</button>}>
          <ul className="dm-minilog">
            {acts.slice(0, 3).map((a) => (
              <li key={a.id}><span className="dm-minilog__ico"><Ico n={ACT_ICON[a.kind]} s={20} /></span><span><b>{a.title}</b><small>{a.detail}</small></span><time>{fmt(a.at)}</time></li>
            ))}
          </ul>
          {next && (
            <button type="button" className="dm-step" onClick={() => setTab('tasks')}>
              <span className="dm-step__ico"><Ico n="calSm" s={22} /></span>
              <span><small>הצעד הבא</small><b>{next.title}</b><em>{STAFF[next.staff].name} · {fmt(next.due)}</em></span>
              <Ico n="chevL" s={18} />
            </button>
          )}
        </Panel>
      </aside>

      {dlg === 'task' && <AddTaskDialog clientId={c.id} onClose={() => setDlg(null)} />}
      {dlg === 'call' && <CallDialog clientId={c.id} onClose={() => setDlg(null)} />}
      {dlg === 'upload' && <UploadDialog clientId={c.id} onClose={() => setDlg(null)} />}
    </>
  )
}

function Timeline({ acts }: { acts: Activity[] }) {
  if (!acts.length) return <p className="dm-empty">אין פעילות להצגה.</p>
  return (
    <ol className="dm-tl">
      {acts.map((a) => (
        <li key={a.id}>
          <time><span>{fmt(a.at)}</span><small>{a.at.slice(11)}</small></time>
          <i className="dm-tl__dot" />
          <span className="dm-tl__ico"><Ico n={ACT_ICON[a.kind]} s={20} /></span>
          <span className="dm-tl__t"><b>{a.title}</b>{a.detail && <small>{a.detail}</small>}<small>{a.by}</small></span>
        </li>
      ))}
    </ol>
  )
}

function ClientTasks({ tasks }: { tasks: Task[] }) {
  if (!tasks.length) return <p className="dm-empty">אין משימות פתוחות ללקוח.</p>
  return (
    <div className="dm-tablewrap">
      <table className="dm-table dm-table--near" aria-label="משימות קרובות">
        <thead><tr><th>משימה</th><th>תאריך יעד</th><th>סטטוס</th><th>אחראי</th><th className="c-act"><span className="sr-only">פעולות</span></th></tr></thead>
        <tbody>
          {tasks.map((t) => (
            <tr key={t.id}>
              <td className="c-title">{t.title}</td><td>{fmt(t.due)}</td><td><TaskStatusPill t={t} /></td>
              <td><Avatar src={STAFF[t.staff].img} size={32} alt={STAFF[t.staff].name} /></td>
              <td className="c-act"><RowMenu label={`פעולות למשימה ${t.title}`} items={[{ t: 'סימון כהושלמה', on: () => actions.setTaskStatus(t.id, 'done') }]} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

