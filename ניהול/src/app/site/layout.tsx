import type { Metadata } from 'next';
import { Rubik } from 'next/font/google';
import { requireInternal } from '@/server/guard';
import { getMe } from './actions';
import { AdminShell } from './_components/AdminShell';
import './admin.css';
import './studio.css';
import '@/components/site/site-public.css';

const rubik = Rubik({ subsets: ['hebrew', 'latin'], weight: ['500', '600', '700'], variable: '--f-rubik', display: 'swap' });

export const metadata: Metadata = { title: { default: 'ניהול האתר', template: '%s · ניהול האתר' } };

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  await requireInternal('/site');
  const me = await getMe();
  if (!me.ok || !me.data) {
    return (
      <div className="adm">
        <main className="adm__main" style={{ marginInline: 'auto' }}>
          <div className="g g--pad empty">
            <b>אין לך גישה לניהול האתר</b>
            <p>{me.ok ? 'מנהל האתר צריך להוסיף אותך לצוות.' : me.error}</p>
            <a className="btn btn--line" href="./">חזרה ל־RIMOV</a>
          </div>
        </main>
      </div>
    );
  }
  return (
    <div className={rubik.variable}>
      <AdminShell me={me.data}>{children}</AdminShell>
    </div>
  );
}
