'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Shell, type Tab } from './Shell';

const TITLES: Record<Tab, string> = { pending: 'רפרנסים', categories: 'קטגוריות', all: 'רפרנסים' };

/**
 * Shown the instant a tab is tapped, while the server prepares the page:
 * the same glass chrome with the new tab already active, and tiles that shimmer.
 */
export function LoadingView({ category = false }: { category?: boolean }) {
  const params = useSearchParams();
  const path = usePathname();
  const v = params.get('view');
  const tab: Tab = category || path.includes('/c/') ? 'categories' : v === 'all' ? 'all' : v === 'categories' ? 'categories' : 'pending';
  return (
    <Shell tab={tab} pending={null} title={category ? ' ' : TITLES[tab]} subtitle={<span className="skel skel--line" />} onAdd={() => {}}>
      <div className="grid" role="status" aria-label="טוען">
        {Array.from({ length: tab === 'categories' && !category ? 4 : 8 }, (_, i) => (
          <div key={i} className="skel skel--tile" style={{ animationDelay: `${i * 60}ms` }} />
        ))}
      </div>
    </Shell>
  );
}

export function ItemLoading() {
  return (
    <div className="detail" role="status" aria-label="טוען">
      <div className="detail__media" />
      <main className="detail__body">
        <span className="skel skel--title" />
        <span className="skel skel--line" />
      </main>
    </div>
  );
}
