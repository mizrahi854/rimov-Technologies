import type { Metadata } from 'next';
import type { Notice, NoticeRules } from '@/lib/crm/os';
import { load } from '../../_lib/load';
import { NoticesView } from './NoticesView';

export const metadata: Metadata = { title: 'התראות' };
export const dynamic = 'force-dynamic';

export default async function NoticesPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const all = (await searchParams).all === '1';
  const n = await load<{ rules: NoticeRules; items: Notice[] }>('crm_notifications_list', { p_all: all });
  return n.ok ? <NoticesView {...n.data} all={all} /> : <div className="alert alert--err" role="alert">{n.error}</div>;
}
