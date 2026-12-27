import type { Metadata } from 'next';
import { requireOwner } from '@/server/guard';
import '@/components/agreements/michal.css';
import '@/components/agreements/document.css';
import '@/components/agreements/agreements.css';

export const metadata: Metadata = { title: { default: 'הסכמים', template: '%s · הסכמים' }, robots: { index: false, follow: false, nocache: true } };
export const dynamic = 'force-dynamic';

export default async function AgreementsLayout({ children }: { children: React.ReactNode }) {
  await requireOwner('/crm/agreements');
  return <div className="agp agp--admin agp--crm">{children}</div>;
}
