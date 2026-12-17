import type { Metadata } from 'next';
import { HEALTH, dateTime, ils, relDay } from '@/lib/crm/format';
import { portalRpc } from '@/server/portal-auth';
import { portalClient } from '../../_lib/ctx';

export const metadata: Metadata = { title: 'האתר שלי' };
export const dynamic = 'force-dynamic';

type S = { id: string; name: string; url: string; plan: string; health: string | null; lastProbeAt: string | null;
  retainer: { name: string; scope: string | null; monthlyAgorot: number | null } | null; updates: { id: string; title: string; summary: string; at: string }[] };

export default async function PortalSites() {
  const client = await portalClient();
  const sites = await portalRpc<S[]>('crm_portal_sites', { p_client: client.clientId });
  return (
    <>
      <h1>האתר שלי</h1>
      {sites.length ? sites.map((s) => (
        <section key={s.id} className="card">
          <div className="card__head" style={{ flexWrap: 'wrap' }}>
            <div className="stack" style={{ gap: 2 }}><h2 className="h3">{s.name}</h2><a className="link small" href={s.url} target="_blank" rel="noopener noreferrer"><bdi dir="ltr">{s.url.replace('https://', '')}</bdi></a></div>
            <span className="end">{s.health ? <span className={`bdg ${s.health === 'up' ? 'bdg--ok' : s.health === 'down' ? 'bdg--err' : 'bdg--line'}`}>{HEALTH[s.health]}{s.lastProbeAt ? ` · ${relDay(s.lastProbeAt)}` : ''}</span> : null}
              <span className="bdg bdg--line">{s.plan === 'full' ? 'תחזוקה מלאה' : s.plan === 'basic' ? 'תחזוקה בסיסית' : 'בלי חבילת תחזוקה'}</span></span>
          </div>
          {s.retainer ? <div className="card__body" style={{ borderBottom: '1px solid var(--c-line)' }}><p><b>{s.retainer.name}</b>{s.retainer.monthlyAgorot ? <> · <span className="num">{ils(s.retainer.monthlyAgorot)}</span> לחודש</> : null}</p>
            {s.retainer.scope ? <p className="small muted tl__note">{s.retainer.scope}</p> : null}</div> : null}
          <div className="card__body">
            <h3 className="h3" style={{ marginBottom: 8 }}>יומן שינויים</h3>
            {s.updates.length ? <ol className="tl">{s.updates.map((u) => (
              <li key={u.id} className="tl__item" style={{ gridTemplateColumns: '1fr' }}><b>{u.title}</b><p className="tl__note small">{u.summary}</p><p className="tl__meta">{dateTime(u.at)}</p></li>))}</ol>
              : <p className="small muted">אין עדכוני תחזוקה שפורסמו</p>}
          </div>
        </section>
      )) : <div className="card"><div className="empty"><b>אין אתר משותף עדיין</b></div></div>}
    </>
  );
}
