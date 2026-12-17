import type { Metadata } from 'next';
import type { Client, Reminder, Task } from '@/lib/crm/types';
import { load } from '../../_lib/load';
import { TasksView } from './TasksView';

export const metadata: Metadata = { title: 'משימות' };
export const dynamic = 'force-dynamic';

const VIEWS = ['today', 'overdue', 'waiting', 'open', 'done'] as const;

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ view?: string; open?: string }> }) {
  const sp = await searchParams;
  const view = (VIEWS as readonly string[]).includes(sp.view ?? '') ? (sp.view as (typeof VIEWS)[number]) : 'open';
  const [r, c] = await Promise.all([
    load<{ tasks: Task[]; reminders: Reminder[] }>('crm_tasks_list', { p_view: view }),
    load<Client[]>('crm_clients_list', {}),
  ]);
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>משימות</h1><p className="muted">היום, באיחור, מחכות ללקוח · שעון ישראל</p></div></div>
      {r.ok ? <TasksView view={view} tasks={r.data.tasks} reminders={r.data.reminders} clients={c.ok ? c.data.map((x) => ({ id: x.id, name: x.name })) : []} openId={sp.open ?? null} />
        : <div className="alert alert--err" role="alert">{r.error}</div>}
    </>
  );
}
