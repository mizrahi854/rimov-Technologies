import type { Metadata } from 'next';
import type { Charge, ClientDetail, DocumentRow, FileRow, Finance, PortalAccount, Site } from '@/lib/crm/types';
import { AgreementsPanel } from '../../../_components/AgreementsPanel';
import { load } from '../../../_lib/load';
import { ClientView } from './ClientView';

export const metadata: Metadata = { title: 'לקוח' };
export const dynamic = 'force-dynamic';

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; welcome?: string }> }) {
  const { id } = await params;
  const { tab, welcome } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) return <div className="alert alert--err">הקישור לא תקין</div>;
  const [c, files, accounts, docs, fin, sites] = await Promise.all([
    load<ClientDetail>('crm_client_get', { p_id: id }, { notFoundOn404: true }),
    load<FileRow[]>('crm_files_list', { p_client: id }),
    load<PortalAccount[]>('crm_portal_accounts_list'),
    load<DocumentRow[]>('crm_documents_list', { p_client: id }),
    load<Finance>('crm_finance', { p_year: null }),
    load<Site[]>('crm_sites_list'),
  ]);
  if (!c.ok) return <div className="alert alert--err" role="alert">{c.error}</div>;
  const charges: Charge[] = fin.ok ? fin.data.charges.filter((x) => x.clientId === id) : [];
  const portal = accounts.ok
    ? accounts.data.flatMap((a) => a.memberships.filter((m) => m.clientId === id).map((m) => ({ ...m, accountId: a.id, email: a.email, state: a.state, displayName: a.displayName })))
    : [];
  return (
    <>
    <ClientView
      client={c.data}
      files={files.ok ? files.data : []}
      portal={portal}
      docs={docs.ok ? docs.data : []}
      charges={charges}
      sites={sites.ok ? sites.data.filter((s) => s.clientId === id) : []}
      initialTab={tab}
      welcome={welcome === '1'}
    />
      <AgreementsPanel clientId={id} />
    </>
  );
}
