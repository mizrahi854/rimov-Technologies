import Link from 'next/link';
import { notFound } from 'next/navigation';
import { dateTime } from '@/lib/crm/format';
import type { Approval } from '@/lib/crm/types';
import { BASE_PATH } from '@/config/base-path';
import { portalRpc } from '@/server/portal-auth';
import { DbError } from '@/server/session';
import { portalClient } from '../../../_lib/ctx';
import { DecideBox } from '../../PortalBits';

export const dynamic = 'force-dynamic';
type Full = Approval & { stageLabel: string; projectId: string; projectTitle: string; latestId: string; canDecide: boolean };

export default async function PortalApproval({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await portalClient();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  let a: Full;
  try { a = await portalRpc<Full>('crm_portal_approval', { p_client: client.clientId, p_id: id }); }
  catch (e) { if (e instanceof DbError && e.code === 'not_found') notFound(); throw e; }
  const url = `${BASE_PATH}/api/crm/files/${a.fileId}`;
  return (
    <>
      <nav className="crumbs"><Link href={`/crm/portal/projects/${a.projectId}`}>{a.projectTitle}</Link><span aria-hidden>/</span><span>{a.stageLabel}</span></nav>
      <h1>{a.stageLabel} · גרסה {a.version}</h1>
      {a.latestId !== a.id ? <div className="alert alert--warn"><span>זו גרסה ישנה. <Link className="link" href={`/crm/portal/approvals/${a.latestId}`}>לגרסה העדכנית</Link></span></div> : null}
      {a.message ? <div className="card card--pad"><p className="tl__note">{a.message}</p></div> : null}
      <div className="card card--pad stack">
        <p><b>{a.fileName}</b></p>
        <div className="row"><a className="cb cb--line" href={`${url}?view=1`} target="_blank" rel="noopener">צפייה בקובץ</a><a className="cb cb--ghost" href={url}>הורדה</a></div>
        <p className="small muted">נשלח {dateTime(a.publishedAt)}{a.fileSha256 ? <> · <span className="latin">sha256 {a.fileSha256.slice(0, 12)}…</span></> : null}</p>
      </div>
      {a.decision ? (
        <div className={`alert ${a.decision.outcome === 'approved' ? 'alert--ok' : 'alert--info'}`}><span>{a.decision.outcome === 'approved' ? 'אושר' : 'נשלחה בקשת תיקונים'} ע״י {a.decision.by} · {dateTime(a.decision.at)}{a.decision.reason ? ` · ״${a.decision.reason}״` : ''}</span></div>
      ) : a.canDecide ? <div className="card card--pad"><DecideBox clientId={client.clientId} id={a.id} version={a.version} /></div>
        : <p className="small muted">{client.canApprove ? 'הגרסה הזו כבר לא פתוחה להחלטה.' : 'לחשבון שלך אין הרשאת אישור עיצוב. מי שמורשה בעסק יכול לאשר.'}</p>}
    </>
  );
}
