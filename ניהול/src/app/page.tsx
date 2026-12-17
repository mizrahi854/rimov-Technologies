import { Bookmark, FileSignature, LogOut, Megaphone, MonitorSmartphone, PanelsTopLeft, Settings, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { Wordmark } from '@/components/Wordmark';
import { PRODUCTS, type ProductId } from '@/config/products';
import type { Summary } from '@/lib/types';
import { requireInternal } from '@/server/guard';
import { rpc } from '@/server/session';
import { signOut } from './login/actions';

export const dynamic = 'force-dynamic';

const ICONS: Record<ProductId, typeof Bookmark> = {
  crm: UsersRound,
  site: PanelsTopLeft,
  agreements: FileSignature,
  mockups: MonitorSmartphone,
  references: Bookmark,
  marketing: Megaphone,
};

export default async function Home() {
  const user = await requireInternal('/');
  let pending: number | null = null;
  try {
    pending = (await rpc<Summary>('ref_summary')).pending;
  } catch {
    pending = null;
  }

  return (
    <main className="hub">
      <header className="hub__top">
        <div className="hub__brand">
          <Wordmark className="hub__mark" />
          <span className="hub__tech" dir="ltr">TECHNOLOGIES</span>
        </div>
        <div className="hub__tools">
          <Link href="/account" className="iconbtn" aria-label="הגדרות" title="הגדרות">
            <Settings size={18} strokeWidth={1.5} aria-hidden />
          </Link>
          <form action={signOut}>
            <button className="iconbtn" aria-label={`התנתק (${user.email})`} title="התנתק">
              <LogOut size={18} strokeWidth={1.5} aria-hidden />
            </button>
          </form>
        </div>
      </header>

      <nav className="hub__grid" aria-label="מערכות RIMOV">
        {PRODUCTS.map((p) => {
          const Icon = ICONS[p.id];
          const count = p.id === 'references' ? pending : null;
          const body = (
            <>
              <span className="tile__meta">
                {p.status === 'soon' ? <span className="tile__soon">בהמשך</span> : count ? (
                  <span className="tile__count" aria-label={`${count} ממתינים למיון`}>
                    <b>{count}</b> ממתינים
                  </span>
                ) : <span className="tile__soon tile__soon--live">פעיל</span>}
              </span>
              <Icon className="tile__icon" strokeWidth={1.1} aria-hidden />
              <span className="tile__title">{p.title}</span>
            </>
          );
          return p.status === 'active' && p.href ? (
            <Link key={p.id} href={p.href} className={`tile tile--active${count ? ' tile--has' : ''}`}>{body}</Link>
          ) : (
            <div key={p.id} className="tile tile--soon" aria-label={`${p.title} · בהמשך`}>{body}</div>
          );
        })}
      </nav>
    </main>
  );
}
