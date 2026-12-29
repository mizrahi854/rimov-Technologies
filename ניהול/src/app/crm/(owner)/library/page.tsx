import type { Metadata } from 'next';
import type { ShelfItem } from '@/lib/crm/types';
import { ShelfView } from '../../_components/ShelfView';
import { load } from '../../_lib/load';

export const metadata: Metadata = { title: 'המסמכים שלי' };
export const dynamic = 'force-dynamic';

export default async function LibraryPage() {
  const r = await load<ShelfItem[]>('crm_shelf_list', { p_area: 'doc' });
  return r.ok ? <ShelfView area="doc" items={r.data} /> : <div className="alert alert--err" role="alert">{r.error}</div>;
}
