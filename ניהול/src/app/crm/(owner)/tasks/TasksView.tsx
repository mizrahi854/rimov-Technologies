'use client';

import { AlarmClock, CalendarClock, MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { TASK_STATUS, fromLocalInput, relDay, time, toLocalInput } from '@/lib/crm/format';
import type { Reminder, Task } from '@/lib/crm/types';
import { setTaskStatus, toggleChecklist } from '../../actions';
import { ReminderButtons, TaskCheck } from '../../_components/bits';
import { NewTaskButton, ReminderDialog, TaskDialog } from '../../_components/forms';
import { Button, Dialog, Empty, Field, Input, Tabs, useAction } from '../../_components/ui';

type View = 'today' | 'overdue' | 'waiting' | 'open' | 'done';

export function TasksView({ view, tasks, reminders, clients, openId }: { view: View; tasks: Task[]; reminders: Reminder[]; clients: { id: string; name: string }[]; openId: string | null }) {
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const [open, setOpen] = useState<string | null>(openId);
  const [menu, setMenu] = useState<Task | null>(null);
  const [rem, setRem] = useState(false);
  const task = tasks.find((t) => t.id === open);
  return (
    <>
      <div className="between" style={{ marginBottom: 16 }}>
        <Tabs<View> label="תצוגת משימות" value={view} onChange={(v) => router.push(`/crm/tasks?view=${v}`)} items={[
          { value: 'today', label: 'היום' }, { value: 'overdue', label: 'באיחור' }, { value: 'waiting', label: 'מחכה ללקוח' }, { value: 'open', label: 'הכל' }, { value: 'done', label: 'בוצעו' },
        ]} />
        <div className="row">
          <Button variant="ghost" onClick={() => setRem(true)}><AlarmClock aria-hidden />תזכורת</Button>
          <NewTaskButton ctx={{ clients }} variant="primary" label="משימה חדשה" />
        </div>
      </div>

      {reminders.length && view !== 'done' && view !== 'waiting' ? (
        <section className="card" style={{ marginBottom: 16 }}>
          <div className="card__head"><h2 className="h3">תזכורות</h2><span className="end bdg">{reminders.length}</span></div>
          <div className="list">{reminders.map((r) => (
            <div key={r.id} className="li">
              <span className="li__main"><span className="li__title">{r.label}</span>
                <span className="li__sub" style={Date.parse(r.dueAt) < now ? { color: 'var(--c-err)' } : undefined}>{relDay(r.dueAt)} {time(r.dueAt)}
                  {r.clientName ? <> · <Link className="link" href={`/crm/clients/${r.clientId}`}>{r.clientName}</Link></> : ''}</span></span>
              <ReminderButtons id={r.id} />
            </div>))}</div>
        </section>
      ) : null}

      <section className="card">
        {tasks.length ? <div className="list">{tasks.map((t) => (
          <div key={t.id} className="li">
            <TaskCheck id={t.id} done={t.status === 'done'} title={t.title} />
            <button className="li__main" style={{ background: 'none', border: 0, textAlign: 'start', font: 'inherit', color: 'inherit', cursor: 'pointer' }} onClick={() => setOpen(t.id)}>
              <span className="li__title">{t.title}</span>
              <span className="li__sub">
                {t.dueAt ? <span style={t.overdue ? { color: 'var(--c-err)', fontWeight: 500 } : undefined}>{relDay(t.dueAt)} {time(t.dueAt)}</span> : 'בלי מועד'}
                {t.clientName ? ` · ${t.clientName}` : ' · משימה חופשית'}{t.projectTitle ? ` · ${t.projectTitle}` : ''}{t.assigneeName ? ` · אצל ${t.assigneeName}` : ''}
                {t.checklist.length ? ` · ${t.checklist.filter((c) => c.checked).length}/${t.checklist.length}` : ''}
              </span>
            </button>
            <span className="li__end">
              <span className={`bdg ${t.status === 'waiting_client' ? 'bdg--warn' : t.status === 'done' ? 'bdg--ok' : ''}`}>{TASK_STATUS[t.status]}</span>
              <Button size="sm" variant="ghost" icon onClick={() => setMenu(t)} aria-label={`פעולות: ${t.title}`}><MoreHorizontal aria-hidden /></Button>
            </span>
          </div>))}</div>
          : <Empty center title={{ today: 'אין משימות להיום', overdue: 'אין משימות באיחור', waiting: 'אין משימות שמחכות ללקוח', open: 'אין משימות פתוחות', done: 'לא בוצעו משימות ב־30 הימים האחרונים' }[view]}>
            {view === 'open' ? 'צור משימה חופשית או משימה בתוך פרויקט.' : null}</Empty>}
      </section>

      {task ? <TaskSheet task={task} onClose={() => setOpen(null)} clients={clients} /> : null}
      {menu ? <TaskMenu task={menu} onClose={() => setMenu(null)} /> : null}
      {rem ? <ReminderDialog open onClose={() => setRem(false)} clients={clients} /> : null}
    </>
  );
}

/** Open task: check items, or edit everything. */
function TaskSheet({ task, onClose, clients }: { task: Task; onClose: () => void; clients: { id: string; name: string }[] }) {
  const [edit, setEdit] = useState(false);
  const { run, pending } = useAction();
  if (edit) return <TaskDialog open onClose={onClose} task={task} ctx={{ clientId: task.clientId, projectId: task.projectId, clients }} />;
  return (
    <Dialog open onClose={onClose} title={task.title} footer={<><Button variant="primary" busy={pending} disabled={task.status === 'done'}
      onClick={async () => { const r = await run(() => setTaskStatus(task.id, 'done'), { ok: 'בוצע' }); if (r.ok) onClose(); }}>סימון כבוצעה</Button>
      <Button variant="ghost" onClick={() => setEdit(true)}>עריכה</Button></>}>
      <div className="stack">
        <p className="small muted">{task.dueAt ? `${relDay(task.dueAt)} ${time(task.dueAt)}` : 'בלי מועד'}{task.clientName ? ` · ${task.clientName}` : ''}{task.assigneeName ? ` · אצל ${task.assigneeName} בפורטל` : ''}</p>
        {task.description ? <p className="tl__note">{task.description}</p> : null}
        {task.checklist.length ? <div className="stack" style={{ gap: 4 }} role="group" aria-label="צ׳קליסט">
          {task.checklist.map((c) => (
            <label key={c.id} className="cc"><input type="checkbox" checked={c.checked} disabled={pending}
              onChange={(e) => run(() => toggleChecklist(c.id, e.target.checked))} />{c.label}{c.required ? <span className="bdg bdg--line">חובה</span> : null}</label>))}
        </div> : null}
        {task.projectId ? <Link className="link small" href={`/crm/projects/${task.projectId}`}>לפרויקט {task.projectTitle}</Link> : null}
      </div>
    </Dialog>
  );
}

function TaskMenu({ task, onClose }: { task: Task; onClose: () => void }) {
  const { run, pending } = useAction();
  const [date, setDate] = useState(() => toLocalInput(task.dueAt ?? new Date(Date.now() + 864e5).toISOString()));
  const act = async (s: string, due: string | null = null) => { const r = await run(() => setTaskStatus(task.id, s, due), { ok: 'עודכן' }); if (r.ok) onClose(); };
  return (
    <Dialog open onClose={onClose} title={task.title}>
      <div className="stack">
        <div className="list card">
          {task.status !== 'in_progress' ? <button className="li" disabled={pending} onClick={() => act('in_progress')}><span className="li__main li__title">בביצוע</span></button> : null}
          {task.status !== 'waiting_client' ? <button className="li" disabled={pending} onClick={() => act('waiting_client')}><span className="li__main li__title">מחכה ללקוח</span></button> : null}
          {task.status !== 'open' ? <button className="li" disabled={pending} onClick={() => act('open')}><span className="li__main li__title">פתוחה</span></button> : null}
          <button className="li" disabled={pending} onClick={() => { if (confirm('לבטל את המשימה?')) void act('cancelled'); }}><span className="li__main li__title" style={{ color: 'var(--c-err)' }}>ביטול משימה</span></button>
        </div>
        <Field label="דחייה למועד">{(a) => <div className="row" style={{ flexWrap: 'nowrap' }}><Input {...a} type="datetime-local" dir="ltr" value={date} onChange={(e) => setDate(e.target.value)} />
          <Button variant="line" busy={pending} onClick={() => act('postpone', fromLocalInput(date))}><CalendarClock aria-hidden />דחייה</Button></div>}</Field>
      </div>
    </Dialog>
  );
}
