'use client';

import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { markDevice } from '@/app/site/analytics/actions';
import { ago } from '@/app/site/_components/format';
import { channelLabel, DEVICE_LABEL, fmt, type DeviceRow, type Devices } from '@/lib/site/analytics';

const ICON: Record<string, typeof Monitor> = { mobile: Smartphone, tablet: Tablet, desktop: Monitor };
/** Far more entries than any real visitor makes: probably the owner's own device. Only a hint, never automatic. */
const suspicious = (r: DeviceRow) => !r.excluded && r.entries >= 15;

/** The headline: how many different devices. Each one counts once, however many times it comes back. */
export function DevicesPanel({ d, admin, views, visits }: { d: Devices; admin: boolean; views: number; visits: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mine, setMine] = useState('');
  const [all, setAll] = useState(false);
  const [error, setError] = useState('');

  // The browser an admin works from is left out of the count, unless they already chose otherwise.
  useEffect(() => {
    const t = window.setTimeout(async () => {
      let id = '';
      try { id = localStorage.getItem('rimov_vid') ?? ''; } catch { /* storage blocked */ }
      if (!id) return;
      setMine(id);
      let told = false;
      try { told = sessionStorage.getItem('rimov-own-device') === id; sessionStorage.setItem('rimov-own-device', id); } catch { /* storage blocked */ }
      if (admin && !told) { const r = await markDevice(id, true, 'המכשיר שלי', true); if (r.ok) start(() => router.refresh()); }
    }, 0);
    return () => window.clearTimeout(t);
  }, [admin, router]);

  const mark = (r: DeviceRow, excluded: boolean) => start(async () => {
    setError('');
    const x = await markDevice(r.id, excluded, excluded ? r.label ?? 'לא לספור' : null);
    if (x.ok) router.refresh(); else setError(x.error);
  });
  const rows = [...d.rows].sort((a, b) => Number(suspicious(b)) - Number(suspicious(a)) || Number(a.excluded) - Number(b.excluded) || b.lastAt.localeCompare(a.lastAt));
  const shown = all ? rows : rows.slice(0, 8);

  return (
    <>
      <section className="an-dev" aria-label="כמה מכשירים נכנסו">
        <div className="an-dev__n"><b>{fmt(d.devices)}</b><span>{d.devices === 1 ? 'מכשיר נכנס לאתר' : 'מכשירים שונים נכנסו לאתר'}</span>
          <small className="an-dev__views">{views === 1 ? 'צפייה אחת' : `${fmt(views)} צפיות`} · {visits === 1 ? 'כניסה אחת' : `${fmt(visits)} כניסות`}</small>
        </div>
        <dl>
          <div><dt>פעם ראשונה</dt><dd>{fmt(d.fresh)}</dd></div>
          <div><dt>חזרו שוב</dt><dd>{fmt(d.back)}</dd></div>
          {d.byType.map((t) => <div key={t.device ?? 'x'}><dt>{t.device ? DEVICE_LABEL[t.device] ?? t.device : 'לא ידוע'}</dt><dd>{fmt(t.n)}</dd></div>)}
        </dl>
        <p>כל מכשיר נספר פעם אחת, גם אם נכנס עשר פעמים. נספרים רק מי שאישרו מדידה באתר.{d.excluded ? ` ${d.excluded === 1 ? 'מכשיר אחד שלך לא נספר' : `${d.excluded} מכשירים שסימנת לא נספרים`}.` : ''}</p>
      </section>

      {rows.length ? (
        <section className="an-card" style={{ gridColumn: '1 / -1' }} aria-label="המכשירים" aria-busy={pending}>
          <h2>המכשירים שנכנסו</h2>
          {error ? <p role="alert">{error}</p> : null}
          <ul className="an-devs">
            {shown.map((r) => {
              const Icon = ICON[r.device ?? ''] ?? Monitor;
              return (
                <li key={r.id} data-off={r.excluded}>
                  <Icon size={24} strokeWidth={1.5} aria-hidden />
                  <span className="an-devs__t">
                    <b>{r.id === mine ? 'המכשיר הזה' : r.label && r.excluded ? r.label : r.device ? DEVICE_LABEL[r.device] ?? r.device : 'מכשיר'}{r.lead ? <em>השאיר פרטים</em> : r.contacts ? <em>לחץ ליצירת קשר</em> : null}</b>
                    <small>{channelLabel(r.channel ?? 'direct')} · {r.entries === 1 ? 'כניסה אחת' : `${fmt(r.entries)} כניסות`} · {r.pages === 1 ? 'עמוד אחד' : `${fmt(r.pages)} עמודים`} · {ago(r.lastAt)}</small>
                    {suspicious(r) ? <strong>הרבה מאוד כניסות. זה מכשיר שלך?</strong> : null}
                  </span>
                  {admin ? <button type="button" className={suspicious(r) ? 'an-btn' : 'an-btn an-btn--line'} disabled={pending} onClick={() => mark(r, !r.excluded)}>{r.excluded ? 'לספור' : suspicious(r) ? 'כן, לא לספור' : 'לא לספור'}</button> : null}
                </li>
              );
            })}
          </ul>
          {rows.length > 8 ? <button type="button" className="an-btn an-btn--line" onClick={() => setAll((x) => !x)}>{all ? 'להציג פחות' : `כל ${rows.length} המכשירים`}</button> : null}
        </section>
      ) : null}
    </>
  );
}
