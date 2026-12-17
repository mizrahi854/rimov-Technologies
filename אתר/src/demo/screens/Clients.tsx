import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { actions, useDemo, STAFF, TODAY, STATUS_TONE, TYPE_TONE, fmt, missingOf, openOf, daysBetween, monthName, open, type ClientStatus, type FileType } from '../data'
import { Avatar, Check, ClientLogo, Ico, Num, Pill, Select } from '../ui'
import { Panel, RowMenu, SearchBar, Stat, UserStrip, NewClientDialog, AddTaskDialog, CallDialog, staffOptions } from '../parts'

export function Clients() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const clients = useDemo((s) => s.clients)
  const docs = useDemo((s) => s.docs)
  const tasks = useDemo((s) => s.tasks)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'all' | ClientStatus>('all')
  const [type, setType] = useState<'all' | FileType>('all')
  const [mgr, setMgr] = useState('all')
  const [docF, setDocF] = useState<'all' | 'missing' | 'none'>('all')
  const [per, setPer] = useState('8')
  const [page, setPage] = useState(1)
  const [sel, setSel] = useState('c1')
  const [checked, setChecked] = useState<Set<string>>(new Set(['c1']))
  const [dlg, setDlg] = useState<null | 'client' | 'task' | 'call'>(null)
  const filters = useRef<HTMLDivElement>(null)

  useEffect(() => { if (params.get('filter')) filters.current?.querySelector('select')?.focus() }, [params])

  const rows = useMemo(() => clients.filter((c) =>
    (!q.trim() || c.name.includes(q.trim()) || c.field.includes(q.trim())) &&
    (status === 'all' || c.status === status) && (type === 'all' || c.type === type) && (mgr === 'all' || c.manager === mgr) &&
    (docF === 'all' || (docF === 'missing' ? missingOf(docs, c.id) > 0 : missingOf(docs, c.id) === 0)),
  ), [clients, docs, q, status, type, mgr, docF])
  const size = +per
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const cur = Math.min(page, pages)
  const shown = rows.slice((cur - 1) * size, cur * size)
  useEffect(() => setPage(1), [q, status, type, mgr, docF, per])

  const c = clients.find((x) => x.id === sel) ?? clients[0]
  const cMissing = docs.filter((d) => d.clientId === c.id && d.status === 'missing')
  const next = tasks.filter((t) => t.clientId === c.id && open(t)).sort((a, b) => a.due.localeCompare(b.due))[0]
  const recent = clients.filter((x) => daysBetween(x.lastContact, TODAY) <= 7).length
  const allMissing = docs.filter((d) => d.status === 'missing')
  const openT = tasks.filter(open)
  const toggle = (id: string) => setChecked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  return (
    <>
      <main className="dm-main dm-cl" id="dm-main">
        <div className="dm-top"><SearchBar placeholder="חיפוש לקוחות, מסמכים, משימות..." value={q} onChange={setQ} /></div>
        <header className="dm-head">
          <h1>לקוחות המשרד</h1>
          <p>ניהול כלל לקוחות המשרד, מעקב משימות, מסמכים וסטטוס תיקים.</p>
        </header>
        <div className="dm-stats dm-stats--foot">
          <Stat label="קשר לאחרונה (7 ימים)" value={recent} icon="clock" foot={<><em className="up"><Ico n="arrowL" s={14} className="rot-up" />{Math.round((recent / clients.length) * 100)}%</em>מהלקוחות</>} />
          <Stat label="מסמכים חסרים" value={allMissing.length} icon="file" foot={<><em className="dn">{new Set(allMissing.map((d) => d.clientId)).size}</em>לקוחות ממתינים</>} />
          <Stat label="משימות פתוחות" value={openT.length} icon="check" foot={<><em className="bad">{openT.filter((t) => t.status === 'urgent').length}</em>דחופות</>} />
          <Stat label='סה"כ לקוחות' value={clients.length} icon="users" foot={<><em className="up">+{clients.filter((x) => x.since >= '2026-10').length}</em>נפתחו החודש</>} />
        </div>

        <Panel className="dm-cltable">
          <div className="dm-filters" ref={filters}>
            <Select label="מצב תיק" value={status} onChange={setStatus} className="is-lime" options={[{ v: 'all', t: 'כל הלקוחות' }, { v: 'בטיפול', t: 'בטיפול' }, { v: 'תקין', t: 'תקין' }, { v: 'ממתין ללקוח', t: 'ממתין ללקוח' }]} />
            <Select label="סוג תיק" value={type} onChange={setType} options={[{ v: 'all', t: 'כל סוגי התיקים' }, { v: 'עוסק מורשה', t: 'עוסק מורשה' }, { v: 'חברה בע"מ', t: 'חברה בע"מ' }, { v: 'עוסק פטור', t: 'עוסק פטור' }]} />
            <Select label="מנהל תיק" value={mgr} onChange={setMgr} options={staffOptions('כל מנהלי התיקים')} />
            <Select label="מסמכים" value={docF} onChange={setDocF} options={[{ v: 'all', t: 'כל המסמכים' }, { v: 'missing', t: 'עם מסמכים חסרים' }, { v: 'none', t: 'ללא חוסרים' }]} />
            <span className="dm-filters__count" aria-live="polite">סה״כ {rows.length} לקוחות</span>
            <button type="button" className="dm-btn dm-btn--lime" onClick={() => setDlg('client')}><Ico n="plus" s={20} stroke={2.2} />לקוח חדש</button>
          </div>
          <div className="dm-tablewrap">
            <table className="dm-table dm-table--clients" aria-label="לקוחות המשרד">
              <thead>
                <tr>
                  <th className="c-chk"><Check checked={shown.length > 0 && shown.every((r) => checked.has(r.id))} onChange={() => setChecked((s) => (shown.every((r) => s.has(r.id)) ? new Set() : new Set(shown.map((r) => r.id))))} label="סימון כל הלקוחות בעמוד" /></th>
                  <th>שם הלקוח</th><th>סוג תיק</th><th>מנהל תיק</th><th>מסמכים חסרים</th><th>משימות פתוחות</th><th>קשר אחרון</th><th>מצב תיק</th>
                  <th className="c-act"><span className="sr-only">פעולות</span></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const m = missingOf(docs, r.id), o = openOf(tasks, r.id)
                  return (
                    <tr key={r.id} className={r.id === sel ? 'is-sel' : ''} onClick={(e) => { if (!(e.target as HTMLElement).closest('button, input, select, label')) setSel(r.id) }}>
                      <td className="c-chk"><Check checked={checked.has(r.id)} onChange={() => toggle(r.id)} label={`סימון ${r.name}`} /></td>
                      <td><span className="dm-client"><ClientLogo logo={r.logo} size={36} /><button type="button" className="dm-link" onClick={() => nav(`/demo/clients/${r.id}`)}>{r.name}</button></span></td>
                      <td><Pill tone={TYPE_TONE[r.type]}>{r.type}</Pill></td>
                      <td><span className="dm-who"><Avatar src={STAFF[r.manager].img} size={36} /><span>{STAFF[r.manager].name}</span></span></td>
                      <td><Num tone={m ? 'red' : 'grey'}>{m}</Num></td>
                      <td><Num tone={o ? 'red' : 'grey'}>{o}</Num></td>
                      <td>{fmt(r.lastContact)}</td>
                      <td><Pill tone={STATUS_TONE[r.status]}>{r.status}</Pill></td>
                      <td className="c-act"><RowMenu label={`פעולות ל${r.name}`} items={[
                        { t: 'פתיחת תיק הלקוח', on: () => nav(`/demo/clients/${r.id}`) },
                        { t: 'הצגה בחלונית', on: () => setSel(r.id) },
                        { t: 'מסמכים של הלקוח', on: () => nav(`/demo/clients/${r.id}?tab=docs`) },
                      ]} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!shown.length && <p className="dm-empty">לא נמצאו לקוחות שמתאימים לסינון. <button type="button" className="dm-ulink" onClick={() => { setQ(''); setStatus('all'); setType('all'); setMgr('all'); setDocF('all') }}>ניקוי הסינון</button></p>}
          </div>
          <div className="dm-pager">
            <label className="dm-pager__size">לקוחות בעמוד<Select label="לקוחות בעמוד" value={per} onChange={setPer} options={['8', '12', '24'].map((v) => ({ v, t: v }))} /></label>
            <span className="dm-pager__info">מציג {rows.length ? (cur - 1) * size + 1 : 0}–{Math.min(cur * size, rows.length)} מתוך {rows.length} לקוחות</span>
            <nav className="dm-pager__nav" aria-label="עמודים">
              <button type="button" className="dm-pg" aria-label="עמוד קודם" disabled={cur === 1} onClick={() => setPage(cur - 1)}><Ico n="chevL" s={18} /></button>
              {Array.from({ length: pages }, (_, i) => i + 1).slice(0, 5).map((p) => (
                <button key={p} type="button" className={`dm-pg${p === cur ? ' is-on' : ''}`} aria-current={p === cur ? 'page' : undefined} onClick={() => setPage(p)}>{p}</button>
              ))}
              <button type="button" className="dm-pg" aria-label="עמוד הבא" disabled={cur === pages} onClick={() => setPage(cur + 1)}><Ico n="chevR" s={18} /></button>
            </nav>
          </div>
        </Panel>
      </main>

      <aside className="dm-panel" aria-label={`תצוגה מקדימה: ${c.name}`}>
        <UserStrip />
        <section className="dm-card glass dm-peek">
          <div className="dm-peek__top">
            <button type="button" className="dm-icobtn dm-peek__go" aria-label={`פתיחת התיק של ${c.name}`} onClick={() => nav(`/demo/clients/${c.id}`)}><Ico n="arrowL" s={22} /></button>
            <RowMenu label="עוד פעולה" className="dm-chipbtn" trigger={<><Ico n="moreH" s={20} />עוד פעולה</>} items={[{ t: 'הוספת משימה', on: () => setDlg('task') }, { t: 'תיעוד שיחה', on: () => setDlg('call') }, { t: 'בקשת מסמכים (דמו)', on: () => actions.requestDocs(c.id) }]} />
          </div>
          <div className="dm-peek__id">
            <ClientLogo logo={c.logo} size={74} />
            <span><b><i className="dm-online" />{c.name}</b><small>{c.field}</small></span>
          </div>
          <div className="dm-acts dm-acts--sm">
            {[['mailSlash', 'מייל'], ['phone', 'שיחה'], ['mail', 'משימה'], ['fileText', 'מסמך'], ['moreH', 'עוד']].map(([i, t]) => (
              <button key={t} type="button" className="dm-act" onClick={() => (t === 'משימה' ? setDlg('task') : t === 'שיחה' ? setDlg('call') : t === 'מסמך' ? nav(`/demo/clients/${c.id}?tab=docs`) : t === 'עוד' ? nav(`/demo/clients/${c.id}`) : actions.toast('בדמו לא נשלחים מיילים'))}><span><Ico n={i} s={22} /></span>{t}</button>
            ))}
          </div>
          <div className="dm-peek__body">
            <h3>פרטי לקוח</h3>
            <dl className="dm-kv">
              <dt>סוג תיק</dt><dd><Pill tone={TYPE_TONE[c.type]}>{c.type}</Pill></dd>
              <dt>מנהל תיק</dt><dd><span className="dm-who dm-who--sm"><Avatar src={STAFF[c.manager].img} size={30} />{STAFF[c.manager].name}</span></dd>
              <dt>תקופת דיווח נוכחית</dt><dd><Ico n="calSm" s={18} />אוקטובר 2026</dd>
              <dt>מספר לקוח</dt><dd><Ico n="tag" s={18} />{c.num}</dd>
              <dt>תאריך הצטרפות</dt><dd><Ico n="calSm" s={18} />{monthName(c.since)}</dd>
            </dl>
            <h3>מסמכים חסרים ({cMissing.length})</h3>
            {cMissing.length ? (
              <ul className="dm-misslist">
                {cMissing.slice(0, 3).map((d) => (
                  <li key={d.id}><Ico n="fileText" s={19} /><span>{d.type} – {d.period}</span><i className="dm-dot dm-dot--red" />
                    <RowMenu label={`פעולות למסמך ${d.type}`} items={[{ t: 'סימון כהתקבל', on: () => actions.setDocStatus(d.id, 'received') }, { t: 'שליחת תזכורת (דמו)', on: () => actions.remind(d.id) }, { t: 'פתיחה במעקב מסמכים', on: () => nav(`/demo/documents?doc=${d.id}`) }]} />
                  </li>
                ))}
              </ul>
            ) : <p className="dm-empty dm-empty--sm">אין מסמכים חסרים.</p>}
            <h3>המשימה הבאה</h3>
            {next ? (
              <button type="button" className="dm-next" onClick={() => nav(`/demo/clients/${c.id}?tab=tasks`)}>
                <span className="dm-next__ico"><Ico n="check" s={24} /></span>
                <span><b>{next.title}</b><small><Ico n="calSm" s={16} />{fmt(next.due)}</small></span>
                <Ico n="chevL" s={18} />
              </button>
            ) : <p className="dm-empty dm-empty--sm">אין משימות פתוחות.</p>}
          </div>
        </section>
      </aside>
      {dlg === 'client' && <NewClientDialog onClose={() => setDlg(null)} />}
      {dlg === 'task' && <AddTaskDialog clientId={c.id} onClose={() => setDlg(null)} />}
      {dlg === 'call' && <CallDialog clientId={c.id} onClose={() => setDlg(null)} />}
    </>
  )
}
