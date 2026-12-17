'use client';

import { ChevronRight, Download, FolderOpen, Inbox, Layers, Plus, Settings, Shuffle } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

export type Tab = 'pending' | 'categories' | 'all';

const TABS: { id: Tab; label: string; href: string; Icon: typeof Inbox }[] = [
  { id: 'pending', label: 'ממתינים', href: '/references', Icon: Inbox },
  { id: 'categories', label: 'קטגוריות', href: '/references?view=categories', Icon: FolderOpen },
  { id: 'all', label: 'הכול', href: '/references?view=all', Icon: Layers },
];

/** True once the large title has scrolled under the glass bar (iOS large-title collapse). */
function useCollapsedTitle() {
  const ref = useRef<HTMLHeadingElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setCollapsed(!e!.isIntersecting), { rootMargin: '-56px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, collapsed };
}

export function Shell({
  tab,
  pending,
  title = 'רפרנסים',
  subtitle,
  backHref = '/',
  backLabel = 'RIMOV',
  onAdd,
  children,
  toolbar,
}: {
  tab: Tab | null;
  pending: number | null;
  title?: string;
  subtitle?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
  onAdd: () => void;
  children: React.ReactNode;
  toolbar?: React.ReactNode;
}) {
  const { ref, collapsed } = useCollapsedTitle();
  return (
    <div className="app">
      <header className={`navbar${collapsed ? ' is-collapsed' : ''}`}>
        <div className="navbar__inner">
          <Link href={backHref} className="glass-pill navbar__back" aria-label={`חזרה ל${backLabel}`}>
            <ChevronRight size={20} strokeWidth={2} aria-hidden />
            <span>{backLabel}</span>
          </Link>
          <span className="navbar__title" aria-hidden={!collapsed}>{title}</span>
          <div className="navbar__tools glass-pill">
            <Link href="/references/import" className="navbar__icon" aria-label="ייבוא מאינסטגרם">
              <Download size={19} strokeWidth={1.8} aria-hidden />
            </Link>
            <Link href="/references/settings" className="navbar__icon" aria-label="הגדרות וחיבור לאייפון">
              <Settings size={19} strokeWidth={1.8} aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <div className="hero">
        <h1 ref={ref} className="hero__title">{title}</h1>
        <div className="hero__row">
          {subtitle && <p className="hero__sub" aria-live="polite">{subtitle}</p>}
          {pending ? (
            <Link href="/references/sort" className="sortpill">
              <Shuffle size={16} strokeWidth={2} aria-hidden /> מיון מהיר <span className="sortpill__n">{pending}</span>
            </Link>
          ) : null}
        </div>
        {toolbar}
      </div>

      <main className="app__main">{children}</main>

      <div className="dock">
        <nav className="tabbar glass" aria-label="ניווט רפרנסים">
          {TABS.map(({ id, label, href, Icon }) => (
            <Link key={id} href={href} prefetch className={`tabbar__item${tab === id ? ' is-active' : ''}`} aria-current={tab === id ? 'page' : undefined}>
              <span className="tabbar__icon">
                <Icon size={22} strokeWidth={tab === id ? 2.1 : 1.6} aria-hidden />
                {id === 'pending' && pending ? <span className="tabbar__badge" aria-label={`${pending} ממתינים`}>{pending > 99 ? '99+' : pending}</span> : null}
              </span>
              <span className="tabbar__label">{label}</span>
            </Link>
          ))}
        </nav>
        <button type="button" className="fab glass" onClick={onAdd} aria-label="הוסף רפרנס">
          <Plus size={26} strokeWidth={2} aria-hidden />
        </button>
      </div>
    </div>
  );
}
