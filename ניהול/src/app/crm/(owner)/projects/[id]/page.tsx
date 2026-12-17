import type { Metadata } from 'next';
import type { Approval, Charge, FileRow, Finance, ProjectDetail } from '@/lib/crm/types';
import { AgreementsPanel } from '../../../_components/AgreementsPanel';
import { load } from '../../../_lib/load';
import { ProjectView } from './ProjectView';

export const metadata: Metadata = { title: 'פרויקט' };
export const dynamic = 'force-dynamic';

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return <div className="alert alert--err">הקישור לא תקין</div>;
  const [p, approvals, files, fin] = await Promise.all([
    load<ProjectDetail>('crm_project_get', { p_id: id }, { notFoundOn404: true }),
    load<Approval[]>('crm_approvals_list', { p_project: id }),
    load<FileRow[]>('crm_files_list', { p_project: id }),
    load<Finance>('crm_finance', { p_year: null }),
  ]);
  if (!p.ok) return <div className="alert alert--err" role="alert">{p.error}</div>;
  const charges: Charge[] = fin.ok ? fin.data.charges.filter((c) => c.projectId === id) : [];
  return (
    <>
      <ProjectView project={p.data} approvals={approvals.ok ? approvals.data : []} files={files.ok ? files.data : []} charges={charges} />
      <AgreementsPanel projectId={id} clientId={p.data.clientId} />
    </>
  );
}
