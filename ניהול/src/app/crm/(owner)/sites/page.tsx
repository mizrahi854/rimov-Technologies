import type { Metadata } from 'next';
import { isoDay } from '@/lib/crm/format';
import type { Client, Project, Site } from '@/lib/crm/types';
import { load } from '../../_lib/load';
import { NewSiteButton } from './SiteForms';
import { SitesCentre } from './SitesCentre';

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
        <div className="page-head__text"><h1>אתרים ותחזוקה</h1></div>
        <div className="page-head__end"><NewSiteButton clients={clients} projects={projects} /></div>
      </div>
      {!s.ok ? <div className="alert alert--err" role="alert">{s.error}</div> : !list.length ? (
        <div className="card"><div className="empty empty--center"><b>אין אתרים</b><p>קשר אתר ללקוח ולפרויקט: דומיין, אחסון, SSL, תאריכי חידוש, ניטור ויומן תחזוקה.</p>
          <NewSiteButton clients={clients} projects={projects} /></div></div>
      ) : (
        <SitesCentre sites={list} today={isoDay(new Date().toISOString())} />
      )}
    </>
  );
}
