'use client';

import { AlarmClock, Inbox, KanbanSquare, List, Plus, Rows3, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Sheet } from '@/app/references/_components/ui';
import { SOURCE_LABEL, STATUS_LABEL, STATUSES, type Lead, type LeadStatus } from '@/lib/site/types';
import { channelLabel, avatarColor } from '@/lib/site/analytics';
import { createLead, updateLead } from '../actions';
import { ago, dueState, initial, when } from './format';

const FILTERS: { id: string; label: string }[] = [
  { id: 'open', label: 'פתוחות' },
  { id: 'new', label: 'חדשות' },
  { id: 'today', label: 'לחזור היום' },
  { id: 'mine', label: 'שלי' },
  { id: 'closed', label: 'סגורות' },
  { id: 'all', label: 'הכול' },
];

const VIEWS: { id: string; label: string; Icon: typeof List }[] = [
  { id: 'list', label: 'רשימה', Icon: List },
  { id: 'table', label: 'טבלה', Icon: Rows3 },
  { id: 'board', label: 'Kanban', Icon: KanbanSquare },
  { id: 'tasks', label: 'משימות ותזכורות', Icon: AlarmClock },
];
const leadName = (l: Lead) => l.businessName || l.contactName || l.phone || l.email || 'פנייה';

function Avatar({ lead }: { lead: Lead }) {
  const n = leadName(lead);
  return <span className="lrow__avatar" style={{ background: avatarColor(n), width: 36, height: 36, borderRadius: '50%' }} aria-hidden>{initial(n)}</span>;
}

function LeadsTable({ leads }: { leads: Lead[] }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="ltable">
        <thead><tr><th>פנייה</th><th>טלפון</th><th>סטטוס</th><th>אחראי</th><th>מקור</th><th>מעמוד</th><th>הבאה בתור</th><th>נפתחה</th></tr></thead>
        <tbody>
          {leads.map((l) => {
            const due = dueState(l.nextActionAt);
            return (
              <tr key={l.id}>
                <td><Link href={`/site/leads/${l.id}`} className="ltable__name"><Avatar lead={l} />{leadName(l)}</Link></td>
                <td dir="ltr" style={{ textAlign: 'right' }}>{l.phone ?? '—'}</td>
                <td><span className={`pill pill--${l.status}`}>{STATUS_LABEL[l.status]}</span></td>
                <td>{l.ownerEmail ? l.ownerEmail.split('@')[0] : '—'}</td>
                <td>{l.channel ? channelLabel(l.channel) : SOURCE_LABEL[l.source]}</td>
                <td>{l.page ?? '—'}</td>
                <td className={due === 'late' ? 'is-late' : ''}>{l.nextActionAt ? `${l.nextAction ? `${l.nextAction} · ` : ''}${when(l.nextActionAt)}` : '—'}</td>
                <td>{ago(l.createdAt)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Board({ leads }: { leads: Lead[] }) {
  const router = useRouter();
  const [items, setItems] = useState(leads);
  const [over, setOver] = useState<LeadStatus | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [, start] = useTransition();
  const move = (id: string, status: LeadStatus) => {
    const cur = items.find((l) => l.id === id);
    if (!cur || cur.status === status) return;
    const before = items;
    setItems(items.map((l) => (l.id === id ? { ...l, status } : l)));
    setErr(null);
    start(async () => {
      const r = await updateLead(id, { status });
      if (!r.ok) { setItems(before); setErr(r.error); } else router.refresh();
    });
  };
  return (
    <>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="kanban" role="list">
        {STATUSES.map((st) => {
          const col = items.filter((l) => l.status === st.id);
          return (
            <section key={st.id} role="listitem" aria-label={`${st.label}, ${col.length} פניות`} className={`kanban__col${over === st.id ? ' is-over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setOver(st.id); }} onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData('text/plain'); if (id) move(id, st.id); }}>
              <h3><span className={`pill pill--${st.id}`}>{st.label}</span><b>{col.length}</b></h3>
              <div className="kanban__cards">
                {col.length === 0 && <p className="kanban__empty">אין פניות</p>}
                {col.map((l) => {
                  const due = dueState(l.nextActionAt);
                  return (
                    <article key={l.id} className="kcard" draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', l.id); e.dataTransfer.effectAllowed = 'move'; }}>
                      <Link href={`/site/leads/${l.id}`} className="kcard__top"><Avatar lead={l} /><span><b>{leadName(l)}</b><small>{l.channel ? channelLabel(l.channel) : SOURCE_LABEL[l.source]} · {ago(l.createdAt)}</small></span></Link>
                      {l.message && <p className="kcard__msg">{l.message}</p>}
                      {l.nextActionAt && <p className={`kcard__due${due === 'late' ? ' is-late' : ''}`}><AlarmClock size={13} aria-hidden /> {l.nextAction ? `${l.nextAction} · ` : ''}{when(l.nextActionAt)}</p>}
                      <label className="kcard__move">                        <select value={l.status} onChange={(e) => move(l.id, e.target.value as LeadStatus)} aria-label={`סטטוס של ${leadName(l)}`}>
                          {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                        </select>
                      </label>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

function Tasks({ leads }: { leads: Lead[] }) {
  const open = leads.filter((l) => l.status !== 'won' && l.status !== 'irrelevant');
  const groups = [
    { id: 'late', label: 'באיחור', rows: open.filter((l) => l.nextActionAt && dueState(l.nextActionAt) === 'late') },
    { id: 'today', label: 'היום', rows: open.filter((l) => l.nextActionAt && dueState(l.nextActionAt) === 'today') },
    { id: 'later', label: 'בקרוב', rows: open.filter((l) => l.nextActionAt && dueState(l.nextActionAt) === 'later') },
    { id: 'none', label: 'בלי תזכורת', rows: open.filter((l) => !l.nextActionAt) },
  ];
  return (
    <div className="tasks">
      {groups.map((g) => (
        <section key={g.id} aria-label={g.label}>
          <h3 className="tasks__h">{g.label} <b>{g.rows.length}</b></h3>
          {g.rows.length === 0 ? <p className="kanban__empty">אין כאן כלום.</p> : (
            <div className="list">
              {g.rows.sort((a, b) => (a.nextActionAt ?? 'z').localeCompare(b.nextActionAt ?? 'z')).map((l) => (
                <Link key={l.id} href={`/site/leads/${l.id}`} className={`lrow${l.status === 'new' ? ' is-new' : ''}`}>
                  <Avatar lead={l} />
                  <span className="lrow__name">{leadName(l)}</span>
                  <span className="lrow__side"><span className={`pill pill--${l.status}`}>{STATUS_LABEL[l.status]}</span><span className={`lrow__when${g.id === 'late' ? ' is-late' : g.id === 'today' ? ' is-today' : ''}`}>{l.nextActionAt ? when(l.nextActionAt) : ago(l.createdAt)}</span></span>
                  <span className="lrow__meta">{l.nextAction || 'קבעו מה הצעד הבא ומתי לחזור'}{l.ownerEmail ? ` · ${l.ownerEmail.split('@')[0]}` : ''}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

export function LeadsView({ view, filter, query, openNew, initial: leads, error }: { view: string; filter: string; query: string; openNew: boolean; initial: Lead[]; error: string | null }) {
  const router = useRouter();
  const [q, setQ] = useState(query);
  const [adding, setAdding] = useState(openNew);
  const href = (f: string, term = q, v = view) => `/site/leads?f=${f}${v !== 'list' ? `&view=${v}` : ''}${term.trim() ? `&q=${encodeURIComponent(term.trim())}` : ''}`;

  return (
    <>
      <header className="ph">
        <div className="ph__text">
          <h1 className="ph__title">פניות</h1>
          <p className="ph__sub">כל מה שנכנס מטופס יצירת הקשר, מעמודי השירות ומשאלון ההתאמה. פנייה חדשה מסומנת בירוק עד שיוצרים קשר.</p>
        </div>
        <div className="ph__actions">
          <button type="button" className="btn btn--lime btn--sm" onClick={() => setAdding(true)}><Plus size={16} aria-hidden /> פנייה חדשה</button>
        </div>
      </header>

      <form className="adm__search" style={{ maxWidth: 420, marginInline: 0, background: 'rgba(255,255,255,.7)', boxShadow: 'inset 0 0 0 1px var(--line)' }} role="search"
        onSubmit={(e) => { e.preventDefault(); router.push(href(filter)); }}>
        <Search size={16} strokeWidth={1.8} aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש לפי שם, עסק, טלפון או מייל" aria-label="חיפוש פניות" type="search" />
      </form>

      <nav className="filters" aria-label="תצוגה">
        {VIEWS.map((v) => (
          <Link key={v.id} href={href(filter, q, v.id)} className={`fchip${v.id === view ? ' is-on' : ''}`} aria-current={v.id === view ? 'true' : undefined}><v.Icon size={15} aria-hidden />{v.label}</Link>
        ))}
      </nav>

      {view !== 'board' && view !== 'tasks' && <nav className="filters" aria-label="סינון פניות">
        {FILTERS.map((f) => (
          <Link key={f.id} href={href(f.id, q, view)} className={`fchip${f.id === filter ? ' is-on' : ''}`} aria-current={f.id === filter ? 'true' : undefined}>
            {f.label}{f.id === filter && <b>{leads.length}</b>}
          </Link>
        ))}
      </nav>}

      {error && <p className="err" role="alert">{error}</p>}

      {view === 'board' && leads.length > 0 && <Board leads={leads} />}
      {view === 'tasks' && leads.length > 0 && <Tasks leads={leads} />}
      {view === 'table' && leads.length > 0 && <section className="g" style={{ marginTop: 4 }}><LeadsTable leads={leads} /></section>}
      <section className="g" hidden={(view !== 'list' && leads.length > 0)}>
        {leads.length === 0 ? (
          <div className="empty">
            <span className="empty__icon"><Inbox size={22} aria-hidden /></span>
            <b>{query ? `לא נמצאו פניות עבור ״${query}״` : filter === 'today' ? 'אין למי לחזור היום' : 'אין פניות כאן'}</b>
            <p>{filter === 'open' && !query ? 'כשמישהו ימלא טופס באתר או יבקש שיחה מההדמיה, הפנייה תופיע כאן.' : 'אפשר לבחור סינון אחר.'}</p>
          </div>
        ) : (
          <div className="list">
            {leads.map((l) => {
              const due = dueState(l.nextActionAt);
              return (
                <Link key={l.id} href={`/site/leads/${l.id}`} className={`lrow${l.status === 'new' ? ' is-new' : ''}`}>
                  <span className="lrow__avatar" aria-hidden>{initial(l.businessName || l.contactName)}</span>
                  <span className="lrow__name">
                    {l.businessName || l.contactName || l.phone || l.email}
                    {l.businessName && l.contactName ? <span style={{ fontWeight: 400, color: 'var(--muted)' }}> · {l.contactName}</span> : null}
                  </span>
                  <span className="lrow__side">
                    <span className={`pill pill--${l.status}`}>{STATUS_LABEL[l.status]}</span>
                    <span className={`lrow__when${due === 'late' ? ' is-late' : due === 'today' ? ' is-today' : ''}`}>
                      {l.nextActionAt ? (due === 'late' ? `באיחור · ${when(l.nextActionAt)}` : when(l.nextActionAt)) : ago(l.createdAt)}
                    </span>
                  </span>
                  <span className="lrow__meta">
                    {l.nextAction ? `${l.nextAction} · ` : ''}{SOURCE_LABEL[l.source]}{l.industry ? ` · ${l.industry}` : ''}{l.ownerEmail ? ` · ${l.ownerEmail.split('@')[0]}` : ''}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <NewLeadSheet open={adding} onClose={() => setAdding(false)} onCreated={(id) => router.push(`/site/leads/${id}`)} />
    </>
  );
}

function NewLeadSheet({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="פנייה חדשה" labelId="new-lead">
      {open && <NewLeadForm onCreated={onCreated} />}
    </Sheet>
  );
}

function NewLeadForm({ onCreated }: { onCreated: (id: string) => void }) {
  const [f, setF] = useState({ businessName: '', contactName: '', phone: '', email: '', industry: '', sourceDetail: '', message: '' });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const reachable = !!(f.phone.trim() || f.email.trim());
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await createLead(f);
          if (!r.ok) return setError(r.error);
          onCreated(r.data.id);
        });
      }}
    >
      <div className="sf__grid sf__grid--2">
        <label className="field"><span className="field__label">שם העסק</span><input className="input" value={f.businessName} onChange={set('businessName')} maxLength={120} data-autofocus /></label>
        <label className="field"><span className="field__label">איש קשר</span><input className="input" value={f.contactName} onChange={set('contactName')} maxLength={120} /></label>
        <label className="field"><span className="field__label">טלפון</span><input className="input" value={f.phone} onChange={set('phone')} inputMode="tel" dir="ltr" maxLength={40} /></label>
        <label className="field"><span className="field__label">מייל</span><input className="input" value={f.email} onChange={set('email')} type="email" dir="ltr" maxLength={200} /></label>
        <label className="field"><span className="field__label">תחום</span><input className="input" value={f.industry} onChange={set('industry')} maxLength={80} /></label>
        <label className="field"><span className="field__label">איך הגיע</span><input className="input" value={f.sourceDetail} onChange={set('sourceDetail')} maxLength={120} placeholder="שיחת טלפון, המלצה…" /></label>
      </div>
      <label className="field"><span className="field__label">מה הוא צריך</span><textarea className="input input--area" rows={3} value={f.message} onChange={set('message')} maxLength={4000} /></label>
      {!reachable && <p className="form__hint">צריך טלפון או מייל כדי לחזור אליו.</p>}
      {error && <p className="form__error" role="alert">{error}</p>}
      <button className="btn btn--primary btn--block" disabled={!reachable || pending}>{pending ? 'פותח…' : 'פתיחת הפנייה'}</button>
    </form>
  );
}
