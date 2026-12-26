'use client';

import { ConvertLead } from './ConvertLead';

import {
  AlarmClock, ArrowRight, CalendarClock, Check, CircleDot, ExternalLink, Link2, Mail, MessageCircle, MonitorPlay,
  NotebookPen, PencilLine, Phone, PhoneCall, RotateCcw, Sparkles, UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Sheet, Toast, useToast } from '@/app/references/_components/ui';
import { BASE_PATH } from '@/config/base-path';
import type { Capability } from '@/lib/site/quiz';
import { channelLabel, pageName } from '@/lib/site/analytics';
import { SOURCE_LABEL, STATUS_LABEL, type LeadDetail, type LeadStatus } from '@/lib/site/types';
import { addLeadNote, createDemoLink, getLead, revokeDemoLink, updateLead } from '../actions';
import { ago, dateTime, dueState, fromLocalInput, initial, preset, toLocalInput, when } from './format';

const PIPE: LeadStatus[] = ['new', 'contacted', 'discovery', 'quoting', 'proposal', 'thinking', 'waiting', 'won'];

/** Israeli mobile → international digits for wa.me. */
function waNumber(phone: string) {
  const d = phone.replace(/\D/g, '');
  if (d.startsWith('972')) return d;
  if (d.startsWith('0')) return '972' + d.slice(1);
  return d;
}

const EVENT_TEXT: Record<string, (b: Record<string, unknown>) => string> = {
  created: (b) => `הפנייה נפתחה · ${SOURCE_LABEL[(b.source as keyof typeof SOURCE_LABEL) ?? 'contact'] ?? ''}`,
  status: (b) => `סטטוס: ${STATUS_LABEL[b.from as LeadStatus] ?? ''} ← ${STATUS_LABEL[b.to as LeadStatus] ?? ''}`,
  owner: (b) => (b.to ? `אחראי: ${String(b.to)}` : 'הוסר האחראי'),
  next: (b) => (b.action || b.at ? `הפעולה הבאה: ${String(b.action ?? '')}${b.at ? ` · ${when(String(b.at))}` : ''}` : 'הפעולה הבאה נוקתה'),
  note: (b) => String(b.text ?? ''),
  contact: (b) => `שיחה: ${String(b.text ?? '')}`,
  edit: () => 'פרטי הפנייה עודכנו',
};

export function LeadCard({ initial: start, capabilities, templates, crm }: { initial: LeadDetail; capabilities: Capability[]; templates: { id: string; name: string }[]; crm?: { link: { clientId: string; clientName: string; convertedAt: string } | null; isOwner: boolean } }) {
  const router = useRouter();
  const [lead, setLead] = useState(start);
  const [pending, run] = useTransition();
  const { toast, show, hide } = useToast();
  const [editing, setEditing] = useState(false);
  const capLabel = (id: string) => capabilities.find((c) => c.id === id)?.label ?? id;

  const apply = (p: Promise<{ ok: true; data: LeadDetail } | { ok: false; error: string }>, msg?: string) =>
    run(async () => {
      const r = await p;
      if (!r.ok) return show({ text: r.error, tone: 'error' });
      setLead(r.data);
      if (msg) show({ text: msg }, 2400);
    });

  const name = lead.businessName || lead.contactName || lead.phone || lead.email || 'פנייה';
  const due = dueState(lead.nextActionAt);
  const pipeIndex = PIPE.indexOf(lead.status);

  return (
    <>
      <header className="ph">
        <div className="ph__text">
          <p className="ph__eyebrow"><Link href="/site/leads"><ArrowRight size={14} aria-hidden /> פניות</Link></p>
          <h1 className="ph__title" style={{ fontSize: 'clamp(24px,3.4vw,32px)' }}>{name}</h1>
        </div>
      </header>

      <div style={{ marginBottom: 14 }}>
        <section className="g lead__hero rise">
            <div className="lead__who">
              <span className="lead__badge" aria-hidden>{initial(name)}</span>
              <div style={{ minWidth: 0 }}>
                <p className="lead__name">{lead.contactName || name}</p>
                <p className="lead__sub">
                  {[lead.businessName && lead.contactName ? lead.businessName : null, lead.industry, SOURCE_LABEL[lead.source], `נפתחה ${ago(lead.createdAt)}`].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button type="button" className="iconbtn" style={{ marginInlineStart: 'auto' }} onClick={() => setEditing(true)} aria-label="עריכת פרטים"><PencilLine size={18} aria-hidden /></button>
            </div>
            <div className="reach">
              {lead.phone ? <a href={`https://wa.me/${waNumber(lead.phone)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={20} aria-hidden />וואטסאפ</a> : <span><MessageCircle size={20} aria-hidden />וואטסאפ</span>}
              {lead.phone ? <a href={`tel:${lead.phone}`}><Phone size={20} aria-hidden />שיחה</a> : <span><Phone size={20} aria-hidden />שיחה</span>}
              {lead.email ? <a href={`mailto:${lead.email}`}><Mail size={20} aria-hidden />מייל</a> : <span><Mail size={20} aria-hidden />מייל</span>}
            </div>
            <dl className="kv">
              {lead.phone && <><dt>טלפון</dt><dd dir="ltr" style={{ textAlign: 'right' }}>{lead.phone}</dd></>}
              {lead.email && <><dt>מייל</dt><dd dir="ltr" style={{ textAlign: 'right' }}>{lead.email}</dd></>}
              {lead.sourceDetail && <><dt>הגיע דרך</dt><dd>{lead.sourceDetail}</dd></>}
              {lead.page && <><dt>נשלחה מעמוד</dt><dd>{pageName(lead.page)}</dd></>}
              {lead.channel && <><dt>מקור הגעה</dt><dd>{channelLabel(lead.channel)}{lead.referrer ? ` · ${lead.referrer}` : ''}</dd></>}
              {(lead.utmCampaign || lead.utmSource) && <><dt>קמפיין (UTM)</dt><dd dir="ltr" style={{ textAlign: 'right' }}>{[lead.utmSource, lead.utmMedium, lead.utmCampaign].filter(Boolean).join(' / ')}</dd></>}
            </dl>
        </section>
      </div>
      <div className="lead">
        <div className="lead__main">

          <section className="g sect rise" aria-label="סטטוס">
            <p className="sect__title">איפה זה עומד <small>{lead.firstReplyAt ? `תגובה ראשונה ${ago(lead.firstReplyAt)}` : 'עוד לא נוצר קשר'}</small></p>
            <div className="stepper" role="group" aria-label="שינוי סטטוס">
              {PIPE.map((s, i) => (
                <button key={s} type="button" disabled={pending}
                  className={`${lead.status === s ? 'is-current' : i < pipeIndex ? 'is-done' : ''}`}
                  aria-pressed={lead.status === s}
                  onClick={() => s === 'won' && crm?.isOwner && !crm.link ? router.push(`/crm/leads?open=${lead.id}`) : lead.status !== s && apply(updateLead(lead.id, { status: s }), `הסטטוס עודכן: ${STATUS_LABEL[s]}`)}>
                  {i < pipeIndex && <Check size={13} aria-hidden style={{ marginInlineEnd: 4, verticalAlign: '-2px' }} />}
                  {STATUS_LABEL[s]}
                </button>
              ))}
              <button type="button" disabled={pending} className={`is-off${lead.status === 'irrelevant' ? ' is-current' : ''}`} aria-pressed={lead.status === 'irrelevant'}
                onClick={() => lead.status !== 'irrelevant' && apply(updateLead(lead.id, { status: 'irrelevant' }), 'סומן כלא רלוונטי')}>
                לא רלוונטי
              </button>
            </div>
          </section>

          <Needs lead={lead} capLabel={capLabel} />
          {lead.quiz && <QuizAnswers lead={lead} />}

          <Notes lead={lead} pending={pending} onAdd={(kind, text) => apply(addLeadNote(lead.id, kind, text), kind === 'contact' ? 'השיחה תועדה' : 'ההערה נשמרה')} />
        </div>

        <aside className="lead__side">
          {crm ? <ConvertLead leadId={lead.id} status={lead.status} link={crm.link} isOwner={crm.isOwner} /> : null}
          <NextAction lead={lead} pending={pending} late={due === 'late'}
            onSave={(patch, msg) => apply(updateLead(lead.id, patch), msg)} />
          <DemoBox lead={lead} templates={templates} capLabel={capLabel} onChanged={(msg) => apply(getLead(lead.id), msg)} show={show} />
        </aside>
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title="פרטי הפנייה" labelId="lead-edit">
        {editing && (
          <EditForm lead={lead} pending={pending} onSave={(patch) => { apply(updateLead(lead.id, patch), 'הפרטים נשמרו'); setEditing(false); }} />
        )}
      </Sheet>
      <Toast toast={toast} onClose={hide} />
    </>
  );
}

function Needs({ lead, capLabel }: { lead: LeadDetail; capLabel: (id: string) => string }) {
  const discovery = lead.quiz?.result?.discovery ?? [];
  if (!lead.needs.length && !lead.message && !discovery.length) return null;
  return (
    <section className="g sect rise" aria-label="מה הוא צריך">
      <p className="sect__title"><span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Sparkles size={17} aria-hidden /> מה הוא צריך</span></p>
      {lead.needs.length > 0 && <ul className="chips">{lead.needs.map((n) => <li key={n} className="chip-lime">{capLabel(n)}</li>)}</ul>}
      {lead.message && <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>{lead.message}</p>}
      {discovery.length > 0 && (
        <div className="note--box note">
          <b style={{ color: 'var(--ink)', display: 'block', marginBottom: 4 }}>לברר בשיחת האפיון</b>
          <ul style={{ paddingInlineStart: 18 }}>{discovery.map((d) => <li key={d}>{d}</li>)}</ul>
        </div>
      )}
    </section>
  );
}

function QuizAnswers({ lead }: { lead: LeadDetail }) {
  const q = lead.quiz!;
  const rows: { q: string; a: string }[] = [];
  for (const step of q.questions ?? []) {
    for (const question of step.questions) {
      const v = q.answers?.[question.id];
      if (v == null || (Array.isArray(v) && !v.length) || v === '') continue;
      const ids = Array.isArray(v) ? v : [v];
      const a = question.type === 'text' || question.type === 'business'
        ? String(v)
        : ids.map((id) => question.options.find((o) => o.id === id)?.label ?? id).join(', ');
      rows.push({ q: question.label, a });
    }
  }
  return (
    <section className="g sect rise" aria-label="תשובות השאלון">
      <p className="sect__title">תשובות השאלון <small>גרסה {q.version ?? '—'} · מולא {q.completedAt ? ago(q.completedAt) : ''}</small></p>
      {rows.length === 0 ? <p className="note">אין תשובות שמורות.</p> : (
        <div className="answers">
          {rows.map((r) => <div key={r.q}><p className="answers__q">{r.q}</p><p className="answers__a">{r.a}</p></div>)}
        </div>
      )}
      <p className="note">אלה השאלות כפי שהלקוח ראה אותן, גם אם השאלון השתנה מאז.</p>
    </section>
  );
}

function NextAction({ lead, pending, late, onSave }: { lead: LeadDetail; pending: boolean; late: boolean; onSave: (patch: Record<string, string>, msg: string) => void }) {
  const [action, setAction] = useState(lead.nextAction ?? '');
  const [at, setAt] = useState(toLocalInput(lead.nextActionAt));
  const [owner, setOwner] = useState(lead.ownerId ?? '');
  const dirty = action !== (lead.nextAction ?? '') || at !== toLocalInput(lead.nextActionAt) || owner !== (lead.ownerId ?? '');
  const presets = [
    { label: 'היום 16:00', iso: preset(0, 16) },
    { label: 'מחר 10:00', iso: preset(1, 10) },
    { label: 'בעוד 3 ימים', iso: preset(3, 10) },
    { label: 'בשבוע הבא', iso: preset(7, 10) },
  ];
  return (
    <section className={`g next rise${late ? ' is-late' : ''}`} aria-label="הפעולה הבאה">
      <p className="sect__title">
        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><AlarmClock size={17} aria-hidden /> הפעולה הבאה</span>
        {lead.nextActionAt && <small style={{ color: late ? '#b3460c' : undefined, fontWeight: late ? 700 : 500 }}>{late ? 'באיחור · ' : ''}{when(lead.nextActionAt)}</small>}
      </p>
      <label className="field"><span className="field__label">מה צריך לעשות</span>
        <input className="input" value={action} onChange={(e) => setAction(e.target.value)} maxLength={200} placeholder="לחזור עם הצעת מחיר" list="next-ideas" />
        <datalist id="next-ideas">
          <option value="שיחה ראשונה" /><option value="שיחת אפיון" /><option value="לשלוח הצעת מחיר" /><option value="לחזור לשאול על ההצעה" /><option value="לשלוח הדמיה" />
        </datalist>
      </label>
      <label className="field"><span className="field__label">מתי לחזור</span>
        <input className="input" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
      </label>
      <div className="quick" role="group" aria-label="זמנים מהירים">
        {presets.map((p) => <button key={p.label} type="button" onClick={() => setAt(toLocalInput(p.iso))}>{p.label}</button>)}
      </div>
      {lead.team.length > 0 && (
        <label className="field"><span className="field__label">אחראי</span>
          <select className="input" value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">ללא אחראי</option>
            {lead.team.map((m) => <option key={m.id} value={m.id}>{m.name || m.email}</option>)}
          </select>
        </label>
      )}
      <div className="row">
        <button type="button" className="btn btn--primary btn--sm" disabled={!dirty || pending}
          onClick={() => onSave({ nextAction: action, nextActionAt: at ? fromLocalInput(at) : '', ownerId: owner }, at ? `תזכורת נקבעה ל${when(fromLocalInput(at))}` : 'נשמר')}>
          <CalendarClock size={15} aria-hidden /> שמירה
        </button>
        {(lead.nextAction || lead.nextActionAt) && (
          <button type="button" className="btn btn--ghost btn--sm" disabled={pending}
            onClick={() => { setAction(''); setAt(''); onSave({ nextAction: '', nextActionAt: '' }, 'הפעולה סומנה כבוצעה'); }}>
            <Check size={15} aria-hidden /> בוצע
          </button>
        )}
      </div>
    </section>
  );
}

function DemoBox({ lead, templates, capLabel, onChanged, show }: {
  lead: LeadDetail;
  templates: { id: string; name: string }[];
  capLabel: (id: string) => string;
  onChanged: (msg: string) => void;
  show: (t: { text: string; tone?: 'ok' | 'error' }, ms?: number) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [tpl, setTpl] = useState(templates[0]?.id ?? '');
  const d = lead.demo;
  const url = d ? `${typeof window !== 'undefined' ? window.location.origin : ''}${BASE_PATH}/d/${d.token}` : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      show({ text: 'הקישור הועתק' }, 2000);
    } catch {
      show({ text: 'ההעתקה נכשלה', tone: 'error' });
    }
  };

  return (
    <section className="g sect rise" aria-label="ההדמיה">
      <p className="sect__title"><span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><MonitorPlay size={17} aria-hidden /> ההדמיה</span>
        {d && <small>{d.revokedAt ? 'הקישור בוטל' : `${d.views} צפיות${d.lastViewedAt ? ` · אחרונה ${ago(d.lastViewedAt)}` : ''}`}</small>}
      </p>
      {d ? (
        <>
          <p style={{ fontSize: 14.5 }}><b>{d.businessName}</b> · {templates.find((t) => t.id === d.template)?.name ?? d.template}</p>
          {d.capabilities.length > 0 && <ul className="chips">{d.capabilities.map((c) => <li key={c} className="chip-ghost">{capLabel(c)}</li>)}</ul>}
          <div className="row">
            <a className="btn btn--lime btn--sm" href={`${BASE_PATH}/d/${d.token}?internal=1`} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden /> לפתוח את מה שהוא ראה</a>
            {!d.revokedAt && <button type="button" className="btn btn--glass btn--sm" onClick={copy}><Link2 size={15} aria-hidden /> העתקת קישור</button>}
            <button type="button" className="btn btn--ghost btn--sm" disabled={busy}
              onClick={async () => { setBusy(true); const r = await revokeDemoLink(d.token, !d.revokedAt); setBusy(false); if (!r.ok) return show({ text: r.error, tone: 'error' }); onChanged(d.revokedAt ? 'הקישור הוחזר' : 'הקישור בוטל. מי שיפתח אותו לא יראה את ההדמיה'); }}>
              {d.revokedAt ? <><RotateCcw size={15} aria-hidden /> החזרת הגישה</> : 'ביטול הגישה לקישור'}
            </button>
          </div>
          <p className="note">הקישור מציג רק את ההדמיה, בלי פרטי הקשר וההערות.</p>
        </>
      ) : (
        <>
          <p className="note">עוד אין הדמיה לפנייה הזו. אפשר ליצור אחת ולשלוח לו קישור.</p>
          {templates.length > 0 && (
            <div className="row" style={{ alignItems: 'center' }}>
              <select className="input" style={{ width: 'auto', flex: 1 }} value={tpl} onChange={(e) => setTpl(e.target.value)} aria-label="תבנית">
                {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button type="button" className="btn btn--primary btn--sm" disabled={busy || !tpl}
                onClick={async () => {
                  setBusy(true);
                  const r = await createDemoLink(tpl, lead.businessName || lead.contactName || 'העסק שלך', lead.needs, lead.id);
                  setBusy(false);
                  if (!r.ok) return show({ text: r.error, tone: 'error' });
                  onChanged('נוצרה הדמיה לפנייה');
                }}>
                יצירת הדמיה
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Notes({ lead, pending, onAdd }: { lead: LeadDetail; pending: boolean; onAdd: (kind: 'note' | 'contact', text: string) => void }) {
  const [text, setText] = useState('');
  const [kind, setKind] = useState<'note' | 'contact'>('note');
  return (
    <section className="g sect rise" aria-label="הערות והיסטוריה">
      <p className="sect__title"><span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><NotebookPen size={17} aria-hidden /> הערות והיסטוריה</span></p>
      <form className="form" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; onAdd(kind, text); setText(''); }}>
        <div className="seg" role="group" aria-label="סוג">
          <button type="button" className={kind === 'note' ? 'is-on' : ''} onClick={() => setKind('note')}><NotebookPen size={14} aria-hidden /> הערה</button>
          <button type="button" className={kind === 'contact' ? 'is-on' : ''} onClick={() => setKind('contact')}><PhoneCall size={14} aria-hidden /> תיעוד שיחה</button>
        </div>
        <textarea className="input input--area" rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={4000}
          placeholder={kind === 'contact' ? 'על מה דיברנו ומה סוכם' : 'הערה פנימית. הלקוח לא רואה אותה'} aria-label="טקסט" />
        <div className="row"><button className="btn btn--primary btn--sm" disabled={pending || !text.trim()}>הוספה</button></div>
      </form>
      <ul className="timeline">
        {lead.events.map((e) => {
          const Icon = e.kind === 'note' ? NotebookPen : e.kind === 'contact' ? PhoneCall : e.kind === 'owner' ? UserRound : e.kind === 'next' ? AlarmClock : CircleDot;
          return (
            <li key={e.id} className={e.kind === 'note' || e.kind === 'contact' ? 'is-note' : ''}>
              <i><Icon size={12} aria-hidden /></i>
              <div>
                <p>{EVENT_TEXT[e.kind]?.(e.body) ?? e.kind}</p>
                <small>{dateTime(e.at)}{e.by ? ` · ${e.by.includes('@') ? e.by.split('@')[0] : e.by}` : ''}</small>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function EditForm({ lead, pending, onSave }: { lead: LeadDetail; pending: boolean; onSave: (patch: Record<string, string>) => void }) {
  const [f, setF] = useState({
    businessName: lead.businessName ?? '', contactName: lead.contactName ?? '', phone: lead.phone ?? '', email: lead.email ?? '', industry: lead.industry ?? '',
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
      <div className="sf__grid sf__grid--2">
        <label className="field"><span className="field__label">שם העסק</span><input className="input" value={f.businessName} onChange={set('businessName')} maxLength={120} /></label>
        <label className="field"><span className="field__label">איש קשר</span><input className="input" value={f.contactName} onChange={set('contactName')} maxLength={120} /></label>
        <label className="field"><span className="field__label">טלפון</span><input className="input" value={f.phone} onChange={set('phone')} dir="ltr" inputMode="tel" maxLength={40} /></label>
        <label className="field"><span className="field__label">מייל</span><input className="input" value={f.email} onChange={set('email')} dir="ltr" type="email" maxLength={200} /></label>
        <label className="field"><span className="field__label">תחום</span><input className="input" value={f.industry} onChange={set('industry')} maxLength={80} /></label>
      </div>
      <button className="btn btn--primary btn--block" disabled={pending || (!f.phone.trim() && !f.email.trim())}>שמירה</button>
    </form>
  );
}

