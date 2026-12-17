import type { Metadata } from 'next';
import { listLeads } from '../actions';
import { LeadsView } from '../_components/LeadsView';

export const metadata: Metadata = { title: 'פניות' };
export const dynamic = 'force-dynamic';

const FILTERS = ['open', 'new', 'today', 'mine', 'closed', 'all'];

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ f?: string; q?: string; new?: string }> }) {
  const sp = await searchParams;
  const filter = FILTERS.includes(sp.f ?? '') ? sp.f! : 'open';
  const q = (sp.q ?? '').slice(0, 120);
  const list = await listLeads(filter, q);
  return <LeadsView key={`${filter}|${q}`} filter={filter} query={q} openNew={sp.new === '1'} initial={list.ok ? list.data : []} error={list.ok ? null : list.error} />;
}
