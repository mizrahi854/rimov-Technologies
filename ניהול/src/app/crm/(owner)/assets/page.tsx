import type { Metadata } from 'next';
import type { ShelfItem } from '@/lib/crm/types';
import { ShelfView } from '../../_components/ShelfView';
import { load } from '../../_lib/load';

export const metadata: Metadata = { title: 'נכסים' };
export const dynamic = 'force-dynamic';

export default async function AssetsPage() {
  const r = await load<ShelfItem[]>('crm_shelf_list', { p_area: 'asset' });
  return r.ok ? <ShelfView area="asset" items={r.data} /> : <div className="alert alert--err" role="alert">{r.error}</div>;
}
