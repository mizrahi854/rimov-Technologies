import type { Metadata } from 'next';
import { BarChart3 } from 'lucide-react';
import {
  isDay, shiftDay, todayIL, VIEWS, type Filters, type Options, type ViewId, type Overview, type PageRow,
} from '@/lib/site/analytics';
import { can } from '@/lib/site/types';
import { AnalyticsShell } from '@/components/analytics/AnalyticsShell';
import { BehaviorView } from '@/components/analytics/BehaviorView';
import { DevicesPanel } from '@/components/analytics/DevicesPanel';
import { FunnelView } from '@/components/analytics/FunnelView';
import { OverviewView } from '@/components/analytics/OverviewView';
import { PageDetailView, PagesView } from '@/components/analytics/PagesView';
import { ReportsView } from '@/components/analytics/ReportsView';
import { SettingsView } from '@/components/analytics/SettingsView';
import { SourcesView } from '@/components/analytics/SourcesView';
import { getMe } from '../actions';
import {
  analyticsBehavior, analyticsDevices, analyticsFunnel, analyticsLive, analyticsOptions, analyticsOverview, analyticsPageDetail, analyticsPages, analyticsReport, analyticsSettings, analyticsSources,
} from './actions';

export const metadata: Metadata = { title: 'אנליטיקה' };
export const dynamic = 'force-dynamic';

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

function Err({ text }: { text: string }) {
  return <div className="an"><section className="an-card"><div className="an-empty"><BarChart3 strokeWidth={1.3} aria-hidden /><b>לא ניתן להציג את האנליטיקה</b><p role="alert">{text}</p></div></section></div>;
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const me = await getMe();
  if (!me.ok || !me.data) return <Err text={me.ok ? 'אין לך גישה' : me.error} />;
  if (!can.analytics(me.data.role)) return <Err text="האנליטיקה זמינה למנהל ולאנשי מכירות בלבד." />;

  const view: ViewId = (VIEWS.find((v) => v.id === one(sp.v))?.id ?? 'overview') as ViewId;
  const today = todayIL();
  let to = isDay(one(sp.to)) ? one(sp.to) : today;
  if (to > today) to = today;
  let from = isDay(one(sp.from)) ? one(sp.from) : shiftDay(to, -29);
  if (from > to) from = to;
  if (Date.parse(to) - Date.parse(from) > 800 * 86_400_000) from = shiftDay(to, -799);
  const filters: Filters = { from, to, channel: one(sp.channel), campaign: one(sp.campaign), landing: one(sp.landing), device: one(sp.device) };
  const path = one(sp.path);
  const group = ['day', 'week', 'month'].includes(one(sp.group)) ? one(sp.group) : 'day';

  const [optR, liveR] = await Promise.all([analyticsOptions(), analyticsLive()]);
  const options: Options = optR.ok ? optR.data : { channels: [], campaigns: [], landings: [] };
  const live = liveR.ok ? liveR.data : null;

  let body: React.ReactNode;
  switch (view) {
    case 'pages': {
      const rows = await analyticsPages(filters);
      if (!rows.ok) { body = <Err text={rows.error} />; break; }
      if (path) {
        const d = await analyticsPageDetail(path, filters);
        body = d.ok ? <PageDetailView path={path} row={rows.data.find((r: PageRow) => r.path === path) ?? null} detail={d.data} filters={filters} /> : <Err text={d.error} />;
      } else body = <PagesView rows={rows.data} filters={filters} />;
      break;
    }
    case 'behavior': { const r = await analyticsBehavior(filters); body = r.ok ? <BehaviorView b={r.data} /> : <Err text={r.error} />; break; }
    case 'funnel': { const r = await analyticsFunnel(filters); body = r.ok ? <FunnelView f={r.data} /> : <Err text={r.error} />; break; }
    case 'sources': { const r = await analyticsSources(filters); body = r.ok ? <SourcesView s={r.data} /> : <Err text={r.error} />; break; }
    case 'reports': {
      const [rep, ov, pg] = await Promise.all([analyticsReport(filters, group), analyticsOverview(filters), analyticsPages(filters)]);
      body = rep.ok && ov.ok && pg.ok ? <ReportsView report={rep.data} overview={ov.data as Overview} pages={pg.data} filters={filters} /> : <Err text={(!rep.ok && rep.error) || (!ov.ok && ov.error) || (!pg.ok && pg.error) || ''} />;
      break;
    }
    case 'settings': {
      const [st, ov] = await Promise.all([analyticsSettings(), analyticsOverview(filters)]);
      body = st.ok ? <SettingsView settings={st.data} admin={me.data.role === 'admin'} consent={ov.ok ? ov.data.consent : { accept: 0, reject: 0 }} /> : <Err text={st.error} />;
      break;
    }
    default: {
      const [r, dv] = await Promise.all([analyticsOverview(filters), analyticsDevices(filters)]);
      body = r.ok && dv.ok ? <OverviewView data={r.data} live={live} newDevices={dv.data.series} devices={<DevicesPanel d={dv.data} admin={me.data.role === 'admin'} views={(r.data as Overview).cur.pageviews} visits={(r.data as Overview).cur.sessions} />} /> : <Err text={(!r.ok && r.error) || (!dv.ok && dv.error) || ''} />;
    }
  }

  return <AnalyticsShell view={view} filters={filters} options={options} active={live?.active ?? null} extra={{ path: path || undefined, group }}>{body}</AnalyticsShell>;
}
