'use client';

import { ArrowLeft, CalendarClock, ChevronDown, FolderPlus, CheckCheck, ExternalLink, FileText, ListChecks, MessageCircle, Phone, Plus, Search, Trash2, UserRoundCheck, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ils, parseIls, relDay, time, waLink } from '@/lib/crm/format';
import { LOST } from '@/lib/crm/os';
import '../../_components/os';
import { leadHistory, saveDeal } from '../../os-actions';
import { LEAD_GROUPS, leadName, TEMP, type CrmLead, type RemovedLead } from '@/lib/crm/flow';
import { SOURCE_LABEL, type LeadStatus } from '@/lib/site/types';
import { Button, Dialog, Empty, Field, Input, Ltr, Select, Textarea, useAction, useToast } from '../../_components/ui';
import { addLead, closeLead, deleteLeads, logLeadCall, prepareQuote, restoreLead, setLeadNext, setLeadsStatus, setLeadTemp } from '../../flow-actions';

const CLOSED: LeadStatus[] = ['won', 'irrelevant'];
const OPEN_GROUPS = LEAD_GROUPS.filter((g) => !CLOSED.includes(g.status));
/** Everything a lead can be moved to by hand. "נסגרו" happens only by opening a client file. */
const MOVES = LEAD_GROUPS.filter((g) => g.status !== 'won');
const label = (s: LeadStatus) => LEAD_GROUPS.find((g) => g.status === s)?.label ?? '';

export function LeadsBoard({ leads, removed, openId, add }: { leads: CrmLead[]; removed: RemovedLead[]; openId: string | null; add: boolean }) {
  const [filter, setFilter] = useState<LeadStatus | 'all'>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(openId);
  const [adding, setAdding] = useState(add);
  const [folded, setFolded] = useState<Record<string, boolean>>({ won: true, irrelevant: true });
  const [now] = useState(() => Date.now());
  const [marks, setMarks] = useState<string[] | null>(null);
  const marked = leads.filter((l) => marks?.includes(l.id)).map((l) => l.id);
  const mark = (list: string[], on: boolean) => setMarks((m) => (on ? [...new Set([...(m ?? []), ...list])] : (m ?? []).filter((id) => !list.includes(id))));

  const found = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? leads.filter((l) => [l.contactName, l.businessName, l.phone, l.email, l.message, l.industry, l.prospect?.city, l.prospect?.issue].some((x) => x?.toLowerCase().includes(t))) : leads;
  }, [leads, q]);
  const by = (s: LeadStatus) => found.filter((l) => l.status === s);
  const openCount = leads.filter((l) => !CLOSED.includes(l.status)).length;
  const groups = LEAD_GROUPS.filter((g) => (filter === 'all' || filter === g.status) && by(g.status).length);
  const lead = leads.find((l) => l.id === open) ?? null;

  return (
    <>
      <div className="fl-head">
        <h1>{openCount ? `${openCount} לידים פתוחים` : 'לידים'}</h1>
        <div className="fl-acts">
          {leads.length > 1 ? <Button aria-pressed={!!marks} onClick={() => setMarks((m) => (m ? null : []))}>{marks ? <X aria-hidden /> : <ListChecks aria-hidden />}{marks ? 'סיום בחירה' : 'בחירת לידים'}</Button> : null}
          <Button variant="primary" onClick={() => setAdding(true)}><Plus aria-hidden />ליד חדש</Button>
        </div>
      </div>

      {/* The pipeline doubles as the filter */}
      <div className="pipe pipe--7" role="group" aria-label="סינון לפי סטטוס">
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
          const free = rows.filter((l) => !l.clientId).map((l) => l.id);
          const all = free.length > 0 && free.every((id) => marked.includes(id));
          return (
            <section key={g.status} className="lgroup" data-status={g.status}>
              <button type="button" className="lgroup__head" aria-expanded={!shut} onClick={() => setFolded((f) => ({ ...f, [g.status]: !f[g.status] }))}>
                <h2>{g.label}</h2><b>{rows.length}</b><small>{g.hint}</small><ChevronDown size={18} aria-hidden />
              </button>
              {marks && !shut && free.length ? <label className="lpick lpick--all"><input type="checkbox" checked={all} onChange={() => mark(free, !all)} />לבחור את כולם</label> : null}
              {!shut ? <ul>{rows.map((l, i) => <Row key={l.id} l={l} marked={marks ? marked.includes(l.id) : null} onMark={(on) => mark([l.id], on)} next={g.status === 'new' && i === 0} now={now} onOpen={() => setOpen(l.id)} />)}</ul> : null}
            </section>
          );
        })}
      </div>

      {removed.length ? <Removed list={removed} /> : null}
      {marks ? <BulkBar ids={marked} onDone={() => setMarks(null)} /> : null}
      {lead ? <LeadDialog key={lead.id} l={lead} onClose={() => setOpen(null)} /> : null}
      {adding ? <AddDialog onClose={() => setAdding(false)} onDone={(id) => { setAdding(false); setOpen(id); }} /> : null}
    </>
  );
}

/** Who left on their own for not answering, and the way back. */
function Removed({ list }: { list: RemovedLead[] }) {
  const { run, pending } = useAction();
  const [open, setOpen] = useState(false);
  return (
    <section className="lgroup" style={{ marginTop: 28 }}>
      <button type="button" className="lgroup__head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <h2>נמחקו כי לא ענו</h2><b>{list.length}</b><small>אפשר להחזיר במשך 30 יום</small><ChevronDown size={18} aria-hidden />
      </button>
      {open ? <ul>{list.map((l) => (
        <li key={l.id} className="lrow2">
          <span className="lrow2__main"><span className="lrow2__name">{l.name}</span><span className="lrow2__sub">נמחק {relDay(l.removedAt)}</span></span>
          <span className="lrow2__go"><Button disabled={pending} onClick={() => run(() => restoreLead(l.id), { ok: 'הליד חזר לרשימה' })}>להחזיר</Button></span>
        </li>))}</ul> : null}
    </section>
  );
}

const seen = (l: CrmLead) => (l.quote?.sentAt && l.quote.lastSeenAt ? `פתחו את ההצעה ${relDay(l.quote.lastSeenAt)} ${time(l.quote.lastSeenAt)}` : null);

/** Prepares the draft once and opens it; afterwards simply opens it. */
function QuoteButton({ l, big }: { l: CrmLead; big?: boolean }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const href = `/crm/leads/quote/${l.id}`;
  const size = big ? 'big' : undefined;
  return l.quote ? <Link className={`cb cb--${big ? 'lime cb--big cb--block' : 'line'}`} href={href}><FileText aria-hidden />{big ? (l.quote.sentAt ? 'להצעת המחיר ששלחת' : 'להמשיך את הצעת המחיר') : 'להצעה'}</Link>
    : <Button variant="lime" size={size} block={big} busy={pending} onClick={async () => { const r = await run(() => prepareQuote(l.id), { refresh: false }); if (r.ok) router.push(href); }}><FileText aria-hidden />{big ? 'להכין הצעת מחיר' : 'להכין הצעה'}</Button>;
}

function TempChip({ temp }: { temp?: string | null }) {
  const t = TEMP.find((x) => x.id === temp);
  return t ? <span className="temp" data-temp={t.id}>{t.label}</span> : null;
}

const outcome = (n: number, kept: number, one: string, many: string) => `${n === 1 ? one : `${n} ${many}`}${kept ? `. ${kept} שכבר לקוחות נשארו` : ''}`;

/** What happens to the marked leads: move them all, or delete them all after one more click. */
function BulkBar({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const { run, pending } = useAction();
  const toast = useToast();
  const [sure, setSure] = useState(false);
  const n = ids.length;
  return (
    <div className="lbulk" role="region" aria-label="פעולות על הלידים שנבחרו">
      <b aria-live="polite">{sure ? (n === 1 ? 'למחוק ליד אחד לתמיד?' : `למחוק ${n} לידים לתמיד?`) : n ? (n === 1 ? 'נבחר אחד' : `נבחרו ${n}`) : 'סמנו לידים'}</b>
      {sure ? (
        <>
          <Button variant="danger" busy={pending} disabled={!n} onClick={async () => { const r = await run(() => deleteLeads(ids)); if (r.ok) { toast(outcome(r.data.done, r.data.kept, 'הליד נמחק', 'לידים נמחקו')); onDone(); } }}><Trash2 aria-hidden />כן, למחוק</Button>
          <Button disabled={pending} onClick={() => setSure(false)}>ביטול</Button>
        </>
      ) : (
        <>
          <Select aria-label="להעביר את כולם לסטטוס" value="" disabled={!n || pending} onChange={async (e) => { const s = e.target.value as LeadStatus; const r = await run(() => setLeadsStatus(ids, s)); if (r.ok) { toast(outcome(r.data.done, r.data.kept, `הליד עבר ל״${label(s)}״`, `לידים עברו ל״${label(s)}״`)); onDone(); } }}>
            <option value="" disabled>שינוי סטטוס</option>{MOVES.map((g) => <option key={g.status} value={g.status}>{g.label}</option>)}
          </Select>
          <Button variant="danger" disabled={!n || pending} onClick={() => setSure(true)}><Trash2 aria-hidden />מחיקה</Button>
        </>
      )}
    </div>
  );
}

function Row({ l, now, next, marked, onMark, onOpen }: { l: CrmLead; next: boolean; now: number; marked: boolean | null; onMark: (on: boolean) => void; onOpen: () => void }) {
  const { run, pending } = useAction();
  const wa = waLink(l.phone);
  const late = !!l.nextActionAt && Date.parse(l.nextActionAt) < now && !CLOSED.includes(l.status);
  const p = l.prospect;
  const line = l.lastNote?.text || l.message || (p ? [p.category, p.city, p.issue].filter(Boolean).join(' · ') || (p.sentAt ? `נשלחה הודעה ${relDay(p.sentAt)}` : '') : '');
  return (
    <li className="lrow2" data-marked={marked === true}>
      {marked !== null ? <label className="lpick"><input type="checkbox" checked={marked} disabled={!!l.clientId} onChange={(e) => onMark(e.target.checked)} aria-label={`בחירת ${leadName(l)}`} /></label> : null}
      <button type="button" className="lrow2__main" onClick={onOpen}>
        <span className="lrow2__name">{leadName(l)}<TempChip temp={l.temp} />{l.dealAgorot ? <small className="num muted">{ils(l.dealAgorot)}{l.chance != null ? ` · ${l.chance}%` : ''}</small> : null}</span>
        <span className="lrow2__sub">{l.contactName && l.businessName ? `${l.businessName} · ` : ''}{line || `${SOURCE_LABEL[l.source]} · ${relDay(l.createdAt)}`}</span>
        {seen(l) && l.status === 'proposal' ? <span className="lrow2__seen">{seen(l)}</span> : null}
        {l.nextActionAt && !CLOSED.includes(l.status) ? <span className="lrow2__due" data-late={late}><CalendarClock size={14} aria-hidden />{l.nextAction || 'לחזור'} · {relDay(l.nextActionAt)} {time(l.nextActionAt)}</span> : null}
      </button>
      <span className="lrow2__go">
        {l.clientId ? <Link className="cb cb--line cb--sm" href={`/crm/clients/${l.clientId}`}>תיק לקוח<ArrowLeft aria-hidden /></Link> : (
          <>
            {l.status === 'quoting' || (l.quote && l.status === 'proposal') ? <QuoteButton l={l} /> : null}
            <Select className="lstat" aria-label={`סטטוס של ${leadName(l)}`} value={l.status} disabled={pending} onChange={(e) => { const s = e.target.value as LeadStatus; void run(() => setLeadsStatus([l.id], s), { ok: `עבר ל״${label(s)}״` }); }}>
              {l.status === 'won' ? <option value="won" disabled>{label('won')}</option> : null}
              {MOVES.map((g) => <option key={g.status} value={g.status}>{g.label}</option>)}
            </Select>
            {wa ? <a className="cb cb--line cb--icon" href={wa} target="_blank" rel="noopener noreferrer" aria-label={`וואטסאפ ל${leadName(l)}`}><MessageCircle aria-hidden /></a> : null}
            {l.phone && !p ? <a className={`cb cb--${next ? 'lime' : 'line'}`} href={`tel:${l.phone}`} onClick={onOpen} aria-label={`חיוג ל${leadName(l)}`}><Phone aria-hidden /><span>חיוג</span></a> : null}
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
  const [sure, setSure] = useState(false);
  const p = l.prospect;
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
            {l.phone ? <a className={`cb cb--${p ? 'line' : 'dark'} cb--big`} href={`tel:${l.phone}`}><Phone aria-hidden /><bdi dir="ltr">{l.phone}</bdi></a> : null}
            {wa ? <a className={`cb cb--${p ? 'dark' : 'line'} cb--big`} href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden />וואטסאפ</a> : null}
          </div>
          {l.clientId ? null : <div><QuoteButton l={l} big />{seen(l) ? <p className="lrow2__seen">{seen(l)}</p> : null}</div>}
          {p ? <FromMarketing p={p} reply={l.message} /> : l.message ? <blockquote className="ld__msg">{l.message}</blockquote> : null}

          {!l.clientId ? <>
            <fieldset className="opts"><legend>מה המצב?</legend>
              <div>{MOVES.map((g) => (
                <button key={g.status} type="button" aria-pressed={l.status === g.status} disabled={pending} onClick={() => l.status !== g.status && run(() => setLeadsStatus([l.id], g.status), { ok: `עבר ל״${g.label}״` })}>{g.label}</button>))}</div>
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

          <Deal key={l.status} l={l} />

          <form className="ld__note" onSubmit={async (e) => { e.preventDefault(); if (!note.trim()) return; const r = await run(() => logLeadCall(l.id, note), { ok: 'השיחה נשמרה' }); if (r.ok) setNote(''); }}>
            <Field label="מה סיכמתם בשיחה?">{(a) => <Textarea {...a} rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={4000} />}</Field>
            <Button type="submit" busy={pending} disabled={!note.trim()}>שמירת סיכום</Button>
          </form>
          <History id={l.id} />
          {l.lastNote?.text ? <p className="small muted">סיכום אחרון, {relDay(l.lastNote.at)}: {l.lastNote.text}</p> : null}
          {error ? <p className="cf__err" role="alert">{error}</p> : null}
          <Link className="link small" href={`/site/leads/${l.id}`}>כל הפרטים וההיסטוריה</Link>
          {l.clientId ? null : sure ? (
            <div className="ld__del" role="group" aria-label="מחיקת הליד">
              <p>למחוק את {name} לתמיד?{l.quote ? ' גם הצעת המחיר תימחק, והקישור אליה יפסיק לעבוד.' : ''}{p ? ' העסק עצמו יישאר בשיווק.' : ''}</p>
              <Button variant="danger" busy={pending} onClick={async () => { const r = await run(() => deleteLeads([l.id]), { ok: 'הליד נמחק' }); if (r.ok) onClose(); }}><Trash2 aria-hidden />כן, למחוק</Button>
              <Button disabled={pending} onClick={() => setSure(false)}>ביטול</Button>
            </div>
          ) : <button type="button" className="ld__trash" onClick={() => setSure(true)}><Trash2 size={18} aria-hidden />מחיקת הליד</button>}
        </div>
      )}
    </Dialog>
  );
}

/** How much the deal may be worth, the chance to close, and why it was lost. */
function Deal({ l }: { l: CrmLead }) {
  const { run, pending, error } = useAction();
  const [sum, setSum] = useState(l.dealAgorot ? String(l.dealAgorot / 100) : '');
  const [why, setWhy] = useState(l.lostReason ?? '');
  const v = sum ? parseIls(sum) : null;
  if (l.status === 'irrelevant') return (
    <fieldset className="opts"><legend>למה לא יצא לפועל?</legend><div>{LOST.map((x) => <button key={x} type="button" aria-pressed={l.lostReason === x} disabled={pending} onClick={() => { setWhy(x); void run(() => saveDeal(l.id, { lostReason: l.lostReason === x ? '' : x }), { ok: 'נשמר' }); }}>{x}</button>)}</div>
      <form className="row" style={{ marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); void run(() => saveDeal(l.id, { lostReason: why }), { ok: 'נשמר' }); }}><Input aria-label="סיבה אחרת" value={why} onChange={(e) => setWhy(e.target.value)} maxLength={200} placeholder="סיבה אחרת" style={{ flex: 1 }} /><Button type="submit" disabled={pending || why === (l.lostReason ?? '')}>שמירה</Button></form></fieldset>);
  return (
    <fieldset className="opts"><legend>כמה העסקה שווה?{l.lastContactAt ? <em style={{ color: 'inherit' }}>דיברתם {relDay(l.lastContactAt)}</em> : null}</legend>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (!sum || v) void run(() => saveDeal(l.id, { dealAgorot: v ?? '' }), { ok: 'נשמר' }); }}><Input aria-label="סכום בשקלים" inputMode="decimal" dir="ltr" value={sum} onChange={(e) => setSum(e.target.value)} placeholder="₪" style={{ width: 150 }} /><Button type="submit" disabled={pending || (!!sum && !v) || (v ?? null) === (l.dealAgorot ?? null)}>שמירה</Button></form>
      <div style={{ marginTop: 8 }} role="group" aria-label="סיכוי לסגירה">{[10, 25, 50, 75, 90].map((c) => <button key={c} type="button" aria-pressed={l.chance === c} disabled={pending} onClick={() => run(() => saveDeal(l.id, { chance: l.chance === c ? '' : c }), { ok: l.chance === c ? 'הסיכוי הוסר' : `סיכוי ${c}%` })}>{c}%</button>)}</div>
      {error ? <p className="cf__err" role="alert">{error}</p> : null}</fieldset>);
}

function History({ id }: { id: string }) {
  const { run, pending } = useAction();
  const [rows, setRows] = useState<{ at: string; kind: string; text: string | null }[] | null>(null);
  if (!rows) return <div><Button size="sm" busy={pending} onClick={() => run(() => leadHistory(id), { refresh: false, onOk: (d) => setRows(d.filter((x) => x.text || x.kind === 'quote')) })}>מה היה עד עכשיו</Button></div>;
  return rows.length ? <ol className="hist">{rows.slice(0, 20).map((h, i) => <li key={i}><p>{h.kind === 'quote' ? 'נשלחה הצעת מחיר' : h.text}</p><small>{relDay(h.at)} {time(h.at)}</small></li>)}</ol> : <p className="small muted">עוד לא נרשמה שיחה או הודעה.</p>;
}

/** Everything שיווק knows about the business, and the message that was sent. */
function FromMarketing({ p, reply }: { p: NonNullable<CrmLead['prospect']>; reply: string | null }) {
  const facts: [string, string | null][] = [['תחום', p.category], ['עיר', p.city], ['מה ראינו', p.issue], ['הערה', p.note]];
  return (
    <section className="ld__mk" aria-label="הפרטים מהשיווק">
      <dl>
        {facts.map(([k, v]) => (v ? <div key={k}><dt>{k}</dt><dd>{v}</dd></div> : null))}
        {p.website && /^https?:\/\//i.test(p.website) ? <div><dt>אתר</dt><dd><a href={p.website} target="_blank" rel="noopener noreferrer"><Ltr>{p.website.replace(/^https?:\/\/(www\.)?|\/$/gi, '')}</Ltr><ExternalLink size={16} aria-hidden /></a></dd></div> : null}
      </dl>
      {p.message ? <p className="ld__out">{p.message}<small>{p.sentAt ? <>{relDay(p.sentAt)} {time(p.sentAt)}<CheckCheck size={16} aria-hidden /></> : null}</small></p> : null}
      {reply || p.reply ? <p className="ld__in">{reply || p.reply}</p> : null}
      <Link className="link small" href={`/marketing?open=${p.id}`}>לפתוח בשיווק</Link>
    </section>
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
