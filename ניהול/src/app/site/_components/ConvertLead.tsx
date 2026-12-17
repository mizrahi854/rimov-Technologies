'use client';

import { ArrowLeft, UserRoundCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { convertLead } from '@/app/crm/actions';

type Link_ = { clientId: string; clientName: string; convertedAt: string } | null;
type Need = { needs: 'choice'; candidates: { id: string; name: string }[] } | { needs: 'name'; suggestion?: string } | null;

/**
 * "המר ללקוח" on a won lead. One click when the details are complete. If a similar client already
 * exists the owner chooses explicitly (never merged automatically). A double click returns the same client.
 */
export function ConvertLead({ leadId, status, link: initialLink, isOwner }: { leadId: string; status: string; link: Link_; isOwner: boolean }) {
  const [link, setLink] = useState<Link_>(initialLink);
  const [need, setNeed] = useState<Need>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const busy = useRef(false);
  const router = useRouter();

  if (!isOwner) return null;
  if (link) {
    return (
      <section className="g sect" aria-label="לקוח ב־CRM">
        <p className="sect__title"><UserRoundCheck size={16} aria-hidden style={{ verticalAlign: '-3px', marginInlineEnd: 6 }} />הפך ללקוח</p>
        <Link className="btn btn--line" href={`/crm/clients/${link.clientId}`} style={{ width: '100%', justifyContent: 'space-between' }}>{link.clientName}<ArrowLeft size={16} aria-hidden /></Link>
      </section>
    );
  }
  if (status !== 'won') return null;

  const go = (opts: { clientId?: string; businessName?: string; forceNew?: boolean } = {}) => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    start(async () => {
      const r = await convertLead(leadId, opts).catch(() => null);
      busy.current = false;
      if (!r || !r.ok) { setError(r?.error ?? 'אין חיבור לשרת'); return; }
      if (r.data.needs) { setNeed(r.data.needs === 'choice' ? { needs: 'choice', candidates: r.data.candidates ?? [] } : { needs: 'name', suggestion: r.data.suggestion }); return; }
      setNeed(null);
      setLink({ clientId: r.data.clientId!, clientName: name || 'הלקוח', convertedAt: new Date().toISOString() });
      router.push(`/crm/clients/${r.data.clientId}`);
    });
  };

  return (
    <section className="g sect" aria-label="המרה ללקוח">
      <p className="sect__title">הליד נסגר <small>הנתונים, השיחות והשאלון עוברים לכרטיס הלקוח</small></p>
      {!need ? (
        <button type="button" className="btn btn--primary" style={{ width: '100%' }} disabled={pending} onClick={() => go()}>
          {pending ? 'ממיר…' : 'המר ללקוח'}
        </button>
      ) : need.needs === 'choice' ? (
        <div style={{ display: 'grid', gap: 8 }}>
          <p className="muted" style={{ fontSize: 14 }}>יש לקוח שנראה דומה. לשייך אליו או לפתוח חדש?</p>
          {need.candidates.map((c) => (
            <button key={c.id} type="button" className="btn btn--line" disabled={pending} onClick={() => go({ clientId: c.id })}>שיוך ל{c.name}</button>
          ))}
          <button type="button" className="btn btn--ghost" disabled={pending} onClick={() => go({ forceNew: true })}>פתיחת לקוח חדש</button>
        </div>
      ) : (
        <form style={{ display: 'grid', gap: 8 }} onSubmit={(e) => { e.preventDefault(); if (name.trim()) go({ businessName: name.trim(), forceNew: true }); }}>
          <label style={{ display: 'grid', gap: 6, fontSize: 14 }}>שם העסק (חסר בליד)
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={need.suggestion ?? ''} maxLength={120} required autoFocus />
          </label>
          <button className="btn btn--primary" disabled={pending || !name.trim()}>{pending ? 'ממיר…' : 'המר ללקוח'}</button>
        </form>
      )}
      {error ? <p role="alert" style={{ color: 'var(--danger)', fontSize: 14, marginTop: 8 }}>{error}</p> : null}
    </section>
  );
}
