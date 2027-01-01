import type { Metadata } from 'next';
import type { Approval, ChangeRequest, Charge, FileRow, Finance, PortalAccount, ProjectDetail } from '@/lib/crm/types';
import type { ProjectKit } from '@/lib/crm/flow';
import type { TimeData } from '@/lib/crm/os';
import { adminList } from '@/server/agreements/data';
import { AgreementsPanel } from '../../../_components/AgreementsPanel';
import { load } from '../../../_lib/load';
import { ProjectView } from './ProjectView';

export const metadata: Metadata = { title: 'פרויקט' };
export const dynamic = 'force-dynamic';

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return <div className="alert alert--err">הקישור לא תקין</div>;
  const [p, approvals, files, fin, kit, agreements, requests, accounts, hours] = await Promise.all([
    load<ProjectDetail>('crm_project_get', { p_id: id }, { notFoundOn404: true }),
    load<Approval[]>('crm_approvals_list', { p_project: id }),
    load<FileRow[]>('crm_files_list', { p_project: id }),
    load<Finance>('crm_finance', { p_year: null }),
    load<ProjectKit>('crm_kit_get', { p_project: id }),
    adminList().catch(() => []),
    load<ChangeRequest[]>('crm_change_requests_list', { p_project: id }),
    load<PortalAccount[]>('crm_portal_accounts_list'),
    load<TimeData>('crm_time_get'),
  ]);
  if (!p.ok) return <div className="alert alert--err" role="alert">{p.error}</div>;
  const charges: Charge[] = fin.ok ? fin.data.charges.filter((c) => c.projectId === id) : [];
  const mine = agreements.filter((a) => a.projectId === id && a.status !== 'superseded');
  const viewers = accounts.ok ? accounts.data.filter((a) => a.state === 'active' && a.memberships.some((m) => m.clientId === p.data.clientId)).map((a) => a.displayName) : [];
  const top = mine.find((a) => a.status === 'completed') ?? mine[0];
  return (
    <>
      <ProjectView requests={requests.ok ? requests.data : []} viewers={viewers} minutes={hours.ok ? hours.data.projects.find((x) => x.id === id)?.minutes ?? 0 : 0} project={p.data} kit={kit.ok ? kit.data : { brief: null, mockups: null, review: null }} agreement={top ? { id: top.id, state: top.status === 'completed' ? 'completed' : 'waiting' } : null} approvals={approvals.ok ? approvals.data : []} files={files.ok ? files.data : []} charges={charges} />
      <AgreementsPanel projectId={id} clientId={p.data.clientId} />
    </>
  );
}
