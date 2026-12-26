import type { Metadata } from 'next';
import CrmRoot from '@/app/crm/layout';
import OwnerLayout from '@/app/crm/(owner)/layout';
import { requireInternal } from '@/server/guard';

export const metadata: Metadata = { title: { default: 'שיווק', template: '%s · שיווק' } };
export const dynamic = 'force-dynamic';

/** Its own system beside the CRM, in the same frame and with the same access: the owner only. */
export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  await requireInternal('/marketing');
  return <CrmRoot><OwnerLayout>{children}</OwnerLayout></CrmRoot>;
}
