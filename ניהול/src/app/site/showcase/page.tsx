import type { Metadata } from 'next';
import type { ProjectKit } from '@/lib/crm/flow';
import type { ProjectDetail } from '@/lib/crm/types';
import { rpc } from '@/server/session';
import { ShowcaseView } from './ShowcaseView';

export const metadata: Metadata = { title: 'פרויקט מקישור' };
export const dynamic = 'force-dynamic';

export default async function ShowcasePage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const { project } = await searchParams;
  const id = project && /^[0-9a-f-]{36}$/.test(project) ? project : null;
  // Only the owner reaches the CRM; for everyone else this page simply adds a project to the site.
  const [p, kit] = id ? await Promise.all([
    rpc<ProjectDetail>('crm_project_get', { p_id: id }).catch(() => null),
    rpc<ProjectKit>('crm_kit_get', { p_project: id }).catch(() => null),
  ]) : [null, null];
  return <ShowcaseView crm={p ? { id: p.id, title: p.title, client: p.clientName, siteUrl: kit?.mockups?.siteUrl ?? '', images: kit?.mockups?.images.map((i) => i.src) ?? [], itemId: kit?.mockups?.itemId ?? null } : null} />;
}
