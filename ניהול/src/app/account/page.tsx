import type { Metadata } from 'next';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { pinStatus, signOut } from '@/app/login/actions';
import { PasswordPanel } from '@/components/PasswordPanel';
import { PinPanel } from '@/components/PinPanel';
import { requireInternal } from '@/server/guard';

export const metadata: Metadata = { title: 'הגדרות' };
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const user = await requireInternal('/account');
  const pin = await pinStatus();
  return (
    <div className="app app--narrow">
      <header className="app__head">
        <div className="app__bar">
          <Link href="/" className="back"><ChevronRight size={20} strokeWidth={1.5} aria-hidden /> <span>RIMOV</span></Link>
        </div>
        <h1 className="app__title">הגדרות</h1>
      </header>
      <main className="app__main stack">
        <PasswordPanel />
        <PinPanel initial={pin} />
        <section className="panel panel--row">
          <p className="muted small">מחובר כ־<bdi dir="ltr">{user.email}</bdi></p>
          <form action={signOut}><button className="btn btn--ghost btn--sm">התנתק</button></form>
        </section>
      </main>
    </div>
  );
}
