'use client';

import { Check, ClipboardList, Copy, FileSignature, Images, MessageCircle, Wallet } from 'lucide-react';
import Link from 'next/link';
import { ils, waLink } from '@/lib/crm/format';
import { reviewMessage, reviewUrl, type ProjectKit } from '@/lib/crm/flow';
import type { Charge, ProjectDetail } from '@/lib/crm/types';
import { siteFileUrl } from '@/lib/site/media-url';
import { reviewLink, reviewSent } from '../os-actions';
import { Button, useAction, useToast } from './ui';

export interface DoorAgreement { id: string; state: 'waiting' | 'completed' }

/** The four things every project needs, in order. Orange marks the next one. */
export function ProjectDoors({ project: p, kit, charges, agreement, onMoney }: { project: ProjectDetail; kit: ProjectKit; charges: Charge[]; agreement: DoorAgreement | null; onMoney: () => void }) {
  const live = charges.filter((c) => !c.cancelledAt);
  const total = live.reduce((s, c) => s + c.amountAgorot, 0);
  const paid = live.reduce((s, c) => s + c.paidAgorot, 0);
  const imgs = kit.mockups?.images ?? [];
  const closed = p.status === 'done' || p.status === 'cancelled';
  const done = [!!kit.brief?.answeredAt, agreement?.state === 'completed', imgs.length > 0, total > 0 && paid >= total];
  const started = [!!kit.brief?.sentAt, !!agreement, false, total > 0];
  const next = closed ? -1 : done.findIndex((d, i) => !d && !started[i]);
  const ok = (text: string, tone?: 'ok' | 'wait') => <span className="door__ok" data-tone={tone}>{tone === 'ok' ? <Check size={14} aria-hidden /> : null}{text}</span>;

  return (
    <section className="doors" aria-label="מה צריך בפרויקט">
      <Link className="door" data-next={next === 0} href={`/crm/projects/${p.id}/brief`}>
        <ClipboardList size={30} strokeWidth={1.6} aria-hidden />
        {kit.brief?.answeredAt ? ok('מולא', 'ok') : kit.brief?.sentAt ? ok('מחכים ללקוח', 'wait') : null}
        <span className="door__n">שאלון אפיון</span>
        <span className="door__s">{kit.brief?.answeredAt ? 'לקרוא את התשובות' : kit.brief?.sentAt ? 'נשלח, עוד לא מולא' : 'השאלות מוכנות, לשלוח ללקוח'}</span>
      </Link>
      <Link className="door" data-next={next === 1} href={agreement ? `/crm/agreements/${agreement.id}` : `/crm/agreements/new?project=${p.id}`}>
        <FileSignature size={30} strokeWidth={1.6} aria-hidden />
        {agreement ? ok(agreement.state === 'completed' ? 'נחתם' : 'מחכה לחתימה', agreement.state === 'completed' ? 'ok' : 'wait') : null}
        <span className="door__n">הסכם עבודה</span>
        <span className="door__s">{agreement ? 'לפתוח את ההסכם' : 'כבר מלא בפרטי הפרויקט'}</span>
      </Link>
      <Link className={`door${imgs.length ? ' door--img' : ''}`} data-next={next === 2} href={`/site/showcase?project=${p.id}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {imgs[0] ? <span className="door__imgs"><img src={siteFileUrl(imgs[0].src)} alt="" /></span> : <Images size={30} strokeWidth={1.6} aria-hidden />}
        {kit.mockups?.published ? ok('באתר', 'ok') : imgs.length ? ok(`${imgs.length} מוכנות`) : null}
        <span className="door__n">הדמיות</span>
        <span className="door__s">{imgs.length ? 'להחליף או להעלות לאתר' : 'מדביקים קישור והן נוצרות'}</span>
      </Link>
      <button type="button" className="door" data-kind="money" data-next={next === 3} onClick={onMoney}>
        <Wallet size={30} strokeWidth={1.6} aria-hidden />
        {total > 0 ? ok(paid >= total ? 'שולם' : live.some((c) => c.late) ? 'יש איחור' : 'פתוח', paid >= total ? 'ok' : live.some((c) => c.late) ? 'wait' : undefined) : null}
        <span className="door__n">{total > 0 ? <span className="num">{ils(paid)}</span> : 'כספים'}</span>
        <span className="door__s">{total > 0 ? <>שולם מתוך <span className="num">{ils(total)}</span></> : p.priceAgorot ? <>מחיר <span className="num">{ils(p.priceAgorot)}</span></> : 'מקדמה, תשלומים ויתרה'}</span>
      </button>
    </section>
  );
}

export function ReviewAsk({ project: p, kit }: { project: ProjectDetail; kit: ProjectKit }) {
  const { run, pending } = useAction();
  const toast = useToast();
  const r = kit.review;
  const c = p.contacts.find((x) => x.primary) ?? p.contacts[0] ?? null;
  if (r?.receivedAt) {
    return (
      <section className="review" data-done="true">
        <div><h2>״{r.quote}״</h2><p className="muted">{r.name}{r.role ? `, ${r.role}` : ''}{r.consent ? '' : ' · ביקש לא לפרסם'}</p></div>
        <Link className="cb cb--primary" href="/crm/reviews">לכל הביקורות</Link>
      </section>
    );
  }
  const token = async (channel: 'whatsapp' | 'link') => {
    const x = await run(() => reviewLink(p.clientId, p.id), { refresh: false });
    if (!x.ok) return null;
    void run(() => reviewSent(x.data.id, channel));
    return reviewUrl(x.data.token);
  };
  const send = async () => {
    const w = window.open('', '_blank');
    const url = await token('whatsapp');
    if (!url) { w?.close(); return; }
    const to = `${waLink(c?.phone ?? null) ?? 'https://wa.me/'}?text=${encodeURIComponent(reviewMessage(c?.name.split(' ')[0] ?? '', p.title, url))}`;
    if (w) w.location.href = to; else window.location.href = to;
  };
  return (
    <section className="review">
      <div><h2>{r?.askedAt ? 'ביקשת המלצה, עוד לא הגיעה' : 'סיימתם! זה הזמן לבקש המלצה'}</h2><p>ההודעה כתובה. הלקוח כותב כמה מילים בקישור, והביקורת נכנסת למסך הביקורות.</p></div>
      <div className="review__go">
        <Button variant="dark" size="big" busy={pending} onClick={send}><MessageCircle aria-hidden />{r?.askedAt ? 'לשלוח שוב' : 'שליחה בוואטסאפ'}</Button>
        <Button size="big" disabled={pending} onClick={async () => { const u = await token('link'); if (!u) return; try { await navigator.clipboard.writeText(u); toast('הקישור הועתק'); } catch { toast('ההעתקה נכשלה', 'err'); } }}><Copy aria-hidden />קישור</Button>
      </div>
    </section>
  );
}
