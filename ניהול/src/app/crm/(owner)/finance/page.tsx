import type { Metadata } from 'next';
import type { Client, Expenses, Finance, Ledger, Site } from '@/lib/crm/types';
import { load } from '../../_lib/load';
import { FinanceView } from './FinanceView';

export const metadata: Metadata = { title: 'כספים' };
export const dynamic = 'force-dynamic';

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ client?: string; charge?: string; tab?: string }> }) {
  const sp = await searchParams;
  const [f, c, s, x, l] = await Promise.all([load<Finance>('crm_finance', { p_year: null }), load<Client[]>('crm_clients_list', {}), load<Site[]>('crm_sites_list'), load<Expenses>('crm_expenses', {}), load<Ledger>('crm_ledger')]);
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>כספים</h1><p className="muted">צפוי, סוכם והתקבל נספרים בנפרד. אין כאן הנפקת מסמכי מס.</p></div></div>
      {f.ok ? <FinanceView fin={f.data} ledger={l.ok ? l.data : null} expenses={x.ok ? x.data : null} clients={c.ok ? c.data.map((x) => ({ id: x.id, name: x.name })) : []} sites={s.ok ? s.data.map((x) => ({ id: x.id, name: x.name, clientId: x.clientId })) : []}
        clientFilter={sp.client ?? null} focus={sp.charge ?? null} startTab={sp.tab === 'open' || sp.charge || sp.client ? 'open' : 'board'} />
        : <div className="alert alert--err" role="alert">{f.error}</div>}
    </>
  );
}
