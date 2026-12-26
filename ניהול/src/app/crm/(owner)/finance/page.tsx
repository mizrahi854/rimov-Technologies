import type { Metadata } from 'next';
import type { Client, Expenses, Finance, Site } from '@/lib/crm/types';
import { load } from '../../_lib/load';
import { FinanceView } from './FinanceView';

export const metadata: Metadata = { title: 'כספים' };
export const dynamic = 'force-dynamic';

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ client?: string; charge?: string; year?: string; tab?: string }> }) {
  const sp = await searchParams;
  const year = sp.year && /^\d{4}$/.test(sp.year) ? Number(sp.year) : null;
  const [f, c, s, x] = await Promise.all([load<Finance>('crm_finance', { p_year: year }), load<Client[]>('crm_clients_list', {}), load<Site[]>('crm_sites_list'), load<Expenses>('crm_expenses', {})]);
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>כספים</h1><p className="muted">רק כסף שהתקבל בפועל נספר. אין כאן הנפקת מסמכי מס.</p></div></div>
      {f.ok ? <FinanceView fin={f.data} expenses={x.ok ? x.data : null} clients={c.ok ? c.data.map((x) => ({ id: x.id, name: x.name })) : []} sites={s.ok ? s.data.map((x) => ({ id: x.id, name: x.name, clientId: x.clientId })) : []}
        clientFilter={sp.client ?? null} focus={sp.charge ?? null} startTab={sp.tab === 'report' ? 'report' : 'open'} />
        : <div className="alert alert--err" role="alert">{f.error}</div>}
    </>
  );
}
