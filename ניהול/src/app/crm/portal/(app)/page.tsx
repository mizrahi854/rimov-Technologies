import { ArrowLeft, Clock } from 'lucide-react';
import Link from 'next/link';
import { STAGE_STATUS, date, relDay } from '@/lib/crm/format';
import type { PortalHome } from '@/lib/crm/types';
import { portalRpc } from '@/server/portal-auth';
import { portalClient } from '../_lib/ctx';
import { TaskCard } from './PortalBits';

export const dynamic = 'force-dynamic';

export default async function PortalHomePage() {
  const client = await portalClient();
  const h = await portalRpc<PortalHome>('crm_portal_home', { p_client: client.clientId });
  const waiting = h.waiting.tasks.length + h.waiting.approvals.length + h.waiting.documents.length;
  return (
    <>
      <div className="stack" style={{ gap: 4 }}>
        <span className="eyebrow">{h.clientName}</span>
        <h1>{waiting === 1 ? 'יש דבר אחד שמחכה לך' : waiting ? `יש ${waiting} דברים שמחכים לך` : 'הכל מעודכן'}</h1>
      </div>

      {waiting ? (
        <section className="waiting" aria-labelledby="w-title">
          <div className="waiting__head"><Clock size={18} aria-hidden /><b id="w-title">ממתין לך</b><span className="bdg">{waiting}</span></div>
          <div className="list">
            {h.waiting.approvals.map((a) => (
              <Link key={a.id} href={`/crm/portal/approvals/${a.id}`} className="li"><span className="li__main"><span className="li__title">לאשר עיצוב · {a.stageLabel} (גרסה {a.version})</span>
                <span className="li__sub">{a.projectTitle} · נשלח {relDay(a.publishedAt)}</span></span><ArrowLeft size={16} aria-hidden /></Link>))}
            {h.waiting.documents.map((d) => (
              <Link key={d.id} href={`/crm/portal/documents/${d.id}`} className="li"><span className="li__main"><span className="li__title">לחתום · {d.title}</span>
                <span className="li__sub"><bdi dir="ltr">{d.number}</bdi></span></span><ArrowLeft size={16} aria-hidden /></Link>))}
          </div>
          {h.waiting.tasks.length ? <div className="card__body stack">{h.waiting.tasks.map((t) => <TaskCard key={t.id} clientId={client.clientId} task={t} />)}</div> : null}
        </section>
      ) : null}

      <section className="stack">
        <h2 className="h2">הפרויקטים</h2>
        {h.projects.length ? h.projects.map((p) => {
          const cur = p.stages.find((s) => s.status === 'in_progress' || s.status === 'waiting_client');
          const done = p.stages.filter((s) => s.status === 'done' || s.status === 'skipped').length;
          return (
            <Link key={p.id} href={`/crm/portal/projects/${p.id}`} className="card card--pad stack" style={{ gap: 10 }}>
              <div className="between"><h3 className="h3">{p.title}</h3>{p.status === 'done' ? <span className="bdg bdg--ok">הושלם</span> : cur ? <span className="bdg bdg--lime">{cur.label}</span> : null}</div>
              <div className="progress" aria-label={`${done} מתוך ${p.stages.length} שלבים`}><i style={{ width: `${(done / Math.max(1, p.stages.length)) * 100}%` }} /></div>
              <p className="small muted">{done}/{p.stages.length} שלבים{p.dueOn ? ` · יעד ${date(p.dueOn)}` : ''}{p.waitReason ? ` · מחכים לך: ${p.waitReason}` : cur ? ` · ${STAGE_STATUS[cur.status]}` : ''}</p>
            </Link>
          );
        }) : <div className="card"><div className="empty"><b>עדיין אין פרויקט ששותף</b><p>כש־RIMOV ישתף פרויקט, השלבים והמשימות יופיעו כאן.</p></div></div>}
      </section>

      {h.updates.length ? (
        <section className="stack">
          <h2 className="h2">מה השתנה באתר</h2>
          <div className="card"><div className="list">{h.updates.map((u) => (
            <div key={u.id} className="li"><span className="li__main"><span className="li__title">{u.title}</span><span className="li__sub">{u.siteName} · {relDay(u.at)}</span>
              <span className="small" style={{ whiteSpace: 'normal' }}>{u.summary}</span></span></div>))}</div></div>
        </section>
      ) : null}
    </>
  );
}
