import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PACK_KEYS, type PlanSource, type QuoteSource } from '@/lib/crm/quote';
import defaults from '@/lib/site/live-defaults.json';
import { anonRpc } from '@/server/session';
import { load } from '../../../../_lib/load';
import { QuoteEditor } from './QuoteEditor';

export const metadata: Metadata = { title: 'הצעת מחיר' };
export const dynamic = 'force-dynamic';

/** The plans as the public site shows them now; an empty field there means the site's own text. */
async function plans(): Promise<PlanSource[]> {
  const c = await anonRpc<{ docs?: Record<string, Record<string, Partial<PlanSource>> | undefined> }>('site_public_content').catch(() => null);
  const live = c?.docs?.['live:plans'];
  return PACK_KEYS.map((key) => {
    const d = defaults['live:plans'][key], x = live?.[key] ?? {};
    // a plan's model is no longer part of the package: how one pays is chosen apart
    return { key, name: x.name || d.name, model: '', site: x.site?.length ? x.site : d.site, system: x.system?.length ? x.system : d.system };
  });
}

export default async function QuoteEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return <div className="alert alert--err">הקישור לא תקין</div>;
  const r = await load<QuoteSource>('crm_quote_get', { p_lead: id }, { notFoundOn404: true });
  if (!r.ok) return <div className="alert alert--err" role="alert">{r.error}</div>;
  if (!r.data.quote) redirect(`/crm/leads?open=${id}`);
  return <QuoteEditor plans={await plans()} lead={r.data.lead} quote={r.data.quote} now={new Date().toISOString()} />;
}
