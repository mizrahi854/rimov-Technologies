import type { Metadata } from 'next';
import { requireInternal } from '@/server/guard';
import { getMe } from './actions';
import { AdminShell } from './_components/AdminShell';
import './admin.css';
import '@/components/site/site-public.css';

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
  return <AdminShell me={me.data}>{children}</AdminShell>;
}
