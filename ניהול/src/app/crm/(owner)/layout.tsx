import Link from 'next/link';
import { requireInternal } from '@/server/guard';
import { rpc } from '@/server/session';
import { CrmShell } from '../_components/CrmShell';

export const dynamic = 'force-dynamic';

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  await requireInternal('/crm');
  let me: { id: string; email: string; role: string } | null = null;
  let pending = 0;
  let error: string | null = null;
  try {
    me = await rpc('crm_me');
    if (me) pending = (await rpc<{ state: string }[]>('crm_portal_accounts_list')).filter((a) => a.state === 'pending').length;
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
  return <CrmShell email={me.email} pendingAccounts={pending}>{children}</CrmShell>;
}
