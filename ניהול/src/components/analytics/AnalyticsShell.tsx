'use client';

import { Activity, Moon, RefreshCw, Sun } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Wordmark } from '@/components/Wordmark';
import {
  channelLabel, DEVICE_LABEL, filtersToQuery, pageName, presetRange, RANGE_PRESETS, shiftDay, todayIL, VIEWS,
  type Filters, type Options, type ViewId,
} from '@/lib/site/analytics';

interface Props {
  view: ViewId;
  filters: Filters;
  options: Options;
  active: number | null;
  extra?: { path?: string; group?: string };
  children: React.ReactNode;
}

export function AnalyticsShell({ view, filters, options, active, extra, children }: Props) {
  const router = useRouter();
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [pending, start] = useTransition();
  useEffect(() => {
    const t = window.setTimeout(() => setTheme(localStorage.getItem('an-theme') === 'dark' ? 'dark' : 'light'), 0);
    return () => window.clearTimeout(t);
  }, []);
  const flip = () => setTheme((t) => { const n = t === 'dark' ? 'light' : 'dark'; localStorage.setItem('an-theme', n); return n; });

  const href = (patch: Partial<Filters> & { v?: string; path?: string; group?: string }) => {
    const merged = { ...filters, v: view, ...extra, ...patch };
    return `/site/analytics?${filtersToQuery(merged)}`;
  };
  const go = (patch: Partial<Filters>) => start(() => router.push(href(patch)));

  const today = todayIL();
  const days = Math.round((Date.parse(filters.to) - Date.parse(filters.from)) / 86_400_000) + 1;
  const activePreset = RANGE_PRESETS.find((p) => filters.to === today && days === p.days)?.id ?? 'custom';
  const showFilters = view !== 'settings';

  return (
    <div className="an" data-theme={theme}>
      <header className="an-head">
        <div className="an-head__brand">
          <Wordmark className="an-head__logo" />
          <div>
            <h1>אנליטיקה</h1>
            <p>מה קורה באתר באמת: מי הגיע, מאיפה, על מה לחצו ומה הפך לפנייה. הכול ממדידה פנימית של RIMOV, בלי ספק חיצוני.</p>
          </div>
        </div>
        <div className="an-head__tools">
          <span className={`an-live${active ? ' is-on' : ''}`} aria-live="polite"><i aria-hidden />{active ? `${active} גולשים פעילים עכשיו` : 'אין גולשים פעילים כרגע'}</span>
          <button type="button" className="an-iconbtn" onClick={() => start(() => router.refresh())} aria-label="רענון נתונים" title="רענון">
            <RefreshCw size={17} strokeWidth={1.6} className={pending ? 'an-spin' : ''} aria-hidden />
          </button>
          <button type="button" className="an-iconbtn" onClick={flip} aria-label={theme === 'dark' ? 'מעבר לתצוגה בהירה' : 'מעבר לתצוגה כהה'} title={theme === 'dark' ? 'בהיר' : 'כהה'}>
            {theme === 'dark' ? <Sun size={17} strokeWidth={1.6} aria-hidden /> : <Moon size={17} strokeWidth={1.6} aria-hidden />}
          </button>
        </div>
      </header>

      <nav className="an-tabs" aria-label="מסכי אנליטיקה">
        {VIEWS.map((t) => (
          <Link key={t.id} href={`/site/analytics?${filtersToQuery({ ...filters, v: t.id })}`} className={`an-tab${t.id === view ? ' is-on' : ''}`} aria-current={t.id === view ? 'page' : undefined}>{t.label}</Link>
        ))}
      </nav>

      {showFilters && (
        <section className="an-bar" aria-label="טווח וסינון" aria-busy={pending}>
          <div className="an-seg" role="group" aria-label="טווח זמן">
            {RANGE_PRESETS.map((p) => (
              <button key={p.id} type="button" className={p.id === activePreset ? 'is-on' : ''} aria-pressed={p.id === activePreset} onClick={() => go(presetRange(p.days))}>{p.label}</button>
            ))}
          </div>
          <label className="an-field">מ־<input type="date" value={filters.from} max={filters.to} onChange={(e) => e.target.value && go({ from: e.target.value })} aria-label="מתאריך" /></label>
          <label className="an-field">עד<input type="date" value={filters.to} min={filters.from} max={today} onChange={(e) => e.target.value && go({ to: e.target.value > today ? today : e.target.value })} aria-label="עד תאריך" /></label>
          <span className="an-bar__sp" />
          <label className="an-field">מקור
            <select value={filters.channel ?? ''} onChange={(e) => go({ channel: e.target.value })} aria-label="סינון לפי מקור">
              <option value="">הכול</option>
              {options.channels.map((c) => <option key={c} value={c}>{channelLabel(c)}</option>)}
            </select>
          </label>
          <label className="an-field">קמפיין
            <select value={filters.campaign ?? ''} onChange={(e) => go({ campaign: e.target.value })} aria-label="סינון לפי קמפיין">
              <option value="">הכול</option>
              {options.campaigns.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="an-field">עמוד נחיתה
            <select value={filters.landing ?? ''} onChange={(e) => go({ landing: e.target.value })} aria-label="סינון לפי עמוד נחיתה">
              <option value="">הכול</option>
              {options.landings.map((c) => <option key={c} value={c}>{pageName(c)}</option>)}
            </select>
          </label>
          <label className="an-field">מכשיר
            <select value={filters.device ?? ''} onChange={(e) => go({ device: e.target.value })} aria-label="סינון לפי מכשיר">
              <option value="">הכול</option>
              {Object.entries(DEVICE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          {(filters.channel || filters.campaign || filters.landing || filters.device) && (
            <button type="button" className="an-btn an-btn--line" onClick={() => go({ channel: '', campaign: '', landing: '', device: '' })}>ניקוי סינון</button>
          )}
        </section>
      )}

      <div className={pending ? 'an-pending' : ''}>{children}</div>
      <p className="an-note" style={{ textAlign: 'center' }}><Activity size={13} aria-hidden style={{ verticalAlign: '-2px' }} /> טווח: {filters.from} עד {filters.to} · {days} ימים · השוואה לתקופה הקודמת: {shiftDay(filters.from, -days)} עד {shiftDay(filters.from, -1)}</p>
    </div>
  );
}
