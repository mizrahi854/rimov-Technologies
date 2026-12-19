'use client';

import {
  BarChart3, BookOpenText, ChevronRight, Ellipsis, FileText, FolderKanban, Home, Images, Inbox, LayoutTemplate, ListChecks, PanelRightClose, PanelRightOpen,
  MessageSquareQuote, MonitorPlay, MonitorSmartphone, Search, Settings2, ShieldCheck, Sparkles, X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Wordmark } from '@/components/Wordmark';
import { can, ROLE_LABEL, type SiteMe, type SiteRole } from '@/lib/site/types';

type Item = { href: string; label: string; Icon: typeof Home; allow: (r: SiteRole) => boolean; exact?: boolean };
type Group = { label: string; items: Item[] };

const all = () => true;
export const NAV: Group[] = [
  {
    label: 'סקירה',
    items: [
      { href: '/site', label: 'בית', Icon: Home, allow: all, exact: true },
      { href: '/site/analytics', label: 'אנליטיקה', Icon: BarChart3, allow: can.analytics },
    ],
  },
  {
    label: 'מכירות',
    items: [
      { href: '/site/leads', label: 'פניות', Icon: Inbox, allow: can.leads },
      { href: '/site/demos', label: 'הדמיות', Icon: MonitorPlay, allow: all },
      { href: '/site/quiz', label: 'שאלון ההתאמה', Icon: ListChecks, allow: can.content },
    ],
  },
  {
    label: 'תוכן האתר',
    items: [
      { href: '/site/pages', label: 'עמודים', Icon: LayoutTemplate, allow: can.content },
      { href: '/site/projects', label: 'פרויקטים', Icon: FolderKanban, allow: can.content },
      { href: '/site/studio', label: 'Mockup Studio', Icon: MonitorSmartphone, allow: can.content },
      { href: '/site/services', label: 'שירותים', Icon: Sparkles, allow: can.content },
      { href: '/site/testimonials', label: 'המלצות', Icon: MessageSquareQuote, allow: can.content },
      { href: '/site/posts', label: 'מאמרים', Icon: BookOpenText, allow: can.content },
      { href: '/site/media', label: 'ספריית מדיה', Icon: Images, allow: can.content },
      { href: '/site/settings', label: 'הגדרות האתר', Icon: Settings2, allow: can.content },
    ],
  },
  { label: 'בקרה', items: [{ href: '/site/team', label: 'צוות והרשאות', Icon: ShieldCheck, allow: can.team }] },
];

const DOCK: Item[] = [
  { href: '/site', label: 'בית', Icon: Home, allow: all, exact: true },
  { href: '/site/leads', label: 'פניות', Icon: Inbox, allow: can.leads },
  { href: '/site/analytics', label: 'אנליטיקה', Icon: BarChart3, allow: can.analytics },
  { href: '/site/pages', label: 'תוכן', Icon: FileText, allow: can.content },
  { href: '/site/demos', label: 'הדמיות', Icon: MonitorPlay, allow: all },
];

function isActive(path: string, it: Item) {
  return it.exact ? path === it.href : path === it.href || path.startsWith(it.href + '/');
}

export function AdminShell({ me, children }: { me: SiteMe; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [more, setMore] = useState(false);
  const [q, setQ] = useState('');
  // Sidebar collapsed to an icon rail; remembered on this device (read after mount, so server and client agree).
  const [rail, setRail] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setRail(localStorage.getItem('adm-rail') === '1'), 0);
    return () => window.clearTimeout(t);
  }, []);
  const toggleRail = () => setRail((v) => { localStorage.setItem('adm-rail', v ? '0' : '1'); return !v; });
  const search = useRef<HTMLInputElement>(null);
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.allow(me.role)) })).filter((g) => g.items.length);
  const flat = groups.flatMap((g) => g.items);
  const current = [...flat].sort((a, b) => b.href.length - a.href.length).find((i) => isActive(path, i));
  const dock = DOCK.filter((i) => i.allow(me.role));

  // ⌘K / Ctrl+K focuses search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        search.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    const hit = flat.find((i) => i.label.includes(term));
    if (hit && term) router.push(hit.href);
    else if (term && can.leads(me.role)) router.push(`/site/leads?q=${encodeURIComponent(term)}&f=all`);
    setQ('');
  };

  const initial = (me.name || me.email || '?').trim().charAt(0).toUpperCase();

  return (
    <div className="adm" data-rail={rail}>
      <aside className="adm__rail g" aria-label="ניווט ניהול האתר">
        <div className="adm__brandrow">
          <Link href="/" className="adm__brand" aria-label="חזרה ל־RIMOV">
            <Wordmark />
            <span><small>ניהול האתר</small></span>
          </Link>
          <button type="button" className="adm__toggle" onClick={toggleRail} aria-pressed={rail} aria-label={rail ? 'הרחבת התפריט' : 'כיווץ התפריט'}>
            {rail ? <PanelRightOpen size={16} aria-hidden /> : <PanelRightClose size={16} aria-hidden />}
          </button>
        </div>
        <form className="adm__search" onSubmit={submit} role="search">
          <Search size={16} strokeWidth={1.8} aria-hidden />
          <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש פנייה או מסך" aria-label="חיפוש" />
          <kbd aria-hidden>⌘K</kbd>
        </form>
        {groups.map((g) => (
          <div key={g.label}>
            <div className="adm__group">{g.label}</div>
            <nav className="adm__nav">
              {g.items.map((it) => (
                <Link key={it.href} href={it.href} prefetch className={`adm__link${current === it ? ' is-active' : ''}`} aria-current={current === it ? 'page' : undefined} title={rail ? it.label : undefined}>
                  <it.Icon size={19} strokeWidth={1.7} aria-hidden />
                  <span>{it.label}</span>
                </Link>
              ))}
            </nav>
          </div>
        ))}
        <div className="adm__me">
          <span className="adm__avatar" aria-hidden>{initial}</span>
          <div>
            <b>{me.name || me.email}</b>
            <span>{ROLE_LABEL[me.role]}</span>
          </div>
          <Link href="/" aria-label="חזרה למסך הבית של RIMOV" title="RIMOV">
            <ChevronRight size={18} strokeWidth={1.8} aria-hidden />
          </Link>
        </div>
      </aside>

      <header className="adm__top g">
        <Link href="/" className="adm__brand" aria-label="חזרה ל־RIMOV"><ChevronRight size={20} strokeWidth={1.8} aria-hidden /></Link>
        <span className="adm__top-title">{current?.label ?? 'ניהול האתר'}</span>
        <span className="adm__avatar" aria-hidden>{initial}</span>
      </header>

      <main className="adm__main">{children}</main>

      <nav className="adm__dock g" aria-label="ניווט ראשי">
        {dock.map((it) => (
          <Link key={it.href} href={it.href} prefetch className={`adm__tab${current?.href === it.href || (it.href === '/site/pages' && current && ['/site/projects', '/site/services', '/site/testimonials', '/site/posts', '/site/media', '/site/settings'].includes(current.href)) ? ' is-active' : ''}`}>
            <it.Icon size={21} strokeWidth={1.7} aria-hidden />
            {it.label}
          </Link>
        ))}
        <button type="button" className="adm__tab" onClick={() => setMore(true)} aria-expanded={more}>
          <Ellipsis size={21} strokeWidth={1.7} aria-hidden />
          עוד
        </button>
      </nav>

      {more && (
        <div className="adm-sheet" role="dialog" aria-modal="true" aria-label="כל המסכים" onClick={() => setMore(false)}>
          <div className="adm-sheet__panel g g--solid" onClick={(e) => e.stopPropagation()}>
            <div className="adm-sheet__head">
              <b>כל המסכים</b>
              <button type="button" className="iconbtn" onClick={() => setMore(false)} aria-label="סגירה"><X size={20} aria-hidden /></button>
            </div>
            <div className="adm-more">
              {flat.map((it) => (
                <Link key={it.href} href={it.href} onClick={() => setMore(false)} className={`adm__link${current === it ? ' is-active' : ''}`}>
                  <it.Icon size={20} strokeWidth={1.7} aria-hidden />
                  {it.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
