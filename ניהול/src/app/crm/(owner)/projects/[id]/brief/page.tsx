import type { Metadata } from 'next';
import { briefTemplate, type ProjectKit } from '@/lib/crm/flow';
import type { ProjectDetail } from '@/lib/crm/types';
import { load } from '../../../../_lib/load';
import { BriefEditor } from './BriefEditor';

export const metadata: Metadata = { title: 'שאלון אפיון' };
export const dynamic = 'force-dynamic';

export default async function BriefPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return <div className="alert alert--err">הקישור לא תקין</div>;
  const [p, k] = await Promise.all([load<ProjectDetail>('crm_project_get', { p_id: id }, { notFoundOn404: true }), load<ProjectKit>('crm_kit_get', { p_project: id })]);
  if (!p.ok) return <div className="alert alert--err" role="alert">{p.error}</div>;
  if (!k.ok) return <div className="alert alert--err" role="alert">{k.error}</div>;
  return <BriefEditor project={p.data} brief={k.data.brief} template={briefTemplate(p.data.kind)} />;
}
