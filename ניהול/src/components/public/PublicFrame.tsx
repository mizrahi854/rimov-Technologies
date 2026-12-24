import { Rubik } from 'next/font/google';
import { Wordmark } from '@/components/Wordmark';
import './public.css';

const rubik = Rubik({ subsets: ['hebrew', 'latin'], weight: ['500', '600', '700'], variable: '--f-rubik', display: 'swap' });

export function PublicFrame({ children }: { children: React.ReactNode }) {
  return <div className={`pb ${rubik.variable}`}><header className="pb__top"><Wordmark /></header><main className="pb__in">{children}</main></div>;
}
export function LinkGone() {
  return <PublicFrame><h1>הקישור לא פעיל</h1><p className="pb__lead">ייתכן שהוא הועתק חלקית. אפשר לבקש קישור חדש ממי ששלח אותו.</p></PublicFrame>;
}
