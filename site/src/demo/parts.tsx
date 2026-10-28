import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { actions, useDemo, STAFF, TASK_LABEL, TASK_TONE, fmt, TODAY, open, type StaffId, type Task, type TaskStatus, type FileType } from './data'
import { Avatar, Check, Dialog, Ico } from './ui'

export const ME = STAFF.noa

/* ───────── search bar (shared by every screen) ───────── */
export function SearchBar({ placeholder, value, onChange }: { placeholder: string; value?: string; onChange?: (v: string) => void }) {
  const [q, setQ] = useState('')
  const [focus, setFocus] = useState(false)
  const nav = useNavigate()
  const clients = useDemo((s) => s.clients)
  const docs = useDemo((s) => s.docs)
  const tasks = useDemo((s) => s.tasks)
  const text = value ?? q
  const hits = useMemo(() => {
    const t = text.trim()
    if (t.length < 1) return []
    const c = clients.filter((x) => x.name.includes(t) || x.field.includes(t)).slice(0, 4).map((x) => ({ k: x.id, t: x.name, s: `לקוח · ${x.type}`, to: `/demo/clients/${x.id}`, ico: 'users' }))
    const d = docs.filter((x) => x.type.includes(t)).slice(0, 3).map((x) => ({ k: x.id, t: x.type, s: `מסמך · ${clients.find((c) => c.id === x.clientId)?.name}`, to: `/demo/documents?doc=${x.id}`, ico: 'file' }))
    const k = tasks.filter((x) => x.title.includes(t)).slice(0, 3).map((x) => ({ k: x.id, t: x.title, s: `משימה · ${STAFF[x.staff].name}`, to: `/demo/clients/${x.clientId}?tab=tasks`, ico: 'check' }))
    return [...c, ...d, ...k]
  }, [text, clients, docs, tasks])
  const showHits = focus && hits.length > 0 && !onChange
  return (
    <div className="dm-search glass">
      <label className="dm-search__field">
        <span className="sr-only">חיפוש במערכת</span>
        <input
          type="search" value={text} placeholder={placeholder}
          onChange={(e) => (onChange ? onChange(e.target.value) : setQ(e.target.value))}
          onFocus={() => setFocus(true)} onBlur={() => window.setTimeout(() => setFocus(false), 150)}
          role="combobox" aria-expanded={showHits} aria-controls="dm-search-list" aria-autocomplete="list"
        />
        <Ico n="search" s={20} />
      </label>
      <button type="button" className="dm-search__filter" aria-label="סינון לקוחות" onClick={() => nav('/demo/clients?filter=1')}><Ico n="filter" s={19} /></button>
      {showHits && (
        <ul className="dm-search__list glass-solid" id="dm-search-list" role="listbox">
          {hits.map((h) => (
            <li key={h.k} role="option" aria-selected="false">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { setQ(''); nav(h.to) }}>
                <span className="dm-search__ico"><Ico n={h.ico} s={17} /></span>
                <span><b>{h.t}</b><small>{h.s}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ───────── compact user strip (clients, documents) ───────── */
export function UserStrip({ status }: { status?: boolean }) {
  return (
    <div className="dm-user glass">
      <button type="button" className="dm-icobtn dm-user__more" aria-label="תפריט משתמש" onClick={() => actions.toast('תפריט המשתמש אינו פעיל בדמו')}><Ico n="more" s={20} /></button>
      {!status && <button type="button" className="dm-icobtn dm-user__bell" aria-label="התראות, יש חדשות" onClick={() => actions.toast('אין התראות חדשות בדמו')}><Ico n="bell" s={20} /><i /></button>}
      {status && <span className="dm-live"><i />לקוח פעיל</span>}
      <span className="dm-user__who">
        <Avatar src={ME.img} size={status ? 58 : 42} alt="" />
        <span><b>{!status && <i className="dm-online" aria-label="מחוברת" />}{ME.name}</b><small>{status ? 'שותפה, רואת חשבון' : 'רו״ח, בעלים'}</small></span>
      </span>
    </div>
  )
}

export function Panel({ title, icon, action, children, className = '' }: { title?: ReactNode; icon?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`dm-card glass ${className}`}>
      {(title || action) && (
        <header className="dm-card__h">
          {title && <h2>{icon && <Ico n={icon} s={23} />}{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

export function Stat({ label, value, icon, tone, foot }: { label: string; value: number | string; icon: string; tone?: string; foot?: ReactNode }) {
  return (
    <div className={`dm-stat glass${tone ? ` dm-stat--${tone}` : ''}`}>
      <span className="dm-stat__ico"><Ico n={icon} s={24} /></span>
      <span className="dm-stat__txt"><span className="dm-stat__l">{label}</span><b className="dm-stat__v">{value}</b>{foot && <span className="dm-stat__f">{foot}</span>}</span>
    </div>
  )
}

/* ───────── task status control: pill that is also a native select ───────── */
const STATUS_OPTS = (Object.keys(TASK_LABEL) as TaskStatus[]).map((v) => ({ v, t: TASK_LABEL[v] }))
export function TaskStatusPill({ t }: { t: Task }) {
  return (
    <span className={`dm-pill dm-pill--${TASK_TONE[t.status]} dm-pill--select`}>
      {TASK_LABEL[t.status]}
      <select value={t.status} aria-label={`סטטוס המשימה "${t.title}"`} onChange={(e) => actions.setTaskStatus(t.id, e.target.value as TaskStatus)}>
        {STATUS_OPTS.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
      </select>
    </span>
  )
}

export function RowMenu({ label, items, trigger, className = 'dm-kebab' }: { label: string; items: { t: string; on: () => void }[]; trigger?: ReactNode; className?: string }) {
  const [openM, setOpen] = useState(false)
  return (
    <span className="dm-rowmenu" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false) }}>
      <button type="button" className={className} aria-label={trigger ? undefined : label} aria-expanded={openM} aria-haspopup="menu" onClick={() => setOpen((v) => !v)} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}>{trigger ?? <Ico n="more" s={20} />}</button>
      {openM && (
        <span className="dm-menu glass-solid" role="menu">
          {items.map((it) => <button key={it.t} type="button" role="menuitem" onClick={() => { setOpen(false); it.on() }}>{it.t}</button>)}
        </span>
      )}
    </span>
  )
}

export function staffOptions(all?: string) {
  const o = (Object.values(STAFF)).map((s) => ({ v: s.id as string, t: s.name }))
  return all ? [{ v: 'all', t: all }, ...o] : o
}

/* ───────── dialogs ───────── */
export function AddTaskDialog({ clientId, onClose }: { clientId?: string; onClose: () => void }) {
  const clients = useDemo((s) => s.clients)
  const [f, setF] = useState({ title: '', client: clientId ?? clients[0].id, staff: 'maayan' as StaffId, due: TODAY, status: 'not_started' as TaskStatus })
  const [err, setErr] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (f.title.trim().length < 2) return setErr('נא לכתוב שם למשימה')
    actions.addTask({ clientId: f.client, title: f.title.trim(), staff: f.staff, due: f.due, status: f.status })
    onClose()
  }
  return (
    <Dialog title="משימה חדשה" onClose={onClose}>
      <form className="dm-form" onSubmit={submit} noValidate>
        <label>שם המשימה<input value={f.title} onChange={(e) => { setF({ ...f, title: e.target.value }); setErr('') }} aria-invalid={!!err} aria-describedby={err ? 'dm-task-err' : undefined} placeholder="לדוגמה: בדיקת דפי בנק" /></label>
        {err && <p className="dm-form__err" id="dm-task-err">{err}</p>}
        {!clientId && (
          <label>לקוח<select value={f.client} onChange={(e) => setF({ ...f, client: e.target.value })}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        )}
        <div className="dm-form__row">
          <label>אחראי<select value={f.staff} onChange={(e) => setF({ ...f, staff: e.target.value as StaffId })}>{staffOptions().map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}</select></label>
          <label>תאריך יעד<input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></label>
        </div>
        <label>סטטוס<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as TaskStatus })}>{STATUS_OPTS.filter((o) => o.v !== 'done').map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}</select></label>
        <div className="dm-form__acts"><button type="button" className="dm-btn dm-btn--ghost" onClick={onClose}>ביטול</button><button type="submit" className="dm-btn dm-btn--lime">הוספת משימה</button></div>
      </form>
    </Dialog>
  )
}

export function CallDialog({ clientId, onClose }: { clientId?: string; onClose: () => void }) {
  const clients = useDemo((s) => s.clients)
  const [note, setNote] = useState('')
  const [client, setClient] = useState(clientId ?? clients[0].id)
  return (
    <Dialog title="תיעוד שיחה" onClose={onClose}>
      <form className="dm-form" onSubmit={(e) => { e.preventDefault(); actions.logCall(client, note.trim()); onClose() }}>
        {!clientId && <label>לקוח<select value={client} onChange={(e) => setClient(e.target.value)}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        <label>סיכום השיחה<textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="על מה דיברתם ומה הצעד הבא" /></label>
        <p className="dm-form__note">השיחה נרשמת ביומן הפעילות של הדמו בלבד.</p>
        <div className="dm-form__acts"><button type="button" className="dm-btn dm-btn--ghost" onClick={onClose}>ביטול</button><button type="submit" className="dm-btn dm-btn--lime">שמירת התיעוד</button></div>
      </form>
    </Dialog>
  )
}

export function UploadDialog({ clientId, onClose }: { clientId?: string; onClose: () => void }) {
  const docs = useDemo((s) => s.docs)
  const clients = useDemo((s) => s.clients)
  const pending = docs.filter((d) => d.status === 'missing' && (!clientId || d.clientId === clientId))
  const [doc, setDoc] = useState(pending[0]?.id ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [err, setErr] = useState('')
  return (
    <Dialog title="העלאת מסמך" onClose={onClose}>
      {pending.length === 0 ? (
        <div className="dm-form"><p className="dm-form__note">אין מסמכים חסרים{clientId ? ' ללקוח הזה' : ''}. אפשר לבקש מסמך חדש ממסך המסמכים.</p><div className="dm-form__acts"><button type="button" className="dm-btn dm-btn--lime" onClick={onClose}>סגירה</button></div></div>
      ) : (
        <form className="dm-form" onSubmit={(e) => { e.preventDefault(); if (!file) return setErr('נא לבחור קובץ'); actions.setDocStatus(doc, 'review', file.name); onClose() }}>
          <label>למסמך<select value={doc} onChange={(e) => setDoc(e.target.value)}>{pending.map((d) => <option key={d.id} value={d.id}>{d.type} · {clients.find((c) => c.id === d.clientId)?.name}</option>)}</select></label>
          <label className="dm-drop">
            <Ico n="upload" s={26} />
            <span>{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : 'בחירת קובץ מהמחשב'}</span>
            <input type="file" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setErr('') }} aria-describedby="dm-up-note" />
          </label>
          {err && <p className="dm-form__err">{err}</p>}
          <p className="dm-form__note" id="dm-up-note">הקובץ לא עוזב את הדפדפן: הדמו רושם רק את שם הקובץ ומעביר את המסמך לבדיקה.</p>
          <div className="dm-form__acts"><button type="button" className="dm-btn dm-btn--ghost" onClick={onClose}>ביטול</button><button type="submit" className="dm-btn dm-btn--lime">שיוך הקובץ</button></div>
        </form>
      )}
    </Dialog>
  )
}

export function NewClientDialog({ onClose }: { onClose: () => void }) {
  const nav = useNavigate()
  const [name, setName] = useState('')
  const [type, setType] = useState<FileType>('עוסק מורשה')
  const [mgr, setMgr] = useState<StaffId>('dani')
  const [err, setErr] = useState('')
  return (
    <Dialog title="לקוח חדש" onClose={onClose}>
      <form className="dm-form" onSubmit={(e) => { e.preventDefault(); if (name.trim().length < 2) return setErr('נא לכתוב שם עסק'); const id = actions.addClient(name.trim(), type, mgr); onClose(); nav(`/demo/clients/${id}`) }} noValidate>
        <label>שם העסק<input value={name} onChange={(e) => { setName(e.target.value); setErr('') }} aria-invalid={!!err} /></label>
        {err && <p className="dm-form__err">{err}</p>}
        <div className="dm-form__row">
          <label>סוג תיק<select value={type} onChange={(e) => setType(e.target.value as FileType)}><option>עוסק מורשה</option><option>חברה בע"מ</option><option>עוסק פטור</option></select></label>
          <label>מנהל תיק<select value={mgr} onChange={(e) => setMgr(e.target.value as StaffId)}>{staffOptions().map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}</select></label>
        </div>
        <div className="dm-form__acts"><button type="button" className="dm-btn dm-btn--ghost" onClick={onClose}>ביטול</button><button type="submit" className="dm-btn dm-btn--lime">פתיחת תיק</button></div>
      </form>
    </Dialog>
  )
}

/* ───────── task table (overview "לטיפול היום", client tasks, tasks screen) ───────── */
export function TaskTable({ tasks, showClient = true, compact = false, label }: { tasks: Task[]; showClient?: boolean; compact?: boolean; label: string }) {
  const clients = useDemo((s) => s.clients)
  const nav = useNavigate()
  const dot = (t: Task) => (t.status === 'urgent' ? 'red' : t.status === 'in_progress' ? 'amber' : 'grey')
  if (!tasks.length) return <p className="dm-empty">אין משימות להצגה בסינון הזה.</p>
  return (
    <div className="dm-tablewrap">
      <table className={`dm-table dm-table--tasks${compact ? ' is-compact' : ''}`} aria-label={label}>
        <thead>
          <tr>
            <th className="c-chk"><span className="sr-only">סימון</span></th>
            {showClient && <th>לקוח</th>}
            <th>{showClient ? 'נושא' : 'משימה'}</th>
            <th>אחראי</th>
            <th>{showClient ? 'תאריך יעד פנימי' : 'תאריך יעד'}</th>
            <th>סטטוס</th>
            <th className="c-act"><span className="sr-only">פעולות</span></th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((t) => {
            const c = clients.find((x) => x.id === t.clientId)!
            return (
              <tr key={t.id} className={t.status === 'done' ? 'is-done' : ''}>
                <td className="c-chk"><Check checked={t.status === 'done'} onChange={() => actions.toggleTask(t.id)} label={`סימון "${t.title}" כהושלמה`} /></td>
                {showClient && <td><button type="button" className="dm-link" onClick={() => nav(`/demo/clients/${c.id}`)}>{c.name}</button></td>}
                <td className="c-title">{t.title}</td>
                <td><span className="dm-who"><Avatar src={STAFF[t.staff].img} size={compact ? 32 : 34} /><span>{STAFF[t.staff].name}</span></span></td>
                <td><span className="dm-date">{showClient && <i className={`dm-dot dm-dot--${dot(t)}`} />}{fmt(t.due)}</span></td>
                <td><TaskStatusPill t={t} /></td>
                <td className="c-act">
                  <RowMenu label={`פעולות למשימה "${t.title}"`} items={[
                    { t: t.status === 'done' ? 'החזרה לפתוחה' : 'סימון כהושלמה', on: () => actions.toggleTask(t.id) },
                    { t: 'מעבר לתיק הלקוח', on: () => nav(`/demo/clients/${c.id}?tab=tasks`) },
                  ]} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export const openTasks = (tasks: Task[]) => tasks.filter(open)
