import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell, ResetForm } from '../AuthForms';

export const metadata: Metadata = { title: 'איפוס סיסמה' };

export default function PortalReset() {
  return (
    <AuthShell title="איפוס סיסמה" sub="נשלח קישור לבחירת סיסמה חדשה" foot={<Link className="link" href="/crm/portal/login">חזרה לכניסה</Link>}>
      <ResetForm />
    </AuthShell>
  );
}
