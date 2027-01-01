'use client';

import { Check, Mail, MessageCircle, Phone } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BASE_PATH } from '@/config/base-path';
import { dateTime, ils, relDay, waLink } from '@/lib/crm/format';
import { reviewUrl } from '@/lib/crm/flow';
import { draftFor, FOLLOW, type Followup } from '@/lib/crm/os';
import { CopyButton } from '../../_components/os';
import { Button, Dialog, Empty, Field, Textarea, useAction, useToast } from '../../_components/ui';
import { addTimeline, reminderAct } from '../../actions';
import { logLeadCall, setLeadNext } from '../../flow-actions';
import { leadHistory, reviewLink, reviewSent } from '../../os-actions';

const KINDS = Object.keys(FOLLOW) as Followup['kind'][];
const key = (f: Followup) => `${f.kind}:${f.type}:${f.id}:${f.refId ?? ''}`;
const inDays = (d: number) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(10, 0, 0, 0); return x.toISOString(); };

export function FollowupView({ rows }: { rows: Followup[] }) {
  const [only, setOnly] = useState<Followup['kind'] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const list = only ? rows.filter((r) => r.kind === only) : rows;
  const f = rows.find((r) => key(r) === open);
  const worth = rows.filter((r) => r.kind !== 'payment' && r.amountAgorot).reduce((n, r) => n + r.amountAgorot!, 0);
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>{rows.length === 0 ? 'אין למי לחזור' : rows.length === 1 ? 'אחד לחזור אליו' : `${rows.length} לחזור אליהם`}</h1>{worth ? <p className="muted">עסקאות פתוחות ברשימה: <span className="num">{ils(worth)}</span></p> : null}</div></div>
      {rows.length ? <div className="os-chips" role="group" aria-label="סינון">{KINDS.filter((k) => rows.some((r) => r.kind === k)).map((k) => <button key={k} type="button" className="os-chip os-chip--one" aria-pressed={only === k} onClick={() => setOnly(only === k ? null : k)}>{FOLLOW[k]} <b>{rows.filter((r) => r.kind === k).length}</b></button>)}</div> : null}
      {list.length ? <div className="fu">{list.slice(0, 60).map((r) => (
        <article key={key(r)} className="fu__r">
          <div style={{ minWidth: 0 }}><h3><Link href={r.path}>{r.name}</Link><span className={`bdg ${r.kind === 'payment' || r.kind === 'due' ? 'bdg--err' : r.kind === 'new' ? 'bdg--warn' : 'bdg--line'}`}>{FOLLOW[r.kind]}</span></h3>
            <p className="muted small">{[r.business && r.business !== r.name ? r.business : null, r.action, relDay(r.since), r.chance != null ? `סיכוי ${r.chance}%` : null].filter(Boolean).join(' · ')}{r.amountAgorot ? <> · <span className="num">{ils(r.amountAgorot)}</span></> : null}</p>{r.last || r.message ? <p className="small">{(r.last ?? r.message)!.slice(0, 160)}</p> : null}</div>
          <div className="fu__go">{r.phone ? <a className="cb cb--line" href={`tel:${r.phone}`} aria-label={`חיוג ל${r.name}`}><Phone aria-hidden />חיוג</a> : null}<Button variant="primary" onClick={() => setOpen(key(r))}><MessageCircle aria-hidden />הודעה</Button></div>
        </article>))}{list.length > 60 ? <p className="muted">ועוד {list.length - 60}. הם יעלו כשתתקדמו ברשימה.</p> : null}</div>
        : <div className="card"><Empty center title="הכול טופל">לידים חדשים, הצעות בלי תשובה ותשלומים באיחור יופיעו כאן לבד.</Empty></div>}
      {f ? <Message key={key(f)} f={f} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function Message({ f, onClose }: { f: Followup; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const { run, pending, error } = useAction();
  const [ask, setAsk] = useState<{ id: string; token: string } | null>(null);
  const [text, setText] = useState(() => draftFor(f, { quote: f.quoteToken ? `${window.location.origin}${BASE_PATH}/quote/${f.quoteToken}` : undefined }));
  const [sent, setSent] = useState(false);
  const [hist, setHist] = useState<{ at: string; kind: string; text: string | null }[] | null>(null);
  useEffect(() => { if (f.type === 'lead') void leadHistory(f.id).then((r) => { if (r.ok) setHist(r.data.filter((x) => x.text || x.kind === 'quote')); }); }, [f.id, f.type]);
  const wa = waLink(f.phone);
  const withLink = async () => { const r = await run(() => reviewLink(f.id, f.refId ?? null), { refresh: false }); if (r.ok) { setAsk(r.data); setText(draftFor(f, { review: reviewUrl(r.data.token) })); } };
  const note = async (channel: 'whatsapp' | 'email') => { setSent(true); if (ask) void run(() => reviewSent(ask.id, channel), { refresh: false }); };
  const done = async (days: number | null) => {
    const summary = `נשלחה הודעה: ${text}`;
    const r = f.type === 'lead' ? await run(() => logLeadCall(f.id, summary), { refresh: false }) : await run(() => addTimeline(f.id, 'note', summary.slice(0, 2000)), { refresh: false });
    if (!r.ok) return;
    if (f.kind === 'reminder' && f.refId) await run(() => reminderAct(f.refId!, 'done'), { refresh: false });
    if (f.type === 'lead') { const n = await run(() => setLeadNext(f.id, days ? 'לחזור ללקוח' : '', days ? inDays(days) : ''), { refresh: false }); if (!n.ok) return; }
    toast(days ? 'נרשם, ואזכיר לך' : 'נרשם'); router.refresh(); onClose();
  };
  return (
    <Dialog drawer open onClose={onClose} title={f.name}>
      <div className="stack">
        {f.last ? <p className="small muted">מה סיכמתם: {f.last}</p> : f.message ? <p className="small muted">מה כתבו: {f.message}</p> : null}
        {f.kind === 'review' && !ask ? <Button busy={pending} onClick={withLink}>להוסיף קישור לביקורת</Button> : null}
        <Field label="ההודעה" hint="אפשר לשנות הכול לפני השליחה">{(a) => <Textarea {...a} rows={7} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />}</Field>
        <div className="row">{wa ? <a className="cb cb--primary" href={`${wa}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={() => note('whatsapp')}><MessageCircle aria-hidden />לוואטסאפ</a> : null}
          {f.email ? <a className="cb cb--line" href={`mailto:${f.email}?subject=${encodeURIComponent('RIMOV')}&body=${encodeURIComponent(text)}`} onClick={() => note('email')}><Mail aria-hidden />למייל</a> : null}<CopyButton text={text} onCopied={() => setSent(true)}>העתקה</CopyButton></div>
        {!wa && !f.email ? <p className="small muted">אין טלפון או מייל. אפשר להעתיק את ההודעה.</p> : null}
        {sent ? <div className="card card--pad" style={{ background: 'var(--c-sunk)' }}><p style={{ marginBottom: 10 }}>שלחתם? מתי לבדוק שוב?</p><div className="row">{f.type === 'lead' ? <><Button busy={pending} onClick={() => done(2)}>בעוד יומיים</Button><Button disabled={pending} onClick={() => done(7)}>בעוד שבוע</Button></> : null}<Button disabled={pending} onClick={() => done(null)}><Check aria-hidden />נשלח, בלי תזכורת</Button></div></div> : null}
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
        {hist?.length ? <section><h3 className="h3">מה היה עד עכשיו</h3><ol className="hist">{hist.slice(0, 12).map((h, i) => <li key={i}><p>{h.kind === 'quote' ? 'נשלחה הצעת מחיר' : h.text}</p><small>{dateTime(h.at)}{h.kind === 'sent' ? ' · הודעה ששלחת' : ''}</small></li>)}</ol></section> : null}
      </div>
    </Dialog>
  );
}
