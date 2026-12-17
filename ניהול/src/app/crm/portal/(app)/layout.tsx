import { LogOut } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Wordmark } from '@/components/Wordmark';
import { chooseClient, signOutAction } from '../actions';
import { portalContext } from '../_lib/ctx';
import { PortalNav } from './PortalNav';
import { ToastProvider } from '../../_components/ui';

export const metadata: Metadata = { title: { default: 'פורטל לקוחות', template: '%s · פורטל RIMOV' } };
export const dynamic = 'force-dynamic';

function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="auth"><div className="auth__wrap"><div className="auth__brand"><Wordmark /><span>CLIENT PORTAL</span></div>
      <div className="auth__card"><div className="auth__title"><h1 className="h2">{title}</h1></div>{children}
        <form action={signOutAction} style={{ marginTop: 16 }}><button className="cb cb--ghost cb--block">יציאה</button></form></div></div></main>
  );
}

export default async function PortalAppLayout({ children }: { children: React.ReactNode }) {
  const { me, client, internal } = await portalContext();
  if (internal) return <Screen title="זה חשבון פנימי"><p className="muted">חשבונות של RIMOV נכנסים דרך מסך הכניסה הפנימי. <Link className="link" href="/login">למסך הכניסה</Link></p></Screen>;
  if (!me) return <Screen title="החשבון לא זמין"><p className="muted">לא מצאנו חשבון פורטל פעיל. אפשר להירשם מחדש.</p></Screen>;
  if (me.state === 'unverified') return <Screen title="נשאר לאמת את המייל"><p className="muted">שלחנו קישור לכתובת <bdi dir="ltr">{me.email}</bdi>. לחץ עליו כדי להמשיך. לא הגיע? בדוק בספאם, או <Link className="link" href="/crm/portal/reset">בקש קישור חדש</Link>.</p></Screen>;
  if (me.state === 'blocked') return <Screen title="הגישה מושהית"><p className="muted">הגישה של החשבון הזה לפורטל הושהתה. לבירור פנה ל־RIMOV.</p></Screen>;
  if (me.state === 'pending' || !client) return (
    <Screen title="החשבון ממתין לשיוך">
      <p className="muted">תודה, {me.displayName}. הכתובת אומתה. RIMOV צריך לשייך את החשבון לעסק שלך — זה נעשה ידנית אחרי בדיקה מול פרטי הקשר המוכרים. כשזה יקרה, הפרויקטים יופיעו כאן.</p>
      <p className="small faint" style={{ marginTop: 12 }}>מחובר כ־<bdi dir="ltr">{me.email}</bdi></p>
    </Screen>
  );
  return (
    <ToastProvider>
      <div className="pt">
        <header className="pt__head">
          <Link href="/crm/portal" aria-label="פורטל RIMOV · בית"><Wordmark className="mark" /></Link>
          <PortalNav />
          <div className="pt__end">
            {me.clients.length > 1 ? (
              <form action={async (f: FormData) => { 'use server'; await chooseClient(String(f.get('c'))); }} className="row">
                <label className="sr" htmlFor="pc">עסק</label>
                <select id="pc" name="c" className="ci" defaultValue={client.clientId} style={{ height: 36, width: 'auto' }}>
                  {me.clients.map((c) => <option key={c.clientId} value={c.clientId}>{c.clientName}</option>)}</select>
                <button className="cb cb--line cb--sm">החלפה</button>
              </form>
            ) : <span className="small muted">{client.clientName}</span>}
            <Link href="/crm/portal/account" className="cb cb--ghost cb--sm">{me.displayName}</Link>
            <form action={signOutAction}><button className="cb cb--ghost cb--sm cb--icon" aria-label="יציאה"><LogOut aria-hidden /></button></form>
          </div>
        </header>
        <main className="pt__main">{children}</main>
      </div>
    </ToastProvider>
  );
}
