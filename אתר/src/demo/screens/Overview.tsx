import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { actions, useDemo, STAFF, TODAY, OFFICE, dayLabel, shift, daysBetween, open } from '../data'
import { Avatar, Ico, Select } from '../ui'
import { ME, Panel, SearchBar, Stat, TaskTable, AddTaskDialog, UploadDialog, CallDialog, NewClientDialog } from '../parts'

type Dlg = null | 'task' | 'upload' | 'call' | 'client'

export function Overview() {
  const nav = useNavigate()
  const clients = useDemo((s) => s.clients)
  const docs = useDemo((s) => s.docs)
  const tasks = useDemo((s) => s.tasks)
  const activity = useDemo((s) => s.activity)
  const [day, setDay] = useState(TODAY)
  const [scope, setScope] = useState<'all' | 'urgent' | 'mine'>('all')
  const [dlg, setDlg] = useState<Dlg>(null)

  const missing = docs.filter((d) => d.status === 'missing')
  const openT = tasks.filter(open)
  const today = useMemo(() => openT
    .filter((t) => t.due >= day && (scope === 'all' || (scope === 'urgent' ? t.status === 'urgent' : t.staff === ME.id)))
    .sort((a, b) => a.due.localeCompare(b.due) || (a.status === 'urgent' ? -1 : 1))
    .slice(0, 7), [openT, day, scope])
  const waiting = [...missing].sort((a, b) => a.requested.localeCompare(b.requested))
  const team = Object.values(STAFF).filter((s) => s.team)
  const load = team.map((s) => ({ s, n: openT.filter((t) => t.staff === s.id).length }))
  const max = Math.max(...load.map((l) => l.n), 1)
  const ACT_ICON = { doc: 'fileText', task: 'check', comment: 'msg', mail: 'mail', call: 'phone', request: 'send' } as const
  const recent = activity.filter((a) => a.img).slice(0, 3)

  return (
    <>
      <main className="dm-main dm-ov" id="dm-main">
        <div className="dm-top"><SearchBar placeholder="חיפוש לקוחות, מסמכים, משימות, אנשי קשר..." /></div>
        <header className="dm-head">
          <h1>בוקר טוב, נועה.</h1>
          <p>כל מה שדורש טיפול במשרד, במקום אחד.</p>
          <button type="button" className="dm-btn dm-btn--lime dm-head__cta" onClick={() => setDlg('task')}><Ico n="plus" s={20} stroke={2.2} />משימה חדשה</button>
        </header>

        <div className="dm-stats">
          <Stat label="לקוחות פעילים" value={clients.length} icon="users" tone="green" />
          <Stat label="מסמכים חסרים" value={missing.length} icon="fileText" tone="red" />
          <Stat label="משימות פתוחות" value={openT.length} icon="check" tone="amber" />
          <Stat label="חיובים ממתינים" value={clients.filter((c) => c.billing === 'pending').length} icon="card" tone="blue" />
        </div>

        <Panel className="dm-today" title="לטיפול היום" icon="cal" action={
          <div className="dm-today__tools">
            <div className="dm-daynav glass-chip">
              <button type="button" className="dm-icobtn" aria-label="יום קודם" onClick={() => setDay(shift(day, -1))}><Ico n="chevR" s={16} /></button>
              <span aria-live="polite">{dayLabel(day)}</span>
              <button type="button" className="dm-icobtn" aria-label="יום הבא" onClick={() => setDay(shift(day, 1))}><Ico n="chevL" s={16} /></button>
            </div>
            <Select label="סינון משימות" value={scope} onChange={setScope} className="glass-chip" options={[{ v: 'all', t: 'כל המשימות' }, { v: 'urgent', t: 'דחופות בלבד' }, { v: 'mine', t: 'המשימות שלי' }]} />
          </div>
        }>
          <TaskTable tasks={today} label="משימות לטיפול" compact />
        </Panel>

        <div className="dm-ov__bottom">
          <Panel className="dm-recent" title="פעילות אחרונה" icon="clock" action={<button type="button" className="dm-ulink" onClick={() => nav('/demo/clients/c1?tab=comms')}>הצג הכל</button>}>
            <ul className="dm-recent__list">
              {recent.map((a) => {
                const c = clients.find((x) => x.id === a.clientId)
                return (
                  <li key={a.id}>
                    <Avatar src={a.img!} size={34} />
                    <span className="dm-recent__t"><b>{a.title}</b><small>{c?.name}</small></span>
                    <span className="dm-recent__ico"><Ico n={ACT_ICON[a.kind]} s={18} /></span>
                    <time>{a.at.slice(11)}</time>
                  </li>
                )
              })}
            </ul>
          </Panel>
          <Panel className="dm-chart" title="עומס משימות לפי צוות" action={<span className="dm-select glass-chip is-static">אוקטובר 2026<Ico n="chevD" s={16} /></span>}>
            <div className="dm-bars" role="img" aria-label={`משימות פתוחות לפי עובד: ${load.map((l) => `${l.s.name} ${l.n}`).join(', ')}`}>
              {load.map(({ s, n }) => (
                <div className="dm-bars__col" key={s.id}>
                  <span className="dm-bars__track"><b>{n}</b><i style={{ height: `${(n / max) * 100}%` }} /></span>
                  <small>{s.name}</small>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </main>

      <aside className="dm-panel" aria-label="פרופיל ומעקב">
        <section className="dm-card glass dm-me">
          <div className="dm-me__top">
            <span className="dm-live"><i />לקוח פעיל</span>
            <span className="dm-me__ctl">
              <button type="button" className="dm-icobtn" aria-label="סגירת הפרופיל" onClick={() => actions.toast('הכרטיס נשאר פתוח בדמו')}><Ico n="x" s={20} /></button>
              <button type="button" className="dm-icobtn" aria-label="אפשרויות" onClick={() => actions.toast('אין אפשרויות נוספות בדמו')}><Ico n="more" s={20} /></button>
            </span>
          </div>
          <div className="dm-me__id">
            <Avatar src={ME.img} size={106} />
            <span><b>{ME.name}</b><small>שותפה מנהלת</small><small>רואת חשבון, משרד {OFFICE.name}</small></span>
          </div>
          <div className="dm-acts">
            {[['user', 'פרופיל'], ['phone', 'שיחה'], ['check', 'משימה'], ['mail', 'הודעות'], ['moreH', 'עוד']].map(([i, t]) => (
              <button key={t} type="button" className="dm-act" onClick={() => (t === 'משימה' ? setDlg('task') : actions.toast(`"${t}" אינו פעיל בדמו`))}><span><Ico n={i} s={22} /></span>{t}</button>
            ))}
          </div>
        </section>

        <Panel className="dm-wait" title="ממתינים ללקוחות" icon="clock" action={<span className="dm-wait__n"><b>{waiting.length}</b><button type="button" className="dm-icobtn" aria-label="לכל המסמכים החסרים" onClick={() => nav('/demo/documents?f=missing')}><Ico n="chevL" s={16} /></button></span>}>
          <ul className="dm-wait__list">
            {waiting.slice(0, 3).map((d) => {
              const c = clients.find((x) => x.id === d.clientId)!
              const days = daysBetween(d.requested, TODAY)
              return (
                <li key={d.id}>
                  <button type="button" onClick={() => nav(`/demo/documents?doc=${d.id}`)}>
                    <span className="dm-wait__ico"><Ico n="fileText" s={20} /></span>
                    <span className="dm-wait__t"><b>{d.type} – {d.period}</b><small>{c.name}</small></span>
                    <span className={`dm-pill dm-pill--${days >= 7 ? 'red' : days >= 4 ? 'amber' : 'grey'}`}>{days} ימים</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <button type="button" className="dm-ulink dm-wait__all" onClick={() => nav('/demo/documents?f=missing')}>הצג הכל</button>
        </Panel>

        <Panel className="dm-short" title="קיצורי דרך" icon="layers">
          <div className="dm-short__grid">
            <button type="button" onClick={() => setDlg('client')}><span><Ico n="userPlus" s={22} /></span>לקוח חדש</button>
            <button type="button" onClick={() => setDlg('upload')}><span><Ico n="upload" s={22} /></span>העלאת מסמך</button>
            <button type="button" onClick={() => setDlg('task')}><span><Ico n="check" s={22} /></span>משימה חדשה</button>
            <button type="button" onClick={() => setDlg('call')}><span><Ico n="phone" s={22} /></span>תיעוד שיחה</button>
          </div>
        </Panel>
      </aside>

      {dlg === 'task' && <AddTaskDialog onClose={() => setDlg(null)} />}
      {dlg === 'upload' && <UploadDialog onClose={() => setDlg(null)} />}
      {dlg === 'call' && <CallDialog onClose={() => setDlg(null)} />}
      {dlg === 'client' && <NewClientDialog onClose={() => setDlg(null)} />}
    </>
  )
}
