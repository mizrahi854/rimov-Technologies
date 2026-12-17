import { useMemo, useState } from 'react'
import { useDemo, STAFF, TASK_LABEL, open, type TaskStatus } from '../data'
import { Avatar, Ico, Select } from '../ui'
import { Panel, SearchBar, TaskTable, UserStrip, AddTaskDialog, staffOptions } from '../parts'

const SEG: { k: 'open' | TaskStatus; t: string }[] = [
  { k: 'open', t: 'כל הפתוחות' }, { k: 'urgent', t: TASK_LABEL.urgent }, { k: 'in_progress', t: TASK_LABEL.in_progress }, { k: 'waiting', t: TASK_LABEL.waiting }, { k: 'done', t: TASK_LABEL.done },
]

export function Tasks() {
  const tasks = useDemo((s) => s.tasks)
  const [seg, setSeg] = useState<'open' | TaskStatus>('open')
  const [who, setWho] = useState('all')
  const [q, setQ] = useState('')
  const [add, setAdd] = useState(false)
  const list = useMemo(() => tasks
    .filter((t) => (seg === 'open' ? open(t) : t.status === seg) && (who === 'all' || t.staff === who) && (!q.trim() || t.title.includes(q.trim())))
    .sort((a, b) => a.due.localeCompare(b.due)), [tasks, seg, who, q])
  const openT = tasks.filter(open)
  const team = Object.values(STAFF)
  return (
    <>
      <main className="dm-main dm-tasks" id="dm-main">
        <div className="dm-top"><SearchBar placeholder="חיפוש משימות..." value={q} onChange={setQ} /></div>
        <header className="dm-head dm-head--docs">
          <h1>משימות המשרד</h1>
          <p>מי מטפל במה, ומה צריך לקרות השבוע.</p>
          <button type="button" className="dm-btn dm-btn--lime dm-btn--xl" onClick={() => setAdd(true)}><Ico n="plus" s={24} stroke={2.2} />משימה חדשה</button>
        </header>
        <div className="dm-seg glass" role="group" aria-label="סינון לפי סטטוס">
          {SEG.map((x) => (
            <button key={x.k} type="button" aria-pressed={seg === x.k} className={`dm-seg__b${seg === x.k ? ' is-on' : ''}`} onClick={() => setSeg(x.k)}>
              {x.t}<span className="dm-seg__n">{x.k === 'open' ? openT.length : tasks.filter((t) => t.status === x.k).length}</span>
            </button>
          ))}
        </div>
        <Panel className="dm-full dm-tasks__table" title={`${list.length} משימות`} action={<Select label="סינון לפי אחראי" value={who} onChange={setWho} className="glass-chip" options={staffOptions('כל הצוות')} />}>
          <TaskTable tasks={list} label="משימות המשרד" />
        </Panel>
      </main>
      <aside className="dm-panel" aria-label="עומס הצוות">
        <UserStrip />
        <Panel className="dm-teamload" title="משימות פתוחות לפי אחראי" icon="team">
          <ul>
            {team.map((s) => {
              const n = openT.filter((t) => t.staff === s.id).length
              return (
                <li key={s.id}>
                  <button type="button" aria-pressed={who === s.id} onClick={() => setWho(who === s.id ? 'all' : s.id)}>
                    <Avatar src={s.img} size={36} /><span><b>{s.name}</b><small>{s.role}</small></span><em>{n}</em>
                  </button>
                </li>
              )
            })}
          </ul>
        </Panel>
      </aside>
      {add && <AddTaskDialog onClose={() => setAdd(false)} />}
    </>
  )
}
