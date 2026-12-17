import type { Metadata } from 'next';
import type { PortalTask } from '@/lib/crm/types';
import { portalRpc } from '@/server/portal-auth';
import { portalClient } from '../../_lib/ctx';
import { TaskCard } from '../PortalBits';

export const metadata: Metadata = { title: 'משימות' };
export const dynamic = 'force-dynamic';

export default async function PortalTasks() {
  const client = await portalClient();
  const tasks = await portalRpc<PortalTask[]>('crm_portal_tasks', { p_client: client.clientId });
  const open = tasks.filter((t) => t.status !== 'done');
  const done = tasks.filter((t) => t.status === 'done');
  return (
    <>
      <h1>המשימות שלך</h1>
      {open.length ? open.map((t) => <TaskCard key={t.id} clientId={client.clientId} task={t} />)
        : <div className="card"><div className="empty"><b>אין פעולות פתוחות</b><p>כשנצטרך ממך חומרים או החלטה, זה יופיע כאן.</p></div></div>}
      {done.length ? <><h2 className="h3">הושלמו לאחרונה</h2>{done.map((t) => <TaskCard key={t.id} clientId={client.clientId} task={t} />)}</> : null}
    </>
  );
}
