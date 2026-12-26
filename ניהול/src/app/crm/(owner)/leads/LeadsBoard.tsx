'use client';

import { ArrowLeft, CalendarClock, ChevronDown, FolderPlus, MessageCircle, Phone, Plus, Search, UserRoundCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { relDay, time, waLink } from '@/lib/crm/format';
import { LEAD_GROUPS, leadName, TEMP, type CrmLead } from '@/lib/crm/flow';
import { SOURCE_LABEL, type LeadStatus } from '@/lib/site/types';
import { Button, Dialog, Empty, Field, Input, Textarea, useAction } from '../../_components/ui';
import { addLead, closeLead, logLeadCall, setLeadNext, setLeadStatus, setLeadTemp } from '../../flow-actions';

const CLOSED: LeadStatus[] = ['won', 'irrelevant'];
const OPEN_GROUPS = LEAD_GROUPS.filter((g) => !CLOSED.includes(g.status));

export function LeadsBoard({ leads, openId, add }: { leads: CrmLead[]; openId: string | null; add: boolean }) {
  const [filter, setFilter] = useState<LeadStatus | 'all'>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(openId);
  const [adding, setAdding] = useState(add);
  const [folded, setFolded] = useState<Record<string, boolean>>({ won: true, irrelevant: true });
  const [now] = useState(() => Date.now());

  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? leads.filter((l) => [l.contactName, l.businessName, l.phone, l.email, l.message].some((x) => x?.toLowerCase().includes(t))) : leads;
  }, [leads, q]);
  const by = (s: LeadStatus) => found.filter((l) => l.status === s);
  const openCount = leads.filter((l) => !CLOSED.includes(l.status)).length;
  const groups = LEAD_GROUPS.filter((g) => (filter === 'all' || filter === g.status) && by(g.status).length);
  const lead = leads.find((l) => l.id === open) ?? null;

  return (
    <>
      <div className="fl-head">
        <h1>{openCount ? `${openCount} לידים פתוחים` : 'לידים'}</h1>
        <Button variant="primary" onClick={() => setAdding(true)}><Plus aria-hidden />ליד חדש</Button>
      </div>

      {/* The pipeline doubles as the filter */}
      <div className="pipe" role="group" aria-label="סינון לפי סטטוס">
        {OPEN_GROUPS.map((g) => {
          const n = leads.filter((l) => l.status === g.status).length;
          return (
            <button key={g.status} type="button" aria-pressed={filter === g.status} data-hot={g.status === 'new' && n > 0} onClick={() => setFilter((f) => (f === g.status ? 'all' : g.status))}>
              <b>{n}</b><span>{g.label}</span>
            </button>
          );
        })}
      </div>

      {leads.length > 6 ? (
        <label className="fl-search"><Search size={18} aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="שם, טלפון או מילה מההודעה" aria-label="חיפוש ליד" /></label>
      ) : null}

      {!leads.length ? (
        <Empty title="עוד אין לידים" action={<Button variant="primary" onClick={() => setAdding(true)}>הוספת ליד ראשון</Button>}>מי שממלא את הטופס באתר מופיע כאן לבד.</Empty>
      ) : !groups.length ? <Empty title="אין לידים כאלה" action={<Button onClick={() => { setFilter('all'); setQ(''); }}>להציג את כולם</Button>} /> : null}

      <div className="lgroups">
        {groups.map((g) => {
          const rows = by(g.status);
          const shut = folded[g.status] && filter === 'all' && !q;
          return (
            <section key={g.status} className="lgroup" data-status={g.status}>
              <button type="button" className="lgroup__head" aria-expanded={!shut} onClick={() => setFolded((f) => ({ ...f, [g.status]: !f[g.status] }))}>
                <h2>{g.label}</h2><b>{rows.length}</b><small>{g.hint}</small><ChevronDown size={18} aria-hidden />
              </button>
              {!shut ? <ul>{rows.map((l, i) => <Row key={l.id} l={l} next={g.status === 'new' && i === 0} now={now} onOpen={() => setOpen(l.id)} />)}</ul> : null}
            </section>
          );
        })}
      </div>

      {lead ? <LeadDialog key={lead.id} l={lead} onClose={() => setOpen(null)} /> : null}
      {adding ? <AddDialog onClose={() => setAdding(false)} onDone={(id) => { setAdding(false); setOpen(id); }} /> : null}
    </>
  );
}

function TempChip({ temp }: { temp?: string | null }) {
  const t = TEMP.find((x) => x.id === temp);
  return t ? <span className="temp" data-temp={t.id}>{t.label}</span> : null;
}

function Row({ l, now, next, onOpen }: { l: CrmLead; next: boolean; now: number; onOpen: () => void }) {
  const wa = waLink(l.phone);
  const late = !!l.nextActionAt && Date.parse(l.nextActionAt) < now && !CLOSED.includes(l.status);
  const line = l.lastNote?.text || l.message;
  return (
    <li className="lrow2">
      <button type="button" className="lrow2__main" onClick={onOpen}>
        <span className="lrow2__name">{leadName(l)}<TempChip temp={l.temp} /></span>
        <span className="lrow2__sub">{l.contactName && l.businessName ? `${l.businessName} · ` : ''}{line || `${SOURCE_LABEL[l.source]} · ${relDay(l.createdAt)}`}</span>
        {l.nextActionAt && !CLOSED.includes(l.status) ? <span className="lrow2__due" data-late={late}><CalendarClock size={14} aria-hidden />{l.nextAction || 'לחזור'} · {relDay(l.nextActionAt)} {time(l.nextActionAt)}</span> : null}
      </button>
      <span className="lrow2__go">
        {l.clientId ? <Link className="cb cb--line cb--sm" href={`/crm/clients/${l.clientId}`}>תיק לקוח<ArrowLeft aria-hidden /></Link> : (
          <>
            {wa ? <a className="cb cb--line cb--icon" href={wa} target="_blank" rel="noopener noreferrer" aria-label={`וואטסאפ ל${leadName(l)}`}><MessageCircle aria-hidden /></a> : null}
            {l.phone ? <a className={`cb cb--${next ? 'lime' : 'line'}`} href={`tel:${l.phone}`} onClick={onOpen} aria-label={`חיוג ל${leadName(l)}`}><Phone aria-hidden /><span>חיוג</span></a> : null}
          </>
        )}
      </span>
    </li>
  );
}

const inDays = (d: number, h: number) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return x.toISOString(); };

function LeadDialog({ l, onClose }: { l: CrmLead; onClose: () => void }) {
  const router = useRouter();
  const { run, pending, error } = useAction();
  const [note, setNote] = useState('');
  const [pick, setPick] = useState<{ id: string; name: string }[] | null>(null);
  const wa = waLink(l.phone);
  const name = leadName(l);

  const close = async (clientId: string | null = null, force = false) => {
    const r = await run(() => closeLead(l.id, clientId, force), { onOk: (d) => { if (d.needs === 'choice') setPick(d.candidates ?? []); } });
    if (r.ok && r.data.clientId) router.push(`/crm/clients/${r.data.clientId}?welcome=1`);
  };

  return (
    <Dialog drawer open onClose={onClose} title={name} footer={
      l.clientId ? <Link className="cb cb--primary cb--big cb--block" href={`/crm/clients/${l.clientId}`}><UserRoundCheck aria-hidden />לתיק הלקוח</Link>
        : pick ? null
        : <Button variant="primary" size="big" block busy={pending} onClick={() => close()}><FolderPlus aria-hidden />{l.status === 'won' ? 'לפתוח תיק לקוח' : 'הליד נסגר, לפתוח תיק לקוח'}</Button>
    }>
      {pick ? (
        <div className="stack">
          <p>יש כבר לקוח דומה. זה אותו אחד?</p>
          {pick.map((c) => <Button key={c.id} block busy={pending} onClick={() => close(c.id)}>כן, {c.name}</Button>)}
          <Button variant="dark" block busy={pending} onClick={() => close(null, true)}>לא, לקוח חדש</Button>
        </div>
      ) : (
        <div className="ld">
          <div className="ld__reach">
            {l.phone ? <a className="cb cb--dark cb--big" href={`tel:${l.phone}`}><Phone aria-hidden /><bdi dir="ltr">{l.phone}</bdi></a> : null}
            {wa ? <a className="cb cb--line cb--big" href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden />וואטסאפ</a> : null}
          </div>
          {l.message ? <blockquote className="ld__msg">{l.message}</blockquote> : null}

          {!l.clientId ? <>
            <fieldset className="opts"><legend>מה המצב?</legend>
              <div>{[...OPEN_GROUPS.slice(1), LEAD_GROUPS.at(-1)!].map((g) => (
                <button key={g.status} type="button" aria-pressed={l.status === g.status} disabled={pending} onClick={() => l.status !== g.status && run(() => setLeadStatus(l.id, g.status), { ok: `עבר ל״${g.label}״` })}>{g.label}</button>))}</div>
            </fieldset>
            <fieldset className="opts"><legend>כמה הוא חם?</legend>
              <div>{TEMP.map((t) => (
                <button key={t.id} type="button" data-temp={t.id} aria-pressed={l.temp === t.id} disabled={pending} onClick={() => run(() => setLeadTemp(l.id, l.temp === t.id ? null : t.id))}>{t.label}</button>))}</div>
            </fieldset>
            <fieldset className="opts"><legend>מתי לחזור אליו?{l.nextActionAt ? <em>{relDay(l.nextActionAt)} {time(l.nextActionAt)}</em> : null}</legend>
              <div>{([['מחר', inDays(1, 10)], ['בעוד 3 ימים', inDays(3, 10)], ['בעוד שבוע', inDays(7, 10)], ['בעוד חודש', inDays(30, 10)]] as const).map(([label, at]) => (
                <button key={label} type="button" disabled={pending} onClick={() => run(() => setLeadNext(l.id, 'לחזור ללקוח', at), { ok: `אזכיר לך: ${label}` })}>{label}</button>))}
                {l.nextActionAt ? <button type="button" disabled={pending} onClick={() => run(() => setLeadNext(l.id, '', ''), { ok: 'התזכורת הוסרה' })}>בלי תזכורת</button> : null}</div>
            </fieldset>
          </> : null}

          <form className="ld__note" onSubmit={async (e) => { e.preventDefault(); if (!note.trim()) return; const r = await run(() => logLeadCall(l.id, note), { ok: 'השיחה נשמרה' }); if (r.ok) setNote(''); }}>
            <Field label="מה סיכמתם בשיחה?">{(a) => <Textarea {...a} rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={4000} />}</Field>
            <Button type="submit" busy={pending} disabled={!note.trim()}>שמירת סיכום</Button>
          </form>
          {l.lastNote?.text ? <p className="small muted">סיכום אחרון, {relDay(l.lastNote.at)}: {l.lastNote.text}</p> : null}
          {error ? <p className="cf__err" role="alert">{error}</p> : null}
          {l.prospectId ? <Link className="link small" href={`/marketing?open=${l.prospectId}`}>ההודעה ששלחת בשיווק</Link> : null}
          <Link className="link small" href={`/site/leads/${l.id}`}>כל הפרטים וההיסטוריה</Link>
        </div>
      )}
    </Dialog>
  );
}

function AddDialog({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const { run, pending, error } = useAction();
  const [f, setF] = useState({ contactName: '', businessName: '', phone: '', message: '', sourceDetail: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Dialog open onClose={onClose} title="ליד חדש" footer={<Button variant="primary" size="big" block type="submit" form="add-lead" busy={pending} disabled={!f.phone.trim()}>הוספה לרשימה</Button>}>
      <form id="add-lead" className="cform" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => addLead(f), { ok: 'הליד נוסף' }); if (r.ok) onDone(r.data.id); }}>
        <div className="cgrid">
          <Field label="שם">{(a) => <Input {...a} value={f.contactName} onChange={set('contactName')} maxLength={120} autoComplete="off" />}</Field>
          <Field label="טלפון">{(a) => <Input {...a} value={f.phone} onChange={set('phone')} dir="ltr" inputMode="tel" maxLength={40} autoComplete="off" />}</Field>
          <Field label="שם העסק" optional>{(a) => <Input {...a} value={f.businessName} onChange={set('businessName')} maxLength={120} />}</Field>
          <Field label="איך הגיע?" optional>{(a) => <Input {...a} value={f.sourceDetail} onChange={set('sourceDetail')} maxLength={120} placeholder="חבר, אינסטגרם, שיחה" />}</Field>
        </div>
        <Field label="מה הוא צריך?" optional>{(a) => <Textarea {...a} rows={3} value={f.message} onChange={set('message')} maxLength={2000} />}</Field>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </form>
    </Dialog>
  );
}
