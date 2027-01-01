import type { Metadata } from 'next';
import type { WorkTemplate } from '@/lib/crm/os';
import { load } from '../../_lib/load';
import { TemplatesView } from './TemplatesView';

export const metadata: Metadata = { title: 'תבניות עבודה' };
export const dynamic = 'force-dynamic';

export default async function TemplatesPage() {
  const t = await load<WorkTemplate[]>('crm_work_templates_list');
  return t.ok ? <TemplatesView list={t.data ?? []} /> : <div className="alert alert--err" role="alert">{t.error}</div>;
}
