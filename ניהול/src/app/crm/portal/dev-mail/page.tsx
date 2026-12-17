import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { dateTime } from '@/lib/crm/format';
import { backendMode } from '@/server/env';
import { localMailbox } from '@/server/portal-auth';

export const metadata: Metadata = { title: 'דואר מקומי' };
export const dynamic = 'force-dynamic';

/** Local development only: the verification / reset mails that Supabase would send. */
export default async function DevMail() {
  if (backendMode() !== 'local') notFound();
  const mail = await localMailbox();
  return (
    <main className="pt__main">
      <h1 className="h2">תיבת דואר מקומית</h1>
      <p className="muted small">סביבת פיתוח בלבד. בייצור המיילים נשלחים מ־Supabase Auth דרך שרת SMTP שמוגדר בפרויקט.</p>
      <div className="card"><div className="list">
        {mail.length ? mail.map((m) => (
          <div key={m.id} className="li"><span className="li__main"><span className="li__title">{m.subject}</span>
            <span className="li__sub"><bdi dir="ltr">{m.to_email}</bdi> · {dateTime(m.at)}</span></span>
            <a className="cb cb--line cb--sm" href={m.link}>פתיחת הקישור</a></div>
        )) : <div className="empty"><b>אין מיילים</b></div>}
      </div></div>
    </main>
  );
}
