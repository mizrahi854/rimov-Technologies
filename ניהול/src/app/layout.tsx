import type { Metadata, Viewport } from 'next';
import { Heebo } from 'next/font/google';
import { NetworkBanner } from '@/components/NetworkBanner';
import { BASE_PATH } from '@/config/base-path';
import './globals.css';

const heebo = Heebo({ subsets: ['hebrew', 'latin'], weight: ['300', '400', '500', '700', '800'], variable: '--f-he', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'RIMOV', template: '%s · RIMOV' },
  description: 'מערכות פנימיות של RIMOV Technologies',
  applicationName: 'RIMOV',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'RIMOV', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  // Written out with the prefix: the file conventions link to /icon, which is the public site's address.
  icons: { icon: `${BASE_PATH}/icons/favicon-64.png`, apple: `${BASE_PATH}/icons/apple-180.png` },
};

export const viewport: Viewport = {
  themeColor: '#f1f2f5',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={heebo.variable}>
      <body>
        <NetworkBanner />
        {children}
      </body>
    </html>
  );
}
