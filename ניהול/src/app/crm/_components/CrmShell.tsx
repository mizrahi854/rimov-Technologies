'use client';

import {
  ArrowRight, Building2, CheckSquare, FileSignature, FileText, Folder, FolderKanban, Globe, KeyRound, LayoutGrid, ListChecks, Menu, Plus, Search, Settings, Sun,
  PanelRightClose, PanelRightOpen, Users, Wallet, X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Wordmark } from '@/components/Wordmark';
import type { SearchHit } from '@/lib/crm/types';
import { search } from '../actions';
import { Dialog, ToastProvider } from './ui';

type Item = { href: string; label: string; Icon: typeof Sun; exact?: boolean };
const MAIN: Item[] = [
  { href: '/crm', label: 'היום', Icon: Sun, exact: true },
  { href: '/crm/clients', label: 'לקוחות', Icon: Users },
  { href: '/crm/projects', label: 'פרויקטים', Icon: FolderKanban },
  { href: '/crm/tasks', label: 'משימות', Icon: ListChecks },
  { href: '/crm/sites', label: 'אתרים ותחזוקה', Icon: Globe },
  { href: '/crm/finance', label: 'כספים', Icon: Wallet },
  { href: '/crm/agreements', label: 'הסכמים', Icon: FileSignature },
  { href: '/crm/documents', label: 'מסמכים', Icon: FileText },
  { href: '/crm/files', label: 'קבצים', Icon: Folder },
];
const MORE: Item[] = [
  { href: '/crm/settings', label: 'הגדרות ופורטל', Icon: Settings },
  { href: '/crm/vault', label: 'כספת', Icon: KeyRound },
];
const BAR: Item[] = [MAIN[0]!, MAIN[1]!, MAIN[2]!, MAIN[3]!];

const active = (path: string, it: Item) => (it.exact ? path === it.href : path === it.href || path.startsWith(it.href + '/'));

export function CrmShell({ email, pendingAccounts, children }: { email: string; pendingAccounts: number; children: React.ReactNode }) {
  const path = usePathname();
  const [palette, setPalette] = useState(false);
  const [more, setMore] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // Sidebar collapsed to an icon rail; remembered on this device (read after mount, so server and client agree).
  const [rail, setRail] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setRail(localStorage.getItem('crm-rail') === '1'), 0);
    return () => window.clearTimeout(t);
  }, []);
  const toggleRail = () => setRail((v) => { localStorage.setItem('crm-rail', v ? '0' : '1'); return !v; });
  const navRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<number | null>(null);
  const [barPill, setBarPill] = useState<{ x: number; w: number } | null>(null);
  const all = [...MAIN, ...MORE];
  const current = [...all].sort((a, b) => b.href.length - a.href.length).find((i) => active(path, i));

  useLayoutEffect(() => {
    // Measures the active item in the DOM to place the sliding indicator.
    const el = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    setPill(el ? el.offsetTop : null);
    const b = barRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    setBarPill(b ? { x: b.offsetLeft, w: b.offsetWidth } : null);
  }, [path, rail]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(true); }
    };
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('scroll', onScroll); };
  }, []);
  const [morePath, setMorePath] = useState(path);
  if (morePath !== path) { setMorePath(path); setMore(false); }

  const link = (it: Item, cls: string) => (
    <Link key={it.href} href={it.href} className={cls} title={rail ? it.label : undefined} aria-current={active(path, it) ? 'page' : undefined}>
      <it.Icon size={18} strokeWidth={1.6} aria-hidden />
      <span>{it.label}</span>
      {it.href === '/crm/settings' && pendingAccounts > 0 ? <span className="count" aria-label={`${pendingAccounts} חשבונות ממתינים לשיוך`}>{pendingAccounts}</span> : null}
    </Link>
  );

  return (
    <ToastProvider>
      <div className="cs" data-rail={rail}>
        <aside className="cs__side" aria-label="ניווט CRM">
          <div className="cs__brandrow">
            <Link href="/crm" className="cs__brand" aria-label="RIMOV CRM · היום"><Wordmark /><span>CRM</span></Link>
            <button type="button" className="cs__toggle" onClick={toggleRail} aria-pressed={rail} aria-label={rail ? 'הרחבת התפריט' : 'כיווץ התפריט'}>
              {rail ? <PanelRightOpen size={16} aria-hidden /> : <PanelRightClose size={16} aria-hidden />}
            </button>
          </div>
          <nav className="cs__nav" ref={navRef}>
            {pill !== null ? <span className="cs__pill" aria-hidden style={{ transform: `translateY(${pill}px)`, top: 0 }} /> : null}
            <span className="cs__navlabel">תפריט</span>
            {MAIN.map((it) => link(it, 'cs__item'))}
            <span className="cs__navlabel">ניהול</span>
            {MORE.map((it) => link(it, 'cs__item'))}
          </nav>
          <div className="cs__foot">
            <Link href="/" className="cs__item"><LayoutGrid size={18} strokeWidth={1.6} aria-hidden /><span>כל המערכות</span></Link>
            <div className="cs__user" title={email}><span className="cs__avatar" aria-hidden>{email.slice(0, 1).toUpperCase()}</span><span><bdi dir="ltr">{email}</bdi></span></div>
          </div>
        </aside>

        <div className="cs__main">
          <header className="cs__head" data-scrolled={scrolled}>
            <span className="cs__mtitle">{current?.label ?? 'CRM'}</span>
            <button type="button" className="cs__search" onClick={() => setPalette(true)} aria-label="חיפוש (⌘K)">
              <Search size={18} strokeWidth={1.6} aria-hidden /><span>חיפוש לקוח, פרויקט, משימה…</span><kbd>⌘K</kbd>
            </button>
            <div className="cs__headend">
              <Link href="/crm/clients?new=1" className="cb cb--primary cb--sm"><Plus aria-hidden /><span>לקוח חדש</span></Link>
            </div>
          </header>
          <main className="cs__content" id="main">{children}</main>
        </div>

        <nav className="cs__bar" ref={barRef} aria-label="ניווט מהיר">
          {barPill ? <span className="cs__barpill" aria-hidden style={{ transform: `translateX(${barPill.x}px)`, width: barPill.w, left: 0 }} /> : null}
          {BAR.map((it) => (
            <Link key={it.href} href={it.href} className="cs__baritem" aria-current={active(path, it) ? 'page' : undefined}>
              <it.Icon size={20} strokeWidth={1.6} aria-hidden /><span>{it.label}</span>
            </Link>
          ))}
          <button type="button" className="cs__baritem" style={{ border: 0, background: 'none', font: 'inherit' }} onClick={() => setMore(true)}
            aria-current={!BAR.some((b) => active(path, b)) ? 'page' : undefined} aria-haspopup="dialog">
            <Menu size={20} strokeWidth={1.6} aria-hidden /><span>עוד</span>
          </button>
        </nav>
      </div>

      <Dialog open={more} onClose={() => setMore(false)} title="עוד">
        <div className="list card">
          {[...MAIN.slice(4), ...MORE].map((it) => (
            <Link key={it.href} href={it.href} className="li" aria-current={active(path, it) ? 'page' : undefined}>
              <it.Icon size={20} strokeWidth={1.6} aria-hidden /><span className="li__main li__title">{it.label}</span>
              {it.href === '/crm/settings' && pendingAccounts > 0 ? <span className="bdg bdg--ink">{pendingAccounts} ממתינים</span> : null}
            </Link>
          ))}
          <Link href="/" className="li"><ArrowRight size={20} strokeWidth={1.6} aria-hidden /><span className="li__main li__title">כל המערכות</span></Link>
        </div>
      </Dialog>

      {palette ? <Palette onClose={() => setPalette(false)} /> : null}
    </ToastProvider>
  );
}

const HIT_ICON: Record<SearchHit['type'], typeof Sun> = { client: Building2, project: FolderKanban, task: CheckSquare, file: Folder, site: Globe, document: FileText };
const HIT_GROUP: Record<SearchHit['type'], string> = { client: 'לקוחות ואנשי קשר', project: 'פרויקטים', task: 'משימות', file: 'קבצים', site: 'אתרים', document: 'מסמכים' };
const hitHref = (h: SearchHit) => ({ client: `/crm/clients/${h.id}`, project: `/crm/projects/${h.id}`, task: `/crm/tasks?open=${h.id}`, file: `/crm/files?q=${encodeURIComponent(h.title)}`, site: `/crm/sites/${h.id}`, document: `/crm/documents/${h.id}` })[h.type];

function Palette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'error' | 'done'>('idle');
  const [sel, setSel] = useState(0);
  const seq = useRef(0);

  useEffect(() => {
    back.current = document.activeElement as HTMLElement;
    input.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; back.current?.focus?.(); };
  }, []);

  const short = q.trim().length < 2;
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const n = ++seq.current;
    const t = setTimeout(async () => {
      setState('loading');
      const r = await search(term).catch(() => null);
      if (n !== seq.current) return;
      if (!r || !r.ok) { setState('error'); return; }
      // de-duplicate (a client can match by name and by contact)
      const seen = new Set<string>();
      setHits(r.data.filter((h) => { const k = h.type + h.id; if (seen.has(k)) return false; seen.add(k); return true; }));
      setSel(0);
      setState('done');
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const go = useCallback((h: SearchHit) => { onClose(); router.push(hitHref(h)); }, [onClose, router]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, shownHits.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    else if (e.key === 'Enter' && shownHits[sel]) { e.preventDefault(); go(shownHits[sel]!); }
  };

  const view = short ? 'idle' : state;
  const shownHits = short ? [] : hits;
  const rows = shownHits.map((h, i) => ({ h, i, head: i === 0 || HIT_GROUP[shownHits[i - 1]!.type] !== HIT_GROUP[h.type] }));
  return (
    <div className="pal" onKeyDown={onKey}>
      <div className="pal__scrim" onClick={onClose} />
      <div className="pal__panel" role="dialog" aria-modal="true" aria-label="חיפוש">
        <div className="pal__input">
          <Search size={18} strokeWidth={1.6} aria-hidden />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש לקוח, טלפון, מייל, פרויקט, משימה או קובץ"
            role="combobox" aria-expanded={shownHits.length > 0} aria-controls="pal-list" aria-activedescendant={shownHits[sel] ? `pal-${sel}` : undefined} aria-autocomplete="list" />
          <button className="cb cb--ghost cb--icon cb--sm" onClick={onClose} aria-label="סגירה"><X aria-hidden /></button>
        </div>
        <div className="pal__results" id="pal-list" role="listbox" aria-label="תוצאות">
          {view === 'idle' ? <p className="pal__status">הקלד לפחות שני תווים. חצים לבחירה, Enter לפתיחה, Esc לסגירה.</p> : null}
          {view === 'loading' && !shownHits.length ? <p className="pal__status" aria-live="polite">מחפש…</p> : null}
          {view === 'error' ? <p className="pal__status" role="alert">החיפוש לא זמין כרגע. נסה שוב.</p> : null}
          {view === 'done' && !shownHits.length ? <p className="pal__status" aria-live="polite">אין תוצאות ל״{q.trim()}״</p> : null}
          {rows.map(({ h, i, head }) => {
            const Icon = HIT_ICON[h.type];
            return (
              <div key={h.type + h.id}>
                {head ? <div className="pal__group">{HIT_GROUP[h.type]}</div> : null}
                <div id={`pal-${i}`} role="option" aria-selected={i === sel} className="pal__opt" onMouseEnter={() => setSel(i)} onClick={() => go(h)}>
                  <Icon aria-hidden /><span className="li__main"><span className="li__title">{h.title}</span>{h.sub ? <span className="li__sub">{h.sub}</span> : null}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
