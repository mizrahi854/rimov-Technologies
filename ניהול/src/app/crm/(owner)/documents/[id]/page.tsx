import type { Metadata } from 'next';
import type { DocumentDetail } from '@/lib/crm/types';
import { load } from '../../../_lib/load';
import { DocEditor } from './DocEditor';

export const metadata: Metadata = { title: 'מסמך' };
export const dynamic = 'force-dynamic';

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return <div className="alert alert--err">הקישור לא תקין</div>;
  const d = await load<DocumentDetail>('crm_document_get', { p_id: id }, { notFoundOn404: true });
  if (!d.ok) return <div className="alert alert--err" role="alert">{d.error}</div>;
  return <DocEditor doc={d.data} />;
}
