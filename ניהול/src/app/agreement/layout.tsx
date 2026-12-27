import type { Metadata } from 'next';
import '@/components/agreements/michal.css';
import '@/components/agreements/document.css';
import '@/components/agreements/agreements.css';

export const metadata: Metadata = {
  title: { absolute: 'חתימה על הסכם · RIMOV' },
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer',
};

export default function AgreementLayout({ children }: { children: React.ReactNode }) {
  return <div className="agp">{children}</div>;
}
