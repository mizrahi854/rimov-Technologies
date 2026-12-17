import type { Metadata } from 'next';
import Link from 'next/link';
import { HEALTH, dateShort, relDay, time } from '@/lib/crm/format';
import type { Client, Project, Site } from '@/lib/crm/types';
import { load } from '../../_lib/load';
import { NewSiteButton } from './SiteForms';

export const metadata: Metadata = { title: 'אתרים ותחזוקה' };
export const dynamic = 'force-dynamic';

export default async function SitesPage() {
  const [s, c, p] = await Promise.all([load<Site[]>('crm_sites_list'), load<Client[]>('crm_clients_list', {}), load<Project[]>('crm_projects_list', { p_status: 'all' })]);
  const clients = c.ok ? c.data.map((x) => ({ id: x.id, name: x.name })) : [];
  const projects = p.ok ? p.data.map((x) => ({ id: x.id, title: x.title, clientId: x.clientId })) : [];
  const list = s.ok ? s.data : [];
  return (
    <>
      <div className="page-head">
        <div className="page-head__text"><h1>אתרים ותחזוקה</h1><p className="muted">זמינות, חידושים, ומה השתנה בכל אתר</p></div>
        <div className="page-head__end"><NewSiteButton clients={clients} projects={projects} /></div>
      </div>
      {!s.ok ? <div className="alert alert--err" role="alert">{s.error}</div> : !list.length ? (
        <div className="card"><div className="empty empty--center"><b>אין אתרים</b><p>קשר אתר ללקוח ולפרויקט: דומיין, אחסון, SSL, תאריכי חידוש, ניטור ויומן תחזוקה.</p>
          <NewSiteButton clients={clients} projects={projects} /></div></div>
      ) : (
        <div className="card"><div className="tbl-wrap"><table className="tbl tbl--stack">
          <thead><tr><th>אתר</th><th>מצב</th><th>חידוש קרוב</th><th>תחזוקה</th><th>בדיקה אחרונה</th></tr></thead>
          <tbody>{list.map((x) => (
            <tr key={x.id}>
              <td><Link href={`/crm/sites/${x.id}`} className="stack" style={{ gap: 0 }}><b>{x.name}</b><span className="small muted"><bdi dir="ltr">{x.url.replace('https://', '')}</bdi> · {x.clientName}</span></Link></td>
              <td data-label="מצב"><span className={`bdg ${x.health === 'down' ? 'bdg--err' : x.health === 'up' && !x.monitorStale ? 'bdg--ok' : x.health === 'suspect' || x.monitorStale ? 'bdg--warn' : 'bdg--line'}`}>
                {x.lifecycle === 'paused' ? 'מושהה' : x.lifecycle === 'building' ? 'בהקמה' : x.monitorStale && x.monitorEnabled && x.health !== 'down' ? 'ניטור לא עדכני' : x.monitorEnabled ? HEALTH[x.health] : 'ללא ניטור'}</span></td>
              <td data-label="חידוש">{x.nextRenewal ? <span>{x.nextRenewal.label} · {dateShort(x.nextRenewal.renewOn)}</span> : x.missingDates ? <span className="bdg bdg--warn">נדרש תאריך</span> : <span className="muted">—</span>}</td>
              <td data-label="תחזוקה">{x.plan === 'none' ? <span className="muted">—</span> : <span>{x.plan === 'full' ? 'מלאה' : 'בסיסית'}{x.daysSinceUpdate !== null && x.daysSinceUpdate >= 7 ? <span className="bdg bdg--warn" style={{ marginInlineStart: 6 }}>{x.daysSinceUpdate} ימים בלי עדכון</span> : null}</span>}</td>
              <td data-label="נבדק" className="small muted">{x.lastProbeAt ? `${relDay(x.lastProbeAt)} ${time(x.lastProbeAt)}` : 'לא נבדק'}</td>
            </tr>))}</tbody>
        </table></div></div>
      )}
    </>
  );
}
