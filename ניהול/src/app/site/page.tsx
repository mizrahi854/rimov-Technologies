import { ensureSeed, getDashboard } from './actions';
import { DashboardView } from './_components/DashboardView';

export const dynamic = 'force-dynamic';

export default async function SiteHome() {
  // First visit by an admin loads the site's current copy as starting content.
  await ensureSeed();
  const d = await getDashboard();
  if (!d.ok) return <div className="err" role="alert">{d.error}</div>;
  return <DashboardView data={d.data} />;
}
