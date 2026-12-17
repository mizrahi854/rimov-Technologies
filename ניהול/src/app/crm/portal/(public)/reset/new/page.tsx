import type { Metadata } from 'next';
import { AuthShell, NewPasswordForm } from '../../AuthForms';

export const metadata: Metadata = { title: 'סיסמה חדשה' };
export const dynamic = 'force-dynamic';

export default async function PortalNewPassword({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell title="בחירת סיסמה חדשה" sub="אחרי השמירה תיכנס לפורטל">
      <NewPasswordForm token={token && /^[A-Za-z0-9_-]{20,80}$/.test(token) ? token : null} />
    </AuthShell>
  );
}
