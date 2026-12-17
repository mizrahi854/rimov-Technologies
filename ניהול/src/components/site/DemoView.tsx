'use client';

import {
  BarChart3, Bell, CalendarDays, Check, ClipboardList, FileStack, Home, Inbox, KanbanSquare, MessageCircle, PhoneCall,
  Plus, Receipt, Search, Sparkles, UsersRound, Wrench, X, Building2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { DemoScreen, DemoTemplate, Demos } from '@/lib/site/demos';
import type { Capability } from '@/lib/site/quiz';

const ICON: Record<string, typeof Home> = {
  clients: UsersRound, leads: Inbox, followups: ClipboardList, appointments: CalendarDays, reminders: MessageCircle,
  field: Wrench, properties: Building2, documents: FileStack, invoices: Receipt, reports: BarChart3, team: KanbanSquare,
};
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי'];

export interface DemoProps {
  template: DemoTemplate;
  businessName: string;
  capabilities: string[];
  capabilityInfo: Capability[];
  copy: Demos['copy'];
  /** Public page: the token used for "request a call". */
  token?: string;
  callRequested?: boolean;
  /** Opened from the admin: no call form. */
  internal?: boolean;
  onRequestCall?: (data: { contactName: string; phone: string; message: string }) => Promise<{ ok: true } | { ok: false; error: string }>;
}

export function DemoView({ template, businessName, capabilities, capabilityInfo, copy, internal, callRequested, onRequestCall }: DemoProps) {
  // Only the capabilities this business chose, in their order; fall back to the template's richest screens.
  const screens = useMemo(() => {
    const ids = (capabilities.length ? capabilities : Object.keys(template.screens).slice(0, 4)).filter((id) => template.screens[id]);
    return ids;
  }, [capabilities, template.screens]);
  const [view, setView] = useState<string>('home');
  const [extra, setExtra] = useState<Record<string, string[][]>>({});
  const [fresh, setFresh] = useState<string | null>(null);
  const [panel, setPanel] = useState<'closed' | 'open' | 'done'>(callRequested ? 'done' : 'closed');
  const label = (id: string) => capabilityInfo.find((c) => c.id === id)?.label ?? template.screens[id]?.title ?? id;
  const rows = (id: string) => [...(extra[id] ?? []), ...(template.screens[id]?.rows ?? [])];
  const canTry = screens.includes(template.tryAction.capability);

  const tryIt = () => {
    const id = template.tryAction.capability;
    const row = [...template.tryAction.rowTemplate];
    setExtra((e) => ({ ...e, [id]: [row, ...(e[id] ?? [])] }));
    setFresh(row.join('|'));
    setView(id);
    setTimeout(() => setFresh(null), 2200);
  };

  const style = { '--accent': template.accent || '#D5FF3F' } as React.CSSProperties;
  const max = Math.max(1, ...template.chart);

  return (
    <div className="dv" style={style}>
      <aside className="dv__side" aria-label="תפריט ההדמיה">
        <div className="dv__brand">
          <span className="dv__logo" aria-hidden>{businessName.trim().charAt(0)}</span>
          <div><b>{businessName}</b><small>{template.name}</small></div>
        </div>
        <nav className="dv__nav">
          <button type="button" className={view === 'home' ? 'is-on' : ''} onClick={() => setView('home')}><Home size={18} aria-hidden />ראשי</button>
          {screens.map((id) => {
            const I = ICON[id] ?? Sparkles;
            return (
              <button key={id} type="button" className={view === id ? 'is-on' : ''} onClick={() => setView(id)}>
                <I size={18} aria-hidden />{template.screens[id]!.title}
              </button>
            );
          })}
        </nav>
        <p className="dv__badge">{copy.badge}</p>
      </aside>

      <main className="dv__main">
        <header className="dv__top">
          <div>
            <p className="dv__hello">{template.greeting}, {businessName}</p>
            <h1 className="dv__h">{view === 'home' ? 'מה קורה היום' : template.screens[view]?.title}</h1>
          </div>
          <div className="dv__tools">
            <span className="dv__search" aria-hidden><Search size={15} />חיפוש</span>
            <span className="dv__bell" aria-hidden><Bell size={17} /><i /></span>
            {canTry && <button type="button" className="dv__try" onClick={tryIt}><Plus size={16} aria-hidden />{template.tryAction.label}</button>}
          </div>
        </header>

        {view === 'home' ? (
          <div className="dv__home">
            <div className="dv__kpis">
              {template.kpis.map((k, i) => (
                <div key={k.label} className={`dv__kpi${i === 0 ? ' is-hero' : ''}`}>
                  <span>{k.label}</span>
                  <b>{k.value}</b>
                  <small>{k.delta}</small>
                </div>
              ))}
            </div>
            <div className="dv__row">
              <section className="dv__chart" aria-label={template.chartLabel}>
                <p>{template.chartLabel}</p>
                <b>{template.chart.reduce((a, n) => a + n, 0)}<small>השבוע</small></b>
                <div className="dv__bars">
                  {template.chart.map((n, i) => (
                    <span key={i} className={i === template.chart.indexOf(Math.max(...template.chart)) ? 'is-hi' : ''} style={{ height: `${Math.max(4, (n / max) * 100)}%` }} />
                  ))}
                </div>
                <div className="dv__axis" aria-hidden>{['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'].map((d) => <span key={d}>{d}</span>)}</div>
              </section>
              <section className="dv__panel">
                <p className="dv__panel-title">מה המערכת עושה בשבילכם</p>
                <ul className="dv__caps">
                  {screens.map((id) => {
                    const I = ICON[id] ?? Sparkles;
                    return (
                      <li key={id}>
                        <button type="button" onClick={() => setView(id)}>
                          <i aria-hidden><I size={16} /></i>
                          <span><b>{label(id)}</b><small>{capabilityInfo.find((c) => c.id === id)?.description ?? ''}</small></span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>
          </div>
        ) : (
          <Screen screen={template.screens[view]!} rows={rows(view)} fresh={fresh} />
        )}
      </main>

      {!internal && onRequestCall && (
        <CallPanel copy={copy} state={panel} setState={setPanel} onRequestCall={onRequestCall} />
      )}
      {internal && <div className="dv__internal">מצב צפייה פנימי · כך הלקוח רואה את ההדמיה</div>}
    </div>
  );
}

function Screen({ screen, rows, fresh }: { screen: DemoScreen; rows: string[][]; fresh: string | null }) {
  const isFresh = (r: string[]) => fresh !== null && r.join('|') === fresh;
  if (screen.kind === 'board') {
    return (
      <div className="dv__board">
        {screen.columns.map((col, ci) => (
          <section key={col} className="dv__col">
            <p className="dv__col-head">{col}<b>{rows.filter((r) => Number(r[2]) === ci).length}</b></p>
            {rows.filter((r) => Number(r[2]) === ci).map((r, i) => (
              <article key={i} className={`dv__card${isFresh(r) ? ' is-fresh' : ''}`}><b>{r[0]}</b><small>{r[1]}</small></article>
            ))}
          </section>
        ))}
      </div>
    );
  }
  if (screen.kind === 'calendar') {
    return (
      <div className="dv__cal">
        {DAYS.map((d, di) => (
          <section key={d} className="dv__day">
            <p className="dv__day-head">{d}</p>
            {rows.filter((r) => Number(r[0]) === di).sort((a, b) => (a[1] ?? '').localeCompare(b[1] ?? '')).map((r, i) => (
              <article key={i} className={`dv__slot${isFresh(r) ? ' is-fresh' : ''}`}><time>{r[1]}</time><b>{r[2]}</b><small>{r[3]}</small></article>
            ))}
          </section>
        ))}
      </div>
    );
  }
  if (screen.kind === 'messages') {
    return (
      <div className="dv__msgs">
        {rows.map((r, i) => (
          <article key={i} className={`dv__msg${isFresh(r) ? ' is-fresh' : ''}`}>
            <p className="dv__msg-to">{r[0]}<small>{r[2]}</small></p>
            <p className="dv__bubble">{r[1]}<Check size={14} aria-label="נשלח" /></p>
          </article>
        ))}
      </div>
    );
  }
  return (
    <div className="dv__table" role="table" aria-label={screen.title}>
      <div className="dv__tr dv__th" role="row">{screen.columns.map((c) => <span key={c} role="columnheader">{c}</span>)}</div>
      {rows.map((r, i) => (
        <div key={i} className={`dv__tr${isFresh(r) ? ' is-fresh' : ''}`} role="row" style={{ gridTemplateColumns: `repeat(${screen.columns.length}, minmax(0, 1fr))` }}>
          {screen.columns.map((c, ci) => <span key={c} role="cell" data-label={c}>{r[ci] ?? ''}</span>)}
        </div>
      ))}
    </div>
  );
}

function CallPanel({ copy, state, setState, onRequestCall }: {
  copy: Demos['copy'];
  state: 'closed' | 'open' | 'done';
  setState: (s: 'closed' | 'open' | 'done') => void;
  onRequestCall: NonNullable<DemoProps['onRequestCall']>;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  if (state === 'done') {
    return (
      <div className="dv__call is-done" role="status">
        <span className="dv__call-ok" aria-hidden><Check size={18} strokeWidth={2.6} /></span>
        <div><b>{copy.doneTitle}</b><p>{copy.doneBody}</p></div>
      </div>
    );
  }
  if (state === 'closed') {
    return (
      <button type="button" className="dv__call-fab" onClick={() => setState('open')}>
        <PhoneCall size={18} aria-hidden /> {copy.callButton}
      </button>
    );
  }
  return (
    <form
      className="dv__call"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!phone.trim()) return setError('צריך טלפון כדי שנחזור אליכם');
        setSending(true);
        setError(null);
        const r = await onRequestCall({ contactName: name, phone, message });
        setSending(false);
        if (!r.ok) return setError(r.error);
        setState('done');
      }}
    >
      <button type="button" className="dv__call-x" onClick={() => setState('closed')} aria-label="סגירה"><X size={18} aria-hidden /></button>
      <b className="dv__call-title">{copy.callTitle}</b>
      <p className="dv__call-body">{copy.callBody}</p>
      <div className="dv__call-fields">
        <label className="field"><span className="field__label">שם</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name" /></label>
        <label className="field"><span className="field__label">טלפון</span><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} inputMode="tel" dir="ltr" autoComplete="tel" required /></label>
      </div>
      <label className="field"><span className="field__label">משהו שחשוב לכם שנדע (לא חובה)</span><input className="input" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} /></label>
      {error && <p className="form__error" role="alert">{error}</p>}
      <button className="btn btn--lime btn--block" disabled={sending}>{sending ? 'שולחים…' : copy.callButton}</button>
    </form>
  );
}
