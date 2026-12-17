import type { Metadata } from 'next';
import Link from 'next/link';
import { DOC_KIND, DOC_STATUS, relDay } from '@/lib/crm/format';
import type { Client, DocumentRow, Project, Site } from '@/lib/crm/types';
import { load } from '../../_lib/load';
import { NewDocumentButton } from './DocForms';

export const metadata: Metadata = { title: 'מסמכים' };
export const dynamic = 'force-dynamic';

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ new?: string; client?: string }> }) {
  const sp = await searchParams;
  const [d, c, p, s] = await Promise.all([load<DocumentRow[]>('crm_documents_list', {}), load<Client[]>('crm_clients_list', {}),
    load<Project[]>('crm_projects_list', { p_status: 'all' }), load<Site[]>('crm_sites_list')]);
  const opts = {
    clients: c.ok ? c.data.map((x) => ({ id: x.id, name: x.name })) : [],
    projects: p.ok ? p.data.map((x) => ({ id: x.id, name: x.title, clientId: x.clientId })) : [],
    sites: s.ok ? s.data.map((x) => ({ id: x.id, name: x.name, clientId: x.clientId })) : [],
  };
  const list = d.ok ? d.data : [];
  return (
    <>
      <div className="page-head">
        <div className="page-head__text"><h1>מסמכים</h1><p className="muted">הצעות מחיר, הסכמי עבודה, נספחי תחזוקה וטיוטות אישור תשלום · שפה גרפית אחת</p></div>
        <div className="page-head__end"><NewDocumentButton {...opts} autoKind={sp.new === 'quote' ? 'quote' : undefined} autoClient={sp.client} /></div>
      </div>
      <section className="card">
        {!d.ok ? <div className="card__body"><div className="alert alert--err">{d.error}</div></div> : list.length ? <div className="list">{list.map((x) => (
          <Link key={x.id} href={`/crm/documents/${x.id}`} className="li"><span className="li__main"><span className="li__title">{x.title}</span>
            <span className="li__sub">{DOC_KIND[x.kind]} · {x.clientName}{x.number ? <> · <bdi dir="ltr">{x.number}</bdi></> : ''} · עודכן {relDay(x.updatedAt)}</span></span>
            <span className={`bdg ${x.status === 'signed' ? 'bdg--ok' : x.status === 'draft' ? 'bdg--line' : x.status === 'cancelled' ? 'bdg--line' : 'bdg--warn'}`}>{DOC_STATUS[x.status]}</span></Link>))}</div>
          : <div className="empty empty--center"><b>אין מסמכים</b><p>מסמך נוצר מתבנית ומתמלא מפרטי העסק, הלקוח והפרויקט. אפשר לערוך כל טקסט לפני שליחה.</p><NewDocumentButton {...opts} /></div>}
      </section>
    </>
  );
}
