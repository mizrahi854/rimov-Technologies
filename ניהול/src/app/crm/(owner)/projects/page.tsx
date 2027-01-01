import type { Metadata } from 'next';
import type { Client, Project } from '@/lib/crm/types';
import { NewProjectButton } from '../../_components/forms';
import { load } from '../../_lib/load';
import { ProjectsBoard, type ProjectsView } from './ProjectsBoard';

export const metadata: Metadata = { title: 'פרויקטים' };
export const dynamic = 'force-dynamic';

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ view?: string; status?: string }> }) {
  const sp = await searchParams;
  const [p, c] = await Promise.all([
    load<Project[]>('crm_projects_list', { p_status: sp.status === 'done' ? 'done' : 'open' }),
    load<Client[]>('crm_clients_list', {}),
  ]);
  const clients = c.ok ? c.data.map((x) => ({ id: x.id, name: x.name })) : [];
  return (
    <>
      <div className="page-head">
        <div className="page-head__text"><h1>פרויקטים</h1>
          <p className="muted">{p.ok ? `${p.data.length} ${sp.status === 'done' ? 'שהסתיימו' : 'פתוחים'} · כרטיס אחד לכל פרויקט, בעמודת השלב הנוכחי` : ''}</p></div>
        <div className="page-head__end"><NewProjectButton clients={clients} /></div>
      </div>
      {p.ok ? <ProjectsBoard projects={p.data} initialView={(['list', 'time', 'calendar'].includes(sp.view ?? '') ? sp.view : 'board') as ProjectsView} closed={sp.status === 'done'} hasClients={clients.length > 0} />
        : <div className="alert alert--err" role="alert">{p.error}</div>}
    </>
  );
}
