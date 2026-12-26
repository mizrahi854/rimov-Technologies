'use client';

import { ArrowLeft, Ban, Check, CheckCheck, ExternalLink, MessageCircle, Globe, Pencil, Plus, Search, Send, SlidersHorizontal, Trash2, Undo2, UserRoundPlus } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { LEAD_GROUPS } from '@/lib/crm/flow';
import { relDay, time } from '@/lib/crm/format';
import { chatLink, DRAFTS, isToday, NO_FILTERS, pick, PROSPECT_STATUS, SORTS, type Filters, type Prospect, type ProspectInput, type ProspectKind, type SortKey } from '@/lib/crm/outreach';
import { Button, Dialog, Empty, Field, Input, Ltr, Select, Textarea, useAction } from '@/app/crm/_components/ui';
import { deleteProspect, peekProspectSite, prospectToLead, saveProspect, setProspectStatus } from '@/app/crm/flow-actions';
import { PhoneLookup } from './PhoneLookup';
import './outreach.css';

const useMedia = (query: string) => useSyncExternalStore(
  (cb) => { const m = window.matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
  () => window.matchMedia(query).matches, () => false);
const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'he'));
/** Past this many new chats in one day the desk suggests to stop: WhatsApp limits numbers that open many of them. */
const CALM = 20;

export function OutreachDesk({ list, first }: { list: Prospect[]; first: string | null }) {
  const [f, setF] = useState<Filters>(() => ({ ...NO_FILTERS, status: list.find((p) => p.id === first)?.status ?? (list.some((p) => p.status === 'ready') || !list.length ? 'ready' : 'all') }));
  const [openId, setOpenId] = useState<string | null>(first);
  const [form, setForm] = useState<Prospect | 'new' | { phone: string } | null>(null);
  const [more, setMore] = useState(false);
  const wide = useMedia('(min-width: 1100px)');

  const rows = useMemo(() => pick(list, f), [list, f]);
  const chosen = list.find((p) => p.id === openId) ?? null;
  const current = chosen ?? (wide ? rows[0] ?? null : null);
  const today = list.filter((p) => isToday(p.sentAt)).length;
  const cats = useMemo(() => uniq(list.map((p) => p.category)), [list]);
  const cities = useMemo(() => uniq(list.map((p) => p.city)), [list]);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => { setF((x) => ({ ...x, [k]: v })); setOpenId(null); };
  const extra = [f.kind !== 'all', f.category, f.city].filter(Boolean).length;

  /** After a message went out: the next one that is still waiting, in the order on screen. */
  const next = (id: string) => {
    const queue = pick(list, { ...f, status: 'ready' });
    const i = queue.findIndex((p) => p.id === id);
    setOpenId((queue[i + 1] ?? queue.find((p) => p.id !== id))?.id ?? null);
  };

  const composer = current ? <Composer key={current.id} p={current} onNext={() => next(current.id)} onEdit={() => setForm(current)} onGone={() => setOpenId(null)} /> : null;

  return (
    <div className="or-page">
      <div className="or-main">
      <div className="fl-head">
        <div>
          <h1>שיווק בוואטסאפ</h1>
          <p className="or-today" data-full={today >= CALM}>{today ? `${today} הודעות יצאו היום` : 'עוד לא יצאו הודעות היום'}{today >= CALM ? '. עדיף להמשיך מחר' : ''}</p>
        </div>
        <Button variant="primary" onClick={() => setForm('new')}><Plus aria-hidden />עסק חדש</Button>
      </div>

      <PhoneLookup onOpen={(id) => { setF({ ...NO_FILTERS, status: 'all' }); setOpenId(id); }} onAdd={(phone) => setForm({ phone })} />

      <div className="pipe or-pipe" role="group" aria-label="סינון לפי מצב">
        {PROSPECT_STATUS.map((g) => {
          const n = list.filter((p) => p.status === g.status).length;
          return (
            <button key={g.status} type="button" aria-pressed={f.status === g.status} data-hot={g.status === 'replied' && n > 0} onClick={() => set('status', f.status === g.status ? 'all' : g.status)}>
              <b>{n}</b><span>{g.label}</span>
            </button>
          );
        })}
      </div>

      <div className="or-tools">
        <label className="fl-search"><Search size={18} aria-hidden /><input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="שם, עיר, טלפון או מילה" aria-label="חיפוש עסק" /></label>
        <button type="button" className="or-more" aria-expanded={more} onClick={() => setMore((m) => !m)}><SlidersHorizontal size={18} aria-hidden />סינון{extra ? <b>{extra}</b> : null}</button>
        <div className="or-filters" data-open={more}>
          <Select aria-label="סוג" value={f.kind} onChange={(e) => set('kind', e.target.value as ProspectKind | 'all')}><option value="all">עסקים ושותפים</option><option value="business">עסקים</option><option value="partner">שותפים</option></Select>
          <Select aria-label="תחום" value={f.category} onChange={(e) => set('category', e.target.value)}><option value="">כל התחומים</option>{cats.map((c) => <option key={c}>{c}</option>)}</Select>
          <Select aria-label="עיר" value={f.city} onChange={(e) => set('city', e.target.value)}><option value="">כל הערים</option>{cities.map((c) => <option key={c}>{c}</option>)}</Select>
          <Select aria-label="מיון" value={f.sort} onChange={(e) => set('sort', e.target.value as SortKey)}>{SORTS.map((s) => <option key={s.id} value={s.id}>מיון: {s.label}</option>)}</Select>
        </div>
      </div>

      {!list.length ? (
        <Empty title="עוד אין עסקים ברשימה" action={<Button variant="primary" onClick={() => setForm('new')}>הוספת עסק ראשון</Button>}>מוסיפים עסק וטלפון, הנוסח נכתב לבד, ומכאן פותחים את הצ׳אט.</Empty>
      ) : (
        <>
            {rows.length ? (
              <ul className="or-list" aria-label={`${rows.length} עסקים`}>
                {rows.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="or-row" aria-current={current?.id === p.id ? 'true' : undefined} onClick={() => setOpenId(p.id)}>
                      <span className="or-ava" data-status={p.status} aria-hidden>{p.status === 'sent' ? <CheckCheck size={20} /> : p.status === 'replied' ? <MessageCircle size={20} /> : p.status === 'no' ? <Ban size={20} /> : p.name.slice(0, 1)}</span>
                      <span className="or-row__t"><b><bdi>{p.name}</bdi></b><small>{[p.category, p.city].filter(Boolean).join(' · ') || (p.kind === 'partner' ? 'שותף' : 'עסק')}</small></span>
                      <span className="or-row__s">{p.status === 'replied' && p.reply ? <q>{p.reply}</q> : p.status === 'sent' && p.sentAt ? `נשלח ${relDay(p.sentAt)} ${time(p.sentAt)}` : p.issue}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <Empty title="אין עסקים כאלה" action={<Button onClick={() => { setF({ ...NO_FILTERS, status: 'all' }); setOpenId(null); }}>להציג את כולם</Button>} />}
        </>
      )}
      </div>
      {wide && list.length ? <aside className="or-side" aria-label="ההודעה">{composer}</aside> : null}
      {!wide && current ? <Dialog open drawer onClose={() => setOpenId(null)} title="ההודעה">{composer}</Dialog> : null}
      {form ? <ProspectForm key={form === 'new' ? 'new' : 'id' in form ? form.id : form.phone} p={form !== 'new' && 'id' in form ? form : null} phone={form === 'new' ? '' : form.phone} onClose={() => setForm(null)} onSaved={(p) => { setForm(null); setF({ ...NO_FILTERS, status: p.status }); setOpenId(p.id); }} /> : null}
    </div>
  );
}

/** The chat as the other side will see it. The green bubble is the text itself: click and edit. */
function Composer({ p, onNext, onEdit, onGone }: { p: Prospect; onNext: () => void; onEdit: () => void; onGone: () => void }) {
  const { run, pending, error } = useAction();
  const phone = useMedia('(pointer: coarse)');
  const [msg, setMsg] = useState(p.message);
  const [reply, setReply] = useState(p.reply ?? '');
  const [stage, setStage] = useState<'write' | 'opened' | 'flying'>('write');
  const dirty = msg.trim() !== p.message.trim();
  const link = chatLink(p.phone, msg, !phone);
  const plain = chatLink(p.phone, '', !phone);
  const save = () => (dirty ? run(() => saveProspect(p.id, { message: msg.trim() }), { ok: 'הנוסח נשמר' }) : null);

  const sent = async () => {
    setStage('flying');
    const [r] = await Promise.all([run(() => setProspectStatus(p.id, 'sent'), { ok: `נשלח ל${p.name}` }), new Promise((d) => setTimeout(d, 460))]);
    if (r.ok) onNext(); else setStage('opened');
  };
  /** Interested: the lead opens in the CRM in the same step. */
  const answered = async (lead: boolean) => {
    if (reply.trim()) { const s = await run(() => saveProspect(p.id, { reply }), { refresh: false }); if (!s.ok) return; }
    await (lead ? run(() => prospectToLead(p.id), { ok: 'נפתח ליד ב־CRM' }) : run(() => setProspectStatus(p.id, 'replied'), { ok: 'עבר ל״ענו״' }));
  };
  const canSend = p.status === 'ready' || p.status === 'sent';

  return (
    <div className="or-chat">
      <header className="or-chat__head">
        <span className="or-ava" aria-hidden>{p.name.slice(0, 1)}</span>
        <div><b><bdi>{p.name}</bdi></b><Ltr>{p.phone}</Ltr></div>
        {p.website && /^https?:\/\//i.test(p.website) ? <a className="cb cb--line cb--icon" href={p.website} target="_blank" rel="noopener noreferrer" aria-label="לאתר שלהם"><ExternalLink aria-hidden /></a> : null}
        <Button icon onClick={onEdit} aria-label="עריכת הפרטים"><Pencil aria-hidden /></Button>
      </header>
      {p.issue || p.note ? <p className="or-why">{p.issue ? <b>{p.issue}</b> : null}{p.note ? <span>{p.note}</span> : null}</p> : null}

      {p.clientId ? <Link className="or-crm" href={`/crm/clients/${p.clientId}`}>ב־CRM: <b>לקוח</b><ArrowLeft size={18} aria-hidden /></Link>
        : p.leadId ? <Link className="or-crm" href={`/crm/leads?open=${p.leadId}`}>ב־CRM: <b>{LEAD_GROUPS.find((g) => g.status === p.leadStatus)?.label ?? 'ליד'}</b><ArrowLeft size={18} aria-hidden /></Link> : null}

      <div className="or-scroll">
      <div className="or-canvas">
        <label className="or-bub" data-stage={stage} data-edit={canSend}>
          <span className="sr">נוסח ההודעה ל{p.name}</span>
          <textarea value={msg} onChange={(e) => { setMsg(e.target.value); setStage('write'); }} readOnly={!canSend} maxLength={3000} rows={9} dir="auto" placeholder="מה כותבים להם?" />
          <small>{p.sentAt ? <>{time(p.sentAt)}<CheckCheck size={16} aria-hidden /></> : <Check size={16} aria-hidden />}</small>
        </label>
        {p.status === 'replied' && p.reply ? <p className="or-in">{p.reply}</p> : null}
      </div>

      {canSend && stage === 'write' ? (
        <div className="or-drafts" role="group" aria-label="נוסחים מוכנים">
          {DRAFTS.filter((d) => p.status === 'ready' || d.id === 'again').map((d) => <button key={d.id} type="button" onClick={() => setMsg(d.make(p))}>{d.label}</button>)}
          {dirty ? <button type="button" onClick={() => setMsg(p.message)}><Undo2 size={16} aria-hidden />לבטל שינויים</button> : null}
        </div>
      ) : null}
      </div>

      <div className="or-go">
        {canSend && stage !== 'write' ? (
          <div className="or-ask" role="group" aria-label="ההודעה נשלחה?">
            <p>ההודעה מחכה בוואטסאפ. שלחת?</p>
            <Button variant="primary" size="big" busy={pending} onClick={sent}><Check aria-hidden />נשלח, הבא בתור</Button>
            <Button size="big" disabled={pending} onClick={() => setStage('write')}>עוד לא</Button>
          </div>
        ) : canSend ? (
          <>
            {link && msg.trim() ? <a className="or-wa" href={link} target="_blank" rel="noopener noreferrer" onClick={() => { void save(); setStage('opened'); }}><Send size={21} aria-hidden />{p.status === 'sent' ? 'לכתוב להם שוב' : 'לפתוח בוואטסאפ'}</a>
              : <span className="or-wa" aria-disabled="true">{link ? 'קודם כותבים נוסח' : 'מספר הטלפון לא תקין'}</span>}
            {dirty ? <Button size="big" busy={pending} onClick={save}>שמירת הנוסח</Button> : null}
          </>
        ) : p.status === 'replied' ? (
          <>
            {p.leadId ? null : <Button variant="primary" size="big" busy={pending} onClick={() => run(() => prospectToLead(p.id), { ok: 'נפתח ליד ב־CRM' })}><UserRoundPlus aria-hidden />לפתוח ליד ב־CRM</Button>}
            {plain ? <a className="cb cb--line cb--big" href={plain} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden />לצ׳אט</a> : null}
          </>
        ) : <p className="muted">סומן כלא רלוונטי. לא כותבים להם יותר.</p>}
      </div>

      {p.status === 'sent' && stage === 'write' ? (
        <form className="or-reply" onSubmit={(e) => { e.preventDefault(); void answered(true); }}>
          <Input aria-label="מה הם ענו?" value={reply} onChange={(e) => setReply(e.target.value)} maxLength={2000} placeholder="ענו לך? מה כתבו?" />
          <div><Button type="submit" busy={pending}>מעוניינים, לפתוח ליד</Button><Button disabled={pending} onClick={() => answered(false)}>רק ענו</Button></div>
        </form>
      ) : null}
      {error ? <p className="cf__err" role="alert">{error}</p> : null}

      <footer className="or-foot">
        {p.status !== 'ready' ? <button type="button" disabled={pending} onClick={() => run(() => setProspectStatus(p.id, 'ready'), { ok: 'חזר ל״מוכנים לשליחה״' })}><Undo2 size={16} aria-hidden />להחזיר למוכנים</button> : null}
        {p.status !== 'no' ? <button type="button" disabled={pending} onClick={async () => { const r = await run(() => setProspectStatus(p.id, 'no'), { ok: 'לא נכתוב להם יותר' }); if (r.ok) onGone(); }}><Ban size={16} aria-hidden />לא רלוונטי</button> : null}
      </footer>
    </div>
  );
}

function ProspectForm({ p, phone, onClose, onSaved }: { p: Prospect | null; phone: string; onClose: () => void; onSaved: (p: Prospect) => void }) {
  const { run, pending, error } = useAction();
  const [sure, setSure] = useState(false);
  const [f, setF] = useState({ name: p?.name ?? '', phone: p?.phone ?? phone, kind: p?.kind ?? ('business' as ProspectKind), category: p?.category ?? '', city: p?.city ?? '', website: p?.website ?? '', issue: p?.issue ?? '', note: p?.note ?? '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  /** Fills only what is still empty, from what the site itself says. */
  const [peek, setPeek] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  const fromSite = async () => {
    setPeek(null);
    const r = await run(() => peekProspectSite(f.website), { refresh: false });
    if (!r.ok) return;
    const s = r.data;
    setBroken(s.works === false);
    setF((x) => ({ ...x, name: x.name || (s.works ? s.title.split(/\s[|–—-]\s/)[0]! : ''), issue: x.issue || s.problem, note: x.note || s.description }));
    setPeek(s.works === null ? 'לא הצלחתי לבדוק את האתר.' : s.works ? 'האתר עובד.' : `${s.problem}.`);
  };
  const submit = async () => {
    const data: ProspectInput = { ...f };
    if (!p) data.message = DRAFTS.find((d) => d.id === (f.kind === 'partner' ? 'partner' : !f.website.trim() ? 'none' : broken ? 'site' : 'has'))!.make({ name: f.name.trim(), kind: f.kind, issue: f.issue });
    const r = await run(() => saveProspect(p?.id ?? null, data), { ok: p ? 'נשמר' : 'נוסף לרשימה' });
    if (r.ok) onSaved(r.data);
  };
  return (
    <Dialog open onClose={onClose} title={p ? 'פרטי העסק' : 'עסק חדש'} footer={<Button variant="primary" size="big" block type="submit" form="prospect" busy={pending} disabled={!f.name.trim() || !f.phone.trim()}>{p ? 'שמירה' : 'הוספה וכתיבת נוסח'}</Button>}>
      <form id="prospect" className="cform" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <div className="pf-site">
          <Field label="אתר" optional>{(a) => <Input {...a} value={f.website} onChange={set('website')} dir="ltr" inputMode="url" maxLength={400} />}</Field>
          <Button busy={pending} disabled={!f.website.trim()} onClick={fromSite}><Globe aria-hidden />להביא פרטים</Button>
        </div>
        {peek ? <p className="small muted" role="status">{peek}</p> : null}
        <div className="cgrid">
          <Field label="שם העסק">{(a) => <Input {...a} value={f.name} onChange={set('name')} maxLength={120} autoComplete="off" />}</Field>
          <Field label="טלפון נייד">{(a) => <Input {...a} value={f.phone} onChange={set('phone')} dir="ltr" inputMode="tel" maxLength={40} autoComplete="off" />}</Field>
          <Field label="סוג">{(a) => <Select {...a} value={f.kind} onChange={set('kind')}><option value="business">עסק</option><option value="partner">שותף</option></Select>}</Field>
          <Field label="תחום" optional>{(a) => <Input {...a} value={f.category} onChange={set('category')} maxLength={80} />}</Field>
          <Field label="עיר" optional>{(a) => <Input {...a} value={f.city} onChange={set('city')} maxLength={80} />}</Field>
        </div>
        <Field label="למה לפנות אליהם?" optional>{(a) => <Input {...a} value={f.issue} onChange={set('issue')} maxLength={200} placeholder="למשל: האתר לא נפתח" />}</Field>
        <Field label="הערה לעצמי" optional>{(a) => <Textarea {...a} rows={2} value={f.note} onChange={set('note')} maxLength={2000} />}</Field>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
        {p ? <button type="button" className="or-del" disabled={pending} onClick={async () => { if (!sure) return setSure(true); const r = await run(() => deleteProspect(p.id), { ok: 'נמחק' }); if (r.ok) onClose(); }}><Trash2 size={16} aria-hidden />{sure ? 'ללחוץ שוב כדי למחוק לתמיד' : 'מחיקה מהרשימה'}</button> : null}
      </form>
    </Dialog>
  );
}
