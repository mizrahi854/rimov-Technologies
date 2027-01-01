import type { Metadata } from 'next';
import type { Followup } from '@/lib/crm/os';
import { load } from '../../_lib/load';
import { FollowupView } from './FollowupView';

export const metadata: Metadata = { title: 'למי לחזור' };
export const dynamic = 'force-dynamic';

export default async function FollowupPage() {
  const f = await load<{ today: string; rows: Followup[] }>('crm_followups');
  return f.ok ? <FollowupView rows={f.data.rows} /> : <div className="alert alert--err" role="alert">{f.error}</div>;
}
