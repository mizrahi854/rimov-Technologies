import Link from 'next/link';
import { requireInternal } from '@/server/guard';
import { rpc } from '@/server/session';
import { RimovShell } from '@/components/shell/RimovShell';
import type { SiteRole } from '@/lib/site/types';
import type { NavCounts } from '../flow-actions';

export const dynamic = 'force-dynamic';

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  await requireInternal('/crm');
  let me: { id: string; email: string; role: string } | null = null;
  let site: { role: SiteRole; name?: string | null } | null = null;
  let counts: NavCounts | null = null;
  let error: string | null = null;
  try {
    me = await rpc('crm_me');
    if (me) [site, counts] = await Promise.all([rpc<{ role: SiteRole; name?: string | null } | null>('site_me'), rpc<NavCounts>('crm_nav_counts')]);
  } catch {
    error = 'ה־CRM עדיין לא זמין בסביבה הזו (חסרה הגדרת מסד הנתונים).';
  }
  if (!me) {
    return (
      <main className="auth">
        <div className="auth__wrap">
          <div className="auth__card">
            <div className="auth__title">
              <h1 className="h2">אין לך גישה ל־CRM</h1>
              <p className="muted">{error ?? 'ה־CRM פתוח לבעלים של RIMOV בלבד.'}</p>
            </div>
            <Link className="cb cb--line cb--block" href="/">חזרה למערכות</Link>
          </div>
        </div>
      </main>
    );
  }
  return (
    <RimovShell me={{ owner: true, role: site?.role ?? null, name: site?.name || me.email }} counts={counts}>
      <main className="cs__content" id="main">{children}</main>
    </RimovShell>
  );
}
