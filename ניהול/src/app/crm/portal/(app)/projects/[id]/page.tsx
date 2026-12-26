import { Check, SkipForward } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { STAGE_STATUS, bytes, date, dateTime } from '@/lib/crm/format';
import type { Approval, ChangeRequest, PortalProject, PortalTask } from '@/lib/crm/types';
import { BASE_PATH } from '@/config/base-path';
import { portalRpc } from '@/server/portal-auth';
import { DbError } from '@/server/session';
import { portalClient } from '../../../_lib/ctx';
import { Draft, DraftState } from '../../Draft';
import { RequestBox, TaskCard } from '../../PortalBits';

export const dynamic = 'force-dynamic';
type Full = PortalProject & { tasks: PortalTask[]; approvals: Approval[]; requests: ChangeRequest[]; files: { id: string; name: string; bytes: number; createdAt: string }[]; canApprove: boolean };

export default async function PortalProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await portalClient();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  let p: Full;
  try { p = await portalRpc<Full>('crm_portal_project', { p_client: client.clientId, p_id: id }); }
  catch (e) { if (e instanceof DbError && e.code === 'not_found') notFound(); throw e; }
  const [latest, ...older] = p.approvals;
  return (
    <>
      <nav className="crumbs"><Link href="/crm/portal">בית</Link><span aria-hidden>/</span><span>{p.title}</span></nav>
      <h1>{p.title}</h1>
      {p.waitReason ? <div className="alert alert--warn"><span><b>מחכים לך:</b> {p.waitReason}</span></div> : null}
      {latest ? <Draft clientId={client.clientId} a={latest} canDecide={latest.state === 'open' && p.canApprove} canApprove={p.canApprove} />
        : <div className="card"><div className="empty"><b>עוד אין טיוטה לצפייה</b><p>כש־RIMOV ישלח טיוטה, היא תופיע כאן ותוכל לאשר או לבקש תיקונים.</p></div></div>}
      <section className="card card--pad stack"><h2 className="h3">בקשת שינוי</h2>
        <RequestBox clientId={client.clientId} projectId={p.id} />
        {p.requests.length ? <div className="list">{p.requests.map((q) => (
          <div key={q.id} className="li"><span className="li__main"><span className="rq">{q.body}</span><span className="li__sub">{dateTime(q.at)}{q.reply ? ` · תשובה: ${q.reply}` : ''}</span></span>
            <span className={`bdg ${q.doneAt ? 'bdg--ok' : 'bdg--line'}`}>{q.doneAt ? 'טופל' : 'התקבל'}</span></div>))}</div> : null}
      </section>
      <section className="card"><div className="card__head"><h2 className="h3">שלבים</h2>{p.dueOn ? <span className="end small muted">יעד {date(p.dueOn)}</span> : null}</div>
        <div className="card__body">{p.stages.length ? <ol className="steps">{p.stages.map((s, i) => (
          <li key={s.id} className="step" data-status={s.status}><span className="step__dot" aria-hidden>{s.status === 'done' ? <Check /> : s.status === 'skipped' ? <SkipForward /> : i + 1}</span>
            <div className="step__body"><div className="step__title">{s.label}{s.status === 'in_progress' || s.status === 'waiting_client' ? <span className="bdg bdg--lime">{STAGE_STATUS[s.status]}</span> : <span className="sr">{STAGE_STATUS[s.status]}</span>}</div>
              {s.dueOn ? <span className="small muted">יעד {date(s.dueOn)}</span> : null}</div></li>))}</ol>
          : <div className="empty"><b>עדיין אין שלבים שפורסמו</b></div>}</div></section>
      {p.tasks.length ? <section className="stack"><h2 className="h2">המשימות שלך</h2>{p.tasks.map((t) => <TaskCard key={t.id} clientId={client.clientId} task={t} />)}</section> : null}
      {older.length ? (
        <section className="card"><div className="card__head"><h2 className="h3">טיוטות קודמות</h2></div><div className="list">{older.map((a) => (
          <Link key={a.id} href={`/crm/portal/approvals/${a.id}`} className="li"><span className="li__main"><span className="li__title">טיוטה {a.version}</span>
            <span className="li__sub">{a.decision?.reason ? `ביקשת: ${a.decision.reason}` : `נשלחה ${dateTime(a.publishedAt)}`}</span></span><DraftState state={a.state} /></Link>))}</div></section>
      ) : null}
      {p.files.length ? (
        <section className="card"><div className="card__head"><h2 className="h3">קבצים</h2></div><div className="list">{p.files.map((f) => (
          <a key={f.id} className="li" href={`${BASE_PATH}/api/crm/files/${f.id}`}><span className="li__main"><span className="li__title">{f.name}</span><span className="li__sub">{bytes(f.bytes)}</span></span><span className="cb cb--line cb--sm">הורדה</span></a>))}</div></section>
      ) : null}
    </>
  );
}
