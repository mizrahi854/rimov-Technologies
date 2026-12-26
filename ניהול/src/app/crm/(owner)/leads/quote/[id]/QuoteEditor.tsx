'use client';

import { ArrowRight, Check, Copy, ExternalLink, Send } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { QuoteSheet } from '@/components/public/QuoteSheet';
import { leadName } from '@/lib/crm/flow';
import { parseIls, relDay, time } from '@/lib/crm/format';
import { chatLink } from '@/lib/crm/outreach';
import { cleanQuote, QUOTE_KINDS, quoteMessage, switchKind, type Quote, type QuoteData } from '@/lib/crm/quote';
import { BASE_PATH } from '@/config/base-path';
import type { Lead } from '@/lib/site/types';
import { Button, Field, Input, Textarea, useAction, useIsClient, useToast } from '../../../../_components/ui';
import { saveQuote, sendQuote } from '../../../../flow-actions';

const money = (v: number | null) => (v ? (v / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '');

export function QuoteEditor({ lead, quote, now }: { lead: Lead; quote: Quote; now: string }) {
  const { run, pending, error } = useAction();
  const toast = useToast();
  const client = useIsClient();
  const [f, setF] = useState(() => ({ ...quote.data, items: quote.data.items.join('\n'), price: money(quote.data.price), monthly: money(quote.data.monthly), validDays: String(quote.data.validDays) }));
  const [opened, setOpened] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF((x) => ({ ...x, [k]: e.target.value })); setOpened(false); };
  const read = (x: typeof f): QuoteData => ({ ...x, items: x.items.split('\n'), price: parseIls(x.price), monthly: parseIls(x.monthly), validDays: Number(x.validDays) });
  const d = cleanQuote(read(f));
  const dirty = JSON.stringify(d) !== JSON.stringify(cleanQuote(quote.data));
  const bad = (v: string) => (v.trim() && !parseIls(v) ? 'סכום לא תקין' : null);
  const ready = !!d.price && !!d.title && !bad(f.monthly);

  const url = client ? `${window.location.origin}${BASE_PATH}/quote/${quote.token}` : '';
  const chat = client && lead.phone ? chatLink(lead.phone, quoteMessage(d, url), !window.matchMedia('(pointer: coarse)').matches) : null;
  /** The link works from this moment; the lead moves only after "נשלחה". */
  const publish = async () => { const r = await run(() => sendQuote(lead.id, d, false)); if (r.ok) setOpened(true); return r.ok; };

  return (
    <div className="qe">
      <div className="fl-head">
        <div>
          <Link className="qe__back" href={`/crm/leads?open=${lead.id}`}><ArrowRight size={18} aria-hidden /><bdi>{leadName(lead)}</bdi></Link>
          <h1>הצעת מחיר</h1>
          {quote.sentAt ? <p className="qe__state">נשלחה {relDay(quote.sentAt)} {time(quote.sentAt)}{quote.lastSeenAt ? `. נפתחה לאחרונה ${relDay(quote.lastSeenAt)} ${time(quote.lastSeenAt)}` : '. עוד לא נפתחה'}</p> : null}
        </div>
      </div>
      <div className="qe__two">
        <form className="qe__form cform" onSubmit={(e) => { e.preventDefault(); void run(() => saveQuote(lead.id, d), { ok: 'ההצעה נשמרה' }); }}>
          <div className="cgrid">
            <Field label="מחיר" error={bad(f.price)}>{(a) => <Input {...a} value={f.price} onChange={set('price')} inputMode="decimal" dir="ltr" maxLength={14} placeholder="₪" autoComplete="off" />}</Field>
            <Field label="תחזוקה בחודש" optional error={bad(f.monthly)}>{(a) => <Input {...a} value={f.monthly} onChange={set('monthly')} inputMode="decimal" dir="ltr" maxLength={14} placeholder="₪" autoComplete="off" />}</Field>
          </div>
          <fieldset className="opts"><legend>מה בונים?</legend>
            <div>{QUOTE_KINDS.map((k) => <button key={k.id} type="button" aria-pressed={f.kind === k.id} onClick={() => { const n = switchKind(cleanQuote(read(f)), k.id); setF((x) => ({ ...x, kind: n.kind, title: n.title, intro: n.intro, items: n.items.join('\n') })); setOpened(false); }}>{k.label}</button>)}</div>
          </fieldset>
          <div className="cgrid">
            <Field label="כותרת">{(a) => <Input {...a} value={f.title} onChange={set('title')} maxLength={120} />}</Field>
            <Field label="עבור מי">{(a) => <Input {...a} value={f.to} onChange={set('to')} maxLength={120} />}</Field>
          </div>
          <Field label="במשפט אחד">{(a) => <Textarea {...a} rows={3} value={f.intro} onChange={set('intro')} maxLength={1500} />}</Field>
          <Field label="מה כלול" hint="כל שורה היא סעיף">{(a) => <Textarea {...a} rows={8} value={f.items} onChange={set('items')} maxLength={6000} />}</Field>
          <div className="cgrid">
            <Field label="זמן עבודה" optional>{(a) => <Input {...a} value={f.time} onChange={set('time')} maxLength={200} placeholder="למשל: שלושה שבועות" />}</Field>
            <Field label="תשלום" optional>{(a) => <Input {...a} value={f.payment} onChange={set('payment')} maxLength={400} placeholder="למשל: חצי בהתחלה, חצי בסיום" />}</Field>
            <Field label="בתוקף, בימים">{(a) => <Input {...a} value={f.validDays} onChange={set('validDays')} inputMode="numeric" dir="ltr" maxLength={3} />}</Field>
          </div>
          <Field label="הערה ללקוח" optional>{(a) => <Textarea {...a} rows={3} value={f.note} onChange={set('note')} maxLength={1500} />}</Field>
          <Button type="submit" busy={pending} disabled={!dirty}>{dirty ? 'שמירת טיוטה' : 'נשמר'}</Button>
        </form>

        <aside className="qe__side">
          <div className="qe__go">
            {opened ? (
              <>
                <p>ההצעה מחכה בוואטסאפ. שלחת?</p>
                <Button variant="primary" size="big" busy={pending} onClick={async () => { const r = await run(() => sendQuote(lead.id, d, true), { ok: 'עבר ל״קיבלו הצעה״' }); if (r.ok) setOpened(false); }}><Check aria-hidden />נשלחה</Button>
                <Button size="big" disabled={pending} onClick={() => setOpened(false)}>עוד לא</Button>
              </>
            ) : ready ? (
              <>
                {chat ? <a className="qe__wa" href={chat} target="_blank" rel="noopener noreferrer" onClick={() => void publish()}><Send size={20} aria-hidden />{quote.sentAt ? 'לשלוח שוב בוואטסאפ' : 'לשלוח בוואטסאפ'}</a> : null}
                <Button size="big" busy={pending} onClick={async () => { if (await publish()) { try { await navigator.clipboard.writeText(url); toast('הקישור הועתק'); } catch { toast('ההעתקה לא הצליחה', 'err'); } } }}><Copy aria-hidden />להעתיק קישור</Button>
                {quote.publishedAt ? <a className="cb cb--line cb--big" href={`${BASE_PATH}/quote/${quote.token}`} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />לפתוח</a> : null}
              </>
            ) : <p>ההצעה מוכנה. נשאר לכתוב מחיר, ואז אפשר לשלוח.</p>}
            {error ? <p className="cf__err" role="alert">{error}</p> : null}
          </div>
          <div className="qe__paper" aria-label="כך הלקוח יראה את ההצעה"><QuoteSheet d={d} at={quote.sentAt ?? now} id={quote.token} /></div>
        </aside>
      </div>
    </div>
  );
}
