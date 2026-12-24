import type { Metadata } from 'next';
import type { Automation } from '@/lib/crm/flow';
import { PushCard } from '@/components/push/PushCard';
import { pushKey } from '@/server/push';
import { load } from '../../_lib/load';
import { AutomationsView } from './AutomationsView';

export const metadata: Metadata = { title: 'אוטומציות' };
export const dynamic = 'force-dynamic';

export default async function AutomationsPage() {
  const r = await load<Automation[]>('crm_automations_list');
  return r.ok ? <AutomationsView list={r.data} push={<PushCard publicKey={pushKey()} />} /> : <div className="alert alert--err" role="alert">{r.error}</div>;
}
