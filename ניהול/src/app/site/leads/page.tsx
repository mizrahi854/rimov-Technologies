import type { Metadata } from 'next';
import { listLeads } from '../actions';
import { rpc } from '@/server/session';
import { FormsInbox } from '../_components/FormsInbox';
import { LeadsView } from '../_components/LeadsView';

export const metadata: Metadata = { title: 'טפסים שנשלחו' };
export const dynamic = 'force-dynamic';

const FILTERS = ['open', 'new', 'today', 'mine', 'closed', 'all'];

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ f?: string; q?: string; new?: string; view?: string }> }) {
  const sp = await searchParams;
  // The owner works on leads in the CRM; here is only what the site sent. A sales person without CRM access gets the full screen.
  if (await rpc('crm_me').catch(() => null)) {
    const all = await listLeads('all');
    const sent = all.ok ? all.data.filter((l) => l.source !== 'manual') : [];
    return (
      <>
        <header className="ph"><div className="ph__text"><h1 className="ph__title">טפסים שנשלחו</h1><p className="ph__sub">{sent.length} מהאתר. כל אחד כבר פתוח כליד ב־CRM.</p></div></header>
        {all.ok ? <FormsInbox leads={sent} /> : <p className="err" role="alert">{all.error}</p>}
      </>
    );
  }
  const view = ['list', 'table', 'board', 'tasks'].includes(sp.view ?? '') ? sp.view! : 'list';
  // the board shows every stage, the task view every open lead; list and table follow the chosen filter
  const filter = view === 'board' ? 'all' : FILTERS.includes(sp.f ?? '') ? sp.f! : 'open';
  const q = (sp.q ?? '').slice(0, 120);
  const list = await listLeads(filter, q);
  return <LeadsView key={`${filter}|${q}|${view}`} view={view} filter={filter} query={q} openNew={sp.new === '1'} initial={list.ok ? list.data : []} error={list.ok ? null : list.error} />;
}
