'use client';

import { ArrowLeft, CheckCheck, ExternalLink, Phone, Plus, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button, Ltr, useAction } from '@/app/crm/_components/ui';
import { lookupPhone, peekProspectSite } from '@/app/crm/flow-actions';
import { LEAD_GROUPS } from '@/lib/crm/flow';
import { CLIENT_STATUS, PROJECT_STATUS, relDay, time } from '@/lib/crm/format';
import { fullPhone, localPhone, PROSPECT_STATUS, type PhoneInfo, type SitePeek } from '@/lib/crm/outreach';

/** A number in, everything about that person out: the message that was sent, the site, the lead, the projects. */
export function PhoneLookup({ onOpen, onAdd }: { onOpen: (id: string) => void; onAdd: (phone: string) => void }) {
  const { run, pending, error } = useAction();
  const [value, setValue] = useState('');
  const [found, setFound] = useState<{ phone: string; info: PhoneInfo } | null>(null);
  const asked = useRef('');

  const look = async (raw: string) => {
    if (!raw.trim()) return;
    asked.current = raw;
    const r = await run(() => lookupPhone(raw), { refresh: false });
    if (asked.current === raw) setFound(r.ok ? { phone: localPhone(raw), info: r.data } : null);
  };
  const type = (v: string) => {
    setValue(v); setFound(null); asked.current = '';
    if (fullPhone(v)) void look(v);
  };
  const close = () => { setValue(''); setFound(null); asked.current = ''; };

  return (
    <section className="pl" aria-label="חיפוש לפי מספר טלפון">
      <form className="pl__in" onSubmit={(e) => { e.preventDefault(); void look(value); }}>
        <Phone size={22} aria-hidden />
        <input value={value} onChange={(e) => type(e.target.value)} type="tel" inputMode="tel" dir="ltr" maxLength={40} autoComplete="off" placeholder="מספר טלפון" aria-label="מספר טלפון" />
        {value ? <button type="button" className="pl__x" onClick={close} aria-label="ניקוי"><X size={18} aria-hidden /></button> : null}
        <Button type="submit" variant="dark" busy={pending} disabled={!value.trim()}>מי זה?</Button>
      </form>
      {error && !found ? <p className="cf__err" role="alert">{error}</p> : null}
      <div aria-live="polite">{found ? <Found key={found.phone} {...found} onOpen={(id) => { close(); onOpen(id); }} onAdd={() => { close(); onAdd(found.phone); }} /> : null}</div>
    </section>
  );
}

function Found({ phone, info, onOpen, onAdd }: { phone: string; info: PhoneInfo; onOpen: (id: string) => void; onAdd: () => void }) {
  const { prospect: p, leads, clients } = info;
  const name = p?.name ?? clients[0]?.name ?? leads[0]?.business ?? leads[0]?.name ?? null;
  if (!p && !leads.length && !clients.length) {
    return (
      <div className="pl__card">
        <h2>המספר עוד לא במערכת</h2>
        <div className="pl__go">
          <Button variant="primary" onClick={onAdd}><Plus aria-hidden />להוסיף ולכתוב הודעה</Button>
          <a className="cb cb--line" href={`https://www.google.com/search?q=${encodeURIComponent(`"${phone}" OR "${phone.slice(0, 3)}-${phone.slice(3)}"`)}`} target="_blank" rel="noopener noreferrer"><Search aria-hidden />לחפש בגוגל</a>
        </div>
      </div>
    );
  }
  return (
    <div className="pl__card">
      <header><h2><bdi>{name ?? phone}</bdi></h2><Ltr>{phone}</Ltr></header>
      {p ? (
        <div className="pl__part">
          <h3>{p.sentAt ? 'ההודעה ששלחנו' : 'ההודעה שמחכה לשליחה'}<small>{p.sentAt ? `${relDay(p.sentAt)} ${time(p.sentAt)}` : PROSPECT_STATUS.find((s) => s.status === p.status)?.label}</small></h3>
          {p.message ? <p className="pl__msg">{p.message}{p.sentAt ? <CheckCheck size={16} aria-hidden /> : null}</p> : <p className="muted">הנוסח לא נשמר במערכת.</p>}
          {p.reply ? <p className="pl__re">{p.reply}</p> : null}
          {p.note ? <p className="muted">{p.note}</p> : null}
        </div>
      ) : null}
      {p?.website ? <Site url={p.website} /> : null}
      {clients.map((c) => (
        <div className="pl__part" key={c.id}>
          <h3>לקוח<small>{CLIENT_STATUS[c.status]}</small></h3>
          <ul>
            {c.projects.map((j) => <li key={j.id}><Link href={`/crm/projects/${j.id}`}><span><b>{j.title}</b><small>{PROJECT_STATUS[j.status]}{j.dueOn ? ` · עד ${new Date(j.dueOn).toLocaleDateString('he-IL')}` : ''}</small></span><ArrowLeft size={18} aria-hidden /></Link></li>)}
            {c.sites.map((s) => <li key={s.id}><a href={s.url} target="_blank" rel="noopener noreferrer"><span><b>{s.name}</b><small><Ltr>{host(s.url)}</Ltr></small></span><ExternalLink size={18} aria-hidden /></a></li>)}
            <li><Link href={`/crm/clients/${c.id}`}><span><b>תיק הלקוח</b></span><ArrowLeft size={18} aria-hidden /></Link></li>
          </ul>
        </div>
      ))}
      {leads.length ? (
        <div className="pl__part">
          <h3>ליד ב־CRM</h3>
          <ul>{leads.map((l) => <li key={l.id}><Link href={`/crm/leads?open=${l.id}`}><span><b>{LEAD_GROUPS.find((g) => g.status === l.status)?.label ?? 'ליד'}</b><small>{l.lastNote || l.message || relDay(l.createdAt)}</small></span><ArrowLeft size={18} aria-hidden /></Link></li>)}</ul>
        </div>
      ) : null}
      <div className="pl__go">{p ? <Button variant="primary" onClick={() => onOpen(p.id)}>לפתוח ברשימה</Button> : <Button onClick={onAdd}><Plus aria-hidden />לכתוב להם הודעה</Button>}</div>
    </div>
  );
}

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

/** Checks the site now, so the message says something that is still true. */
function Site({ url }: { url: string }) {
  const [s, setS] = useState<SitePeek | null>(null);
  useEffect(() => {
    let on = true;
    void peekProspectSite(url).then((r) => { if (on) setS(r.ok ? r.data : { url, works: null, title: '', description: '', problem: '' }); }).catch(() => null);
    return () => { on = false; };
  }, [url]);
  return (
    <div className="pl__part">
      <h3>האתר שלהם<small>{!s ? 'בודק עכשיו' : s.works === null ? 'לא הצלחתי לבדוק' : s.works ? 'עובד' : s.problem}</small></h3>
      <ul><li><a href={/^https?:\/\//i.test(url) ? url : `https://${url}`} target="_blank" rel="noopener noreferrer"><span><b>{s?.title || <Ltr>{host(url)}</Ltr>}</b>{s?.description ? <small>{s.description}</small> : null}</span><ExternalLink size={18} aria-hidden /></a></li></ul>
    </div>
  );
}
