import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { backendMode } from '@/server/env';
import { getPortalUser } from '@/server/portal-auth';
import { AuthShell, LoginForm } from '../AuthForms';

export const metadata: Metadata = { title: 'כניסה לפורטל' };
export const dynamic = 'force-dynamic';

export default async function PortalLogin({ searchParams }: { searchParams: Promise<{ verified?: string; bad?: string }> }) {
  const sp = await searchParams;
  if (await getPortalUser()) redirect('/crm/portal');
  return (
    <AuthShell title="כניסה לפורטל" sub="הפרויקטים, המשימות והמסמכים שלך מול RIMOV"
      foot={<><Link className="link" href="/crm/portal/register">אין לך חשבון? הרשמה</Link><Link className="link" href="/crm/portal/reset">שכחתי סיסמה</Link></>}>
      {sp.verified ? <div className="alert alert--ok" style={{ marginBottom: 16 }}><span>הכתובת אומתה. אפשר להיכנס.</span></div> : null}
      {sp.bad ? <div className="alert alert--err" style={{ marginBottom: 16 }}><span>הקישור לא תקין או שפג תוקפו.</span></div> : null}
      <LoginForm />
      {backendMode() === 'local' ? <p className="small faint" style={{ marginTop: 12 }}>סביבת פיתוח: מיילים נשמרים ב־<Link className="link" href="/crm/portal/dev-mail">תיבת הדואר המקומית</Link>.</p> : null}
    </AuthShell>
  );
}
