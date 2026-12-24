import type { Metadata } from 'next';
import { Inter, Rubik } from 'next/font/google';
import './crm.css';
import './studio.css';
import './flow.css';

// Rubik: geometric Hebrew-capable display face for headings; Inter for numbers, amounts and Latin text.
const rubik = Rubik({ subsets: ['hebrew', 'latin'], weight: ['400', '500', '600', '700'], variable: '--f-rubik', display: 'swap' });
const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--f-inter', display: 'swap' });

export const metadata: Metadata = { title: { default: 'CRM', template: '%s · CRM' } };

export default function CrmRoot({ children }: { children: React.ReactNode }) {
  return <div className={`crm ${rubik.variable} ${inter.variable}`}>{children}</div>;
}
