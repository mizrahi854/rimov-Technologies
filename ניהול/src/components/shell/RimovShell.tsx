'use client';

import { Bell, Inbox, LayoutGrid, Menu, Search, Unplug, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { navCounts, type NavCounts } from '@/app/crm/flow-actions';
import { Palette } from '@/app/crm/_components/Palette';
import { ToastProvider } from '@/app/crm/_components/ui';
import { Wordmark } from '@/components/Wordmark';
import { areasFor, isActive, isOffline, systemOf, type NavArea, type NavItem, type NavMe } from './nav';
import './shell.css';
import './glass.css';

/** Measures the active pill so one highlight can slide between them. */
function useBlob(ref: RefObject<HTMLElement | null>, key: string) {
  const [blob, setBlob] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = () => {
      const on = el.querySelector<HTMLElement>('[data-on="true"]');
      setBlob(on ? { x: on.offsetLeft, w: on.offsetWidth } : null);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, key]);
  return blob;
}

const hello = () => {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  return h < 5 ? 'לילה טוב' : h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : h < 21 ? 'ערב טוב' : 'לילה טוב';
};
const first1 = (name: string) => (name.includes('@') ? '' : `, ${name.split(' ')[0]}`);

/** Three systems (CRM, שיווק, ניהול האתר) in one frame: a switch between them, a slim black rail with the areas of work, the pages of the open area in the header, and a tab bar on the phone. */
export function RimovShell({ me, counts: first, children }: { me: NavMe; counts: NavCounts | null; children: React.ReactNode }) {
  const path = usePathname();
  const system = systemOf(path);
  const areas = areasFor(me, system);
  const main = areas.filter((a) => !a.tool);
  const tools = areas.filter((a) => a.tool);
  const flat = areas.flatMap((a) => a.items);
  const current = [...flat].sort((a, b) => b.href.length - a.href.length).find((i) => isActive(path, i));
  const area = areas.find((a) => a.items.includes(current!)) ?? null;
  const [sheet, setSheet] = useState(false);
  const [palette, setPalette] = useState(false);
  const [live, setLive] = useState<NavCounts | null>(null);
  const [alert, setAlert] = useState(false);
  const seen = useRef(first?.latestLeadAt ?? null);
  const counts = live ?? first;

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

  const bar = useRef<HTMLElement>(null);
  const sub = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = sub.current, on = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (el && on && el.scrollWidth > el.clientWidth) el.scrollLeft += on.getBoundingClientRect().left + on.offsetWidth / 2 - el.getBoundingClientRect().left - el.clientWidth / 2;
  }, [path]);
  const barBlob = useBlob(bar, `${path}${sheet}`);

  const n = (it: NavItem) => (it.count && counts ? counts[it.count] ?? 0 : 0);
  const areaN = (a: NavArea) => a.items.reduce((s, i) => s + n(i), 0);
  const tabs = main.slice(0, 4);
  const leadsHref = system === 'site' ? '/site/leads' : '/crm/leads';

  return (
    <ToastProvider>
      <div className="rs">
        <aside className="rs__side">
          <div className="rs__rail">
            <Link className="rs__mark" href="/" aria-label="RIMOV · כל המערכות"><Wordmark /></Link>
            <nav aria-label="תפריט ראשי">
              {main.includes(area!) ? <i className="rs__dot" aria-hidden style={{ transform: `translateY(calc(${main.indexOf(area!)} * (100% + 6px)))` }} /> : null}
              {main.map((a) => (
                <Link key={a.id} className="rs__ico" href={a.items[0]!.href} data-on={a === area} aria-current={a === area ? 'true' : undefined}>
                  <a.Icon size={20} strokeWidth={1.8} aria-hidden /><span>{a.label}</span>
                  {areaN(a) > 0 ? <b className="rs__count">{areaN(a)}</b> : null}
                </Link>
              ))}
            </nav>
            <div className="rs__foot">
              <Link className="rs__ico" href="/"><LayoutGrid size={20} strokeWidth={1.8} aria-hidden /><span>כל המערכות</span></Link>
            </div>
          </div>
        </aside>

        <div className="rs__col">
        <header className="rs__top">
          <Link className="rs__logo" href="/" aria-label="RIMOV · כל המערכות"><Wordmark /></Link>
          {me.owner ? (
            <nav className="rs__sys" data-at={system} data-n={me.role ? 3 : 2} aria-label="מערכת">
              <Link href="/crm" aria-current={system === 'crm' ? 'true' : undefined}>CRM</Link>
              <Link href="/marketing" aria-current={system === 'marketing' ? 'true' : undefined}>שיווק</Link>
              {me.role ? <Link href="/site" aria-current={system === 'site' ? 'true' : undefined}><span><em>ניהול </em>האתר</span></Link> : null}
            </nav>
          ) : null}
          {area && area.items.length > 1 ? (
            <nav className="rs__sub" ref={sub} aria-label={area.label}>
              {area.items.map((it) => (
                <Link key={it.href} href={it.href} aria-current={current === it ? 'page' : undefined}><it.Icon size={17} strokeWidth={1.8} aria-hidden />{it.label}{n(it) > 0 ? <b className="rs__count">{n(it)}</b> : null}</Link>
              ))}
            </nav>
          ) : path === '/crm' ? (
            <div className="rs__hi" suppressHydrationWarning><small suppressHydrationWarning>{new Date().toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', weekday: 'long', day: 'numeric', month: 'long' })}</small><b suppressHydrationWarning>{hello()}{first1(me.name)}</b></div>
          ) : null}
          <div className="rs__tools">
            {me.owner && system === 'crm' ? <button type="button" className="rs__search" onClick={() => setPalette(true)} aria-label="חיפוש"><Search size={18} aria-hidden /><span>חיפוש לקוח, ליד או פרויקט</span><kbd>⌘K</kbd></button> : null}
            {me.owner ? <Link className="rs__tool" href={leadsHref} aria-label={counts?.newLeads ? `${counts.newLeads} לידים חדשים` : 'לידים'}><Bell size={20} strokeWidth={1.8} aria-hidden />{counts?.newLeads ? <i aria-hidden /> : null}</Link> : null}
            {tools.map((a) => (
              <Link key={a.id} className="rs__tool" href={a.items[0]!.href} data-on={a === area} aria-label={a.label} title={a.label}><a.Icon size={20} strokeWidth={1.8} aria-hidden />{areaN(a) > 0 ? <i aria-hidden /> : null}</Link>
            ))}
            <span className="rs__me" title={me.name} aria-hidden>{me.name.slice(0, 1).toUpperCase()}</span>
          </div>
        </header>

        {alert ? (
          <div className="rs__alert" role="status">
            <Inbox size={20} aria-hidden /><b>נכנס ליד חדש</b>
            <Link href="/crm/leads" onClick={() => setAlert(false)}>לפתוח</Link>
            <button type="button" onClick={() => setAlert(false)} aria-label="סגירה"><X size={18} aria-hidden /></button>
          </div>
        ) : null}
        {isOffline(path) ? <p className="rs__off"><Unplug size={18} aria-hidden />המסך הזה עוד לא מחובר לאתר. מה שמפרסמים כאן לא ישתנה ב־rimov-technologies.com.</p> : null}
        <div className="rs__main">
          {children}
        </div>
        </div>

        <nav className="rs__bar" ref={bar} aria-label="ניווט מהיר">
          {barBlob ? <span className="rs__blob" aria-hidden style={{ transform: `translateX(${barBlob.x}px)`, width: barBlob.w }} /> : null}
          {tabs.map((a) => (
            <Link key={a.id} href={a.items[0]!.href} data-on={!sheet && area === a} aria-current={area === a ? 'true' : undefined}>
              <a.Icon size={22} strokeWidth={1.8} aria-hidden /><span>{a.label}</span>
              {areaN(a) > 0 ? <b className="rs__count">{areaN(a)}</b> : null}
            </Link>
          ))}
          <button type="button" data-on={sheet || !area || !tabs.includes(area)} onClick={() => setSheet((s) => !s)} aria-expanded={sheet}><Menu size={22} strokeWidth={1.8} aria-hidden /><span>עוד</span></button>
        </nav>

        {sheet ? (
          <div className="rs__sheet" role="dialog" aria-modal="true" aria-label="כל המסכים">
            {[...main, ...tools].map((a) => (
              <section key={a.id}><h2>{a.label}</h2><div>{a.items.map((it) => (
                <Link key={it.href} href={it.href} onClick={() => setSheet(false)} aria-current={current === it ? 'page' : undefined}><i><it.Icon size={20} strokeWidth={1.8} aria-hidden /></i><span>{it.label}</span>{n(it) > 0 ? <b className="rs__count">{n(it)}</b> : null}</Link>
              ))}</div></section>
            ))}
            <section><h2>RIMOV</h2><div><Link href="/"><i><LayoutGrid size={20} strokeWidth={1.8} aria-hidden /></i><span>כל המערכות</span></Link></div></section>
          </div>
        ) : null}
        {palette ? <div className="crm rs__pal"><Palette onClose={() => setPalette(false)} /></div> : null}
      </div>
    </ToastProvider>
  );
}
