'use client';

import { ChevronDown, Inbox, Menu, PanelRightClose, PanelRightOpen, Search, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { navCounts, type NavCounts } from '@/app/crm/flow-actions';
import { Palette } from '@/app/crm/_components/Palette';
import { ToastProvider } from '@/app/crm/_components/ui';
import { Wordmark } from '@/components/Wordmark';
import { isActive, navFor, type NavItem, type NavMe } from './nav';
import './shell.css';

/** The one frame around everything: black menu grouped by the order of work, ⌘K, and a tab bar on the phone. */
export function RimovShell({ me, counts: first, children }: { me: NavMe; counts: NavCounts | null; children: React.ReactNode }) {
  const path = usePathname();
  const groups = navFor(me);
  const flat = groups.flatMap((g) => g.items);
  const current = [...flat].sort((a, b) => b.href.length - a.href.length).find((i) => isActive(path, i));
  const [rail, setRail] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [sheet, setSheet] = useState(false);
  const [palette, setPalette] = useState(false);
  const [live, setLive] = useState<NavCounts | null>(null);
  const [alert, setAlert] = useState(false);
  const seen = useRef(first?.latestLeadAt ?? null);
  const counts = live ?? first;

  useEffect(() => {
    const t = window.setTimeout(() => setRail(localStorage.getItem('rs-rail') === '1'), 0);
    return () => window.clearTimeout(t);
  }, []);
  const toggleRail = () => setRail((v) => { localStorage.setItem('rs-rail', v ? '0' : '1'); return !v; });

  const [lastPath, setLastPath] = useState(path);
  if (lastPath !== path) { setLastPath(path); setSheet(false); setLive(null); }

  // A lead that arrives while the system is open shows up by itself.
  useEffect(() => {
    if (!me.owner) return;
    const tick = async () => {
      if (document.visibilityState !== 'visible') return;
      const r = await navCounts().catch(() => null);
      if (!r?.ok) return;
      setLive(r.data);
      if (r.data.latestLeadAt && r.data.latestLeadAt !== seen.current) { seen.current = r.data.latestLeadAt; setAlert(true); }
    };
    const id = window.setInterval(tick, 45_000);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, [me.owner]);

  useEffect(() => {
    if (!me.owner) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [me.owner]);

  useEffect(() => {
    if (!sheet) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheet(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [sheet]);

  // Sliding highlight on the phone bar
  const bar = useRef<HTMLElement>(null);
  const [blob, setBlob] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const el = bar.current?.querySelector<HTMLElement>('[data-on="true"]');
      setBlob(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [path, sheet]);

  const tabs = (me.owner ? ['/crm', '/crm/leads', '/crm/clients', '/crm/projects'] : ['/site', '/site/leads', '/site/analytics', '/site/projects'])
    .map((h) => flat.find((i) => i.href === h)).filter((i): i is NavItem => !!i);
  const n = (it: NavItem) => (it.count && counts ? counts[it.count] : 0);
  const link = (it: NavItem) => (
    <Link key={it.href} href={it.href} className="rs__item" title={rail ? it.label : undefined} aria-current={current === it ? 'page' : undefined}>
      <it.Icon size={19} strokeWidth={1.8} aria-hidden />
      <span>{it.label}</span>
      {n(it) > 0 ? <b className="rs__count">{n(it)}</b> : null}
    </Link>
  );

  return (
    <ToastProvider>
      <div className="rs" data-rail={rail}>
        <aside className="rs__side" aria-label="תפריט ראשי">
          <div className="rs__brand">
            <Link href="/" aria-label="RIMOV · כל המערכות"><Wordmark /></Link>
            <button type="button" onClick={toggleRail} aria-pressed={rail} aria-label={rail ? 'הרחבת התפריט' : 'כיווץ התפריט'}>
              {rail ? <PanelRightOpen size={17} aria-hidden /> : <PanelRightClose size={17} aria-hidden />}
            </button>
          </div>
          {me.owner ? (
            <button type="button" className="rs__search" onClick={() => setPalette(true)} aria-label="חיפוש">
              <Search size={17} aria-hidden /><span>חיפוש</span><kbd>⌘K</kbd>
            </button>
          ) : null}
          <nav className="rs__nav">
            {groups.map((g) => {
              const shown = !g.fold || (open[g.id] ?? (!!current && g.items.includes(current)));
              return (
                <div key={g.id} className="rs__group">
                  {g.fold
                    ? <button type="button" className="rs__label rs__label--btn" aria-expanded={shown} onClick={() => setOpen((o) => ({ ...o, [g.id]: !shown }))}><span>{g.label}</span><ChevronDown size={15} aria-hidden /></button>
                    : <span className="rs__label"><span>{g.label}</span></span>}
                  <div className="rs__fold" data-open={shown} inert={!shown}><div>{g.items.map(link)}</div></div>
                </div>
              );
            })}
          </nav>
          <div className="rs__me"><i aria-hidden>{me.name.slice(0, 1).toUpperCase()}</i><bdi>{me.name}</bdi></div>
        </aside>

        <div className="rs__main">
          <header className="rs__top">
            <Link href="/" aria-label="RIMOV · כל המערכות"><Wordmark /></Link>
            {me.owner ? <button type="button" onClick={() => setPalette(true)} aria-label="חיפוש"><Search size={20} aria-hidden /></button> : null}
          </header>
          {alert ? (
            <div className="rs__alert" role="status">
              <Inbox size={20} aria-hidden /><b>נכנס ליד חדש</b>
              <Link href="/crm/leads" onClick={() => setAlert(false)}>לפתוח</Link>
              <button type="button" onClick={() => setAlert(false)} aria-label="סגירה"><X size={18} aria-hidden /></button>
            </div>
          ) : null}
          {children}
        </div>

        <nav className="rs__bar" ref={bar} aria-label="ניווט מהיר">
          {blob ? <span className="rs__blob" aria-hidden style={{ transform: `translateX(${blob.x}px)`, width: blob.w }} /> : null}
          {tabs.map((it) => (
            <Link key={it.href} href={it.href} data-on={!sheet && current === it} aria-current={current === it ? 'page' : undefined}>
              <it.Icon size={21} strokeWidth={1.8} aria-hidden /><span>{it.label}</span>
              {n(it) > 0 ? <b className="rs__count">{n(it)}</b> : null}
            </Link>
          ))}
          <button type="button" data-on={sheet || !tabs.includes(current!)} onClick={() => setSheet((s) => !s)} aria-expanded={sheet}><Menu size={21} strokeWidth={1.8} aria-hidden /><span>עוד</span></button>
        </nav>

        {sheet ? (
          <div className="rs__sheet" role="dialog" aria-modal="true" aria-label="כל המסכים">
            {groups.map((g) => (
              <section key={g.id}><h2>{g.label}</h2><div>{g.items.map((it) => (
                <Link key={it.href} href={it.href} onClick={() => setSheet(false)} aria-current={current === it ? 'page' : undefined}><it.Icon size={22} strokeWidth={1.7} aria-hidden /><span>{it.label}</span>{n(it) > 0 ? <b className="rs__count">{n(it)}</b> : null}</Link>
              ))}</div></section>
            ))}
          </div>
        ) : null}
        {palette ? <div className="crm rs__pal"><Palette onClose={() => setPalette(false)} /></div> : null}
      </div>
    </ToastProvider>
  );
}
