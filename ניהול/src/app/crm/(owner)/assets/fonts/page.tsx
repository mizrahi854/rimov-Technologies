import type { Metadata } from 'next';
import type { Fonts } from '@/lib/crm/types';
import { load } from '../../../_lib/load';
import { FontsView } from './FontsView';

export const metadata: Metadata = { title: 'פונטים' };
export const dynamic = 'force-dynamic';

export default async function FontsPage() {
  const r = await load<Fonts>('crm_fonts_list');
  return r.ok ? <FontsView data={r.data} /> : <div className="alert alert--err" role="alert">{r.error}</div>;
}
