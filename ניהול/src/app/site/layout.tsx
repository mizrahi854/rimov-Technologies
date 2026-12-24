import type { Metadata } from 'next';
import { Rubik } from 'next/font/google';
import type { NavCounts } from '@/app/crm/flow-actions';
import { RimovShell } from '@/components/shell/RimovShell';
import { requireInternal } from '@/server/guard';
import { rpc } from '@/server/session';
import { getMe } from './actions';
import '@/app/crm/crm.css';
import '@/app/crm/studio.css';
import './admin.css';
import './studio.css';
import '@/components/site/site-public.css';

const rubik = Rubik({ subsets: ['hebrew', 'latin'], weight: ['400', '500', '600', '700'], variable: '--f-rubik', display: 'swap' });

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
  const owner = await rpc<{ role: string } | null>('crm_me').catch(() => null);
  const counts = owner ? await rpc<NavCounts>('crm_nav_counts').catch(() => null) : null;
  return (
    <div className={rubik.variable}>
      <RimovShell me={{ owner: !!owner, role: me.data.role, name: me.data.name || me.data.email }} counts={counts}>
        <div className="adm"><main className="adm__main" id="main">{children}</main></div>
      </RimovShell>
    </div>
  );
}
