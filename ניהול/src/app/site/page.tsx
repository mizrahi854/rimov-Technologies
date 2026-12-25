import { presetRange } from '@/lib/site/analytics';
import { rpc } from '@/server/session';
import { ensureSeed, getDashboard, listDocs, listItems, listLeads } from './actions';
import { analyticsDevices, analyticsLive } from './analytics/actions';
import { DashboardView } from './_components/DashboardView';
import { SiteHome } from './_components/SiteHome';

export const dynamic = 'force-dynamic';

export default async function SiteOverview() {
  // First visit by an admin loads the site's current copy as starting content.
  await ensureSeed();
  if (await rpc('crm_me').catch(() => null)) {
    const [leads, docs, projects, devices, live] = await Promise.all([listLeads('all'), listDocs(), listItems('project'), analyticsDevices(presetRange(30)), analyticsLive()]);
    const bad = [leads, docs, projects].find((r) => !r.ok);
    if (bad && !bad.ok) return <div className="err" role="alert">{bad.error}</div>;
    return <SiteHome leads={leads.ok ? leads.data : []} docs={docs.ok ? docs.data : []} projects={projects.ok ? projects.data : []}
      devices={devices.ok ? devices.data : null} live={live.ok ? live.data : null} now={new Date().getTime()} />;
  }
  const d = await getDashboard();
  if (!d.ok) return <div className="err" role="alert">{d.error}</div>;
  return <DashboardView data={d.data} />;
}
