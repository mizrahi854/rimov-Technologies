'use client';

import { Inbox, Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Sheet } from '@/app/references/_components/ui';
import { SOURCE_LABEL, STATUS_LABEL, type Lead } from '@/lib/site/types';
import { createLead } from '../actions';
import { ago, dueState, initial, when } from './format';

const FILTERS: { id: string; label: string }[] = [
  { id: 'open', label: 'פתוחות' },
  { id: 'new', label: 'חדשות' },
  { id: 'today', label: 'לחזור היום' },
  { id: 'mine', label: 'שלי' },
  { id: 'closed', label: 'סגורות' },
  { id: 'all', label: 'הכול' },
];

export function LeadsView({ filter, query, openNew, initial: leads, error }: { filter: string; query: string; openNew: boolean; initial: Lead[]; error: string | null }) {
  const router = useRouter();
  const [q, setQ] = useState(query);
  const [adding, setAdding] = useState(openNew);
  const href = (f: string, term = q) => `/site/leads?f=${f}${term.trim() ? `&q=${encodeURIComponent(term.trim())}` : ''}`;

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

      <nav className="filters" aria-label="סינון פניות">
        {FILTERS.map((f) => (
          <Link key={f.id} href={href(f.id)} className={`fchip${f.id === filter ? ' is-on' : ''}`} aria-current={f.id === filter ? 'true' : undefined}>
            {f.label}{f.id === filter && <b>{leads.length}</b>}
          </Link>
        ))}
      </nav>

      {error && <p className="err" role="alert">{error}</p>}

      <section className="g">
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
