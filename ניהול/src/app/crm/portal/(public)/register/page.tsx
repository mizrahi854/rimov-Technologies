import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthShell, RegisterForm } from '../AuthForms';

export const metadata: Metadata = { title: 'הרשמה לפורטל' };

export default function PortalRegister() {
  return (
    <AuthShell title="פתיחת חשבון" sub="אחרי ההרשמה RIMOV מאשר את החשבון" foot={<Link className="link" href="/crm/portal/login">כבר יש לי חשבון</Link>}>
      <RegisterForm />
    </AuthShell>
  );
}
