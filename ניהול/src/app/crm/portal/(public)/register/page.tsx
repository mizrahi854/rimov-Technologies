import type { Metadata } from 'next';
import Link from 'next/link';
import { getUser, rpc } from '@/server/session';
import { CopyPortalLink } from '../../../_components/CopyPortalLink';
import { AuthShell, RegisterForm } from '../AuthForms';

export const metadata: Metadata = { title: 'הרשמה לפורטל' };
export const dynamic = 'force-dynamic';

/** Signing up here would replace the owner's own session, and the owner's address can never be a client. */
async function isOwner() {
  if (!(await getUser())) return false;
  try { return (await rpc<{ kind: string }>('crm_whoami')).kind === 'owner'; } catch { return false; }
}

export default async function PortalRegister() {
  if (await isOwner()) {
    return (
      <AuthShell title="זה הדף של הלקוח" foot={<Link className="link" href="/crm/settings?tab=portal">לחשבונות שמחכים לאישור</Link>}>
        <div className="stack">
          <p>אתה מחובר כאן כמנהל, אז אי אפשר להירשם מהחלון הזה.</p>
          <ul className="ptips"><li><b>ללקוח:</b> שולחים לו את הקישור.</li><li><b>לניסיון שלך:</b> פותחים את הקישור בחלון גלישה בסתר, ונרשמים עם מייל אחר, לא של הניהול.</li></ul>
          <CopyPortalLink variant="dark" />
        </div>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="פתיחת חשבון" sub="אחרי ההרשמה RIMOV מאשר את החשבון" foot={<Link className="link" href="/crm/portal/login">כבר יש לי חשבון</Link>}>
      <RegisterForm />
    </AuthShell>
  );
}
