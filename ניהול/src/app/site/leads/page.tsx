import type { Metadata } from 'next';
import { listLeads } from '../actions';
import { LeadsView } from '../_components/LeadsView';

export const metadata: Metadata = { title: 'פניות' };
export const dynamic = 'force-dynamic';

const FILTERS = ['open', 'new', 'today', 'mine', 'closed', 'all'];

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ f?: string; q?: string; new?: string; view?: string }> }) {
  const sp = await searchParams;
  const view = ['list', 'table', 'board', 'tasks'].includes(sp.view ?? '') ? sp.view! : 'list';
  // the board shows every stage, the task view every open lead; list and table follow the chosen filter
  const filter = view === 'board' ? 'all' : FILTERS.includes(sp.f ?? '') ? sp.f! : 'open';
  const q = (sp.q ?? '').slice(0, 120);
  const list = await listLeads(filter, q);
  return <LeadsView key={`${filter}|${q}|${view}`} view={view} filter={filter} query={q} openNew={sp.new === '1'} initial={list.ok ? list.data : []} error={list.ok ? null : list.error} />;
}
