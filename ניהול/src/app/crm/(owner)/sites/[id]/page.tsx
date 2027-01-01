import type { Metadata } from 'next';
import type { Project, SiteDetail } from '@/lib/crm/types';
import { isoDay } from '@/lib/crm/format';
import type { SiteIdea } from '@/lib/crm/os';
import { load } from '../../../_lib/load';
import { SiteView } from './SiteView';

export const metadata: Metadata = { title: 'אתר' };
export const dynamic = 'force-dynamic';

export default async function SitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return <div className="alert alert--err">הקישור לא תקין</div>;
  const [s, p, ideas] = await Promise.all([load<SiteDetail>('crm_site_open', { p_id: id }, { notFoundOn404: true }), load<Project[]>('crm_projects_list', { p_status: 'all' }), load<SiteIdea[]>('crm_site_ideas_list', { p_site: id })]);
  if (!s.ok) return <div className="alert alert--err" role="alert">{s.error}</div>;
  return <SiteView site={s.data} ideas={ideas.ok ? ideas.data : []} today={isoDay(new Date().toISOString())} projects={p.ok ? p.data.filter((x) => x.clientId === s.data.clientId).map((x) => ({ id: x.id, title: x.title, clientId: x.clientId })) : []} />;
}
