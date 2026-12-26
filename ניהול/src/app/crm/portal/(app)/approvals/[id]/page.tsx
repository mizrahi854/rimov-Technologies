import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Approval } from '@/lib/crm/types';
import { portalRpc } from '@/server/portal-auth';
import { DbError } from '@/server/session';
import { portalClient } from '../../../_lib/ctx';
import { Draft } from '../../Draft';

export const dynamic = 'force-dynamic';
type Full = Approval & { stageLabel: string; projectId: string; projectTitle: string; latestId: string; canDecide: boolean };

export default async function PortalApproval({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await portalClient();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  let a: Full;
  try { a = await portalRpc<Full>('crm_portal_approval', { p_client: client.clientId, p_id: id }); }
  catch (e) { if (e instanceof DbError && e.code === 'not_found') notFound(); throw e; }
  return (
    <>
      <nav className="crumbs"><Link href={`/crm/portal/projects/${a.projectId}`}>{a.projectTitle}</Link><span aria-hidden>/</span><span>טיוטה {a.version}</span></nav>
      {a.latestId !== a.id ? <div className="alert alert--warn"><span>זו טיוטה ישנה. <Link className="link" href={`/crm/portal/approvals/${a.latestId}`}>לטיוטה העדכנית</Link></span></div> : null}
      <Draft clientId={client.clientId} a={a} canDecide={a.canDecide} canApprove={client.canApprove} />
    </>
  );
}
