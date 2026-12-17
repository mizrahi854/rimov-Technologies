import type { Metadata } from 'next';
import type { Business, PortalAccount, Template } from '@/lib/crm/types';
import { load } from '../../_lib/load';
import { SettingsView } from './SettingsView';

export const metadata: Metadata = { title: 'הגדרות' };
export const dynamic = 'force-dynamic';

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const [b, a, c, t, audit, token] = await Promise.all([
    load<Business>('crm_business_get'), load<PortalAccount[]>('crm_portal_accounts_list'),
    load<{ id: string; name: string; email: string | null; clientId: string; clientName: string }[]>('crm_contacts_all'),
    load<Template[]>('crm_templates_list'), load<{ at: string; kind: string; action: string; target: string; clientName: string | null }[]>('crm_audit_list', { p_limit: 80 }),
    load<{ setAt: string } | null>('crm_monitor_token_info'),
  ]);
  if (!b.ok) return <div className="alert alert--err" role="alert">{b.error}</div>;
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>הגדרות</h1><p className="muted">פרטי העסק, חשבונות פורטל, תבניות, ניטור ויומן ביקורת</p></div></div>
      <SettingsView initialTab={tab} business={b.data} accounts={a.ok ? a.data : []} contacts={c.ok ? c.data : []} templates={t.ok ? t.data : []}
        audit={audit.ok ? audit.data : []} tokenSetAt={token.ok ? token.data?.setAt ?? null : null} />
    </>
  );
}
