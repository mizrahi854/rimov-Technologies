import type { Metadata } from 'next';
import Link from 'next/link';
import { signOutAction } from '../../actions';
import { portalContext } from '../../_lib/ctx';
import { NameForm } from '../PortalBits';

export const metadata: Metadata = { title: 'החשבון שלי' };
export const dynamic = 'force-dynamic';

export default async function PortalAccount() {
  const { me } = await portalContext();
  if (!me) return null;
  return (
    <>
      <h1>החשבון שלי</h1>
      <section className="card card--pad stack">
        <NameForm name={me.displayName} />
        <p className="small"><span className="muted">אימייל:</span> <bdi dir="ltr">{me.email}</bdi></p>
        <p className="small"><span className="muted">עסקים:</span> {me.clients.map((c) => c.clientName).join(', ')}</p>
      </section>
      <section className="card card--pad stack">
        <h2 className="h3">סיסמה</h2>
        <p className="small muted">נשלח אליך קישור לבחירת סיסמה חדשה.</p>
        <div><Link className="cb cb--line" href="/crm/portal/reset">שינוי סיסמה</Link></div>
      </section>
      <section className="card card--pad stack">
        <h2 className="h3">פרטיות</h2>
        <p className="small muted">לבקשת עיון, תיקון או מחיקה של המידע שלך פנה ל־RIMOV. מחיקת חשבון הכניסה לא מוחקת מסמכים חתומים והיסטוריית עבודה שנשמרים לפי מדיניות השמירה. [נדרש לאישור מקצועי: מדיניות פרטיות ותקופות שמירה]</p>
      </section>
      <form action={signOutAction}><button className="cb cb--ghost">יציאה מהחשבון</button></form>
    </>
  );
}
