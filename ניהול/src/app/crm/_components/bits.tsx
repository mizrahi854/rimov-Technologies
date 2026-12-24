'use client';

import { AlarmClock, Check, Mail, MessageCircle, Phone, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { waLink } from '@/lib/crm/format';
import { addTimeline, reminderAct, setTaskStatus } from '../actions';
import { Button, useAction } from './ui';

/** Circle checkbox for a task. Done needs the required checklist (the server enforces it). */
export function TaskCheck({ id, done, title }: { id: string; done: boolean; title: string }) {
  const { run, pending } = useAction();
  return (
    <Button variant={done ? 'primary' : 'line'} size="sm" icon busy={pending} aria-pressed={done}
      aria-label={done ? `החזר לפתוחה: ${title}` : `סמן כבוצעה: ${title}`}
      onClick={() => run(() => setTaskStatus(id, done ? 'open' : 'done'), { ok: done ? 'המשימה נפתחה מחדש' : 'סומן כבוצע' })}>
      {done ? <RotateCcw aria-hidden /> : <Check aria-hidden />}
    </Button>
  );
}

export function ReminderButtons({ id }: { id: string }) {
  const { run, pending } = useAction();
  const tomorrow = () => {
    const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0);
    return d.toISOString();
  };
  return (
    <span className="row">
      <Button size="sm" variant="line" busy={pending} onClick={() => run(() => reminderAct(id, 'done'), { ok: 'בוצע' })}><Check aria-hidden />בוצע</Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => reminderAct(id, 'snooze', tomorrow()), { ok: 'נדחה למחר 09:00' })}>
        <AlarmClock aria-hidden />מחר
      </Button>
    </span>
  );
}

/** The round "done" circle of the day list, for a task or a reminder. */
export function DoneCircle({ id, kind, title }: { id: string; kind: 'task' | 'reminder'; title: string }) {
  const { run, pending } = useAction();
  return (
    <button type="button" className="done" disabled={pending} aria-label={`בוצע: ${title}`}
      onClick={() => (kind === 'task' ? run(() => setTaskStatus(id, 'done'), { ok: 'בוצע' }) : run(() => reminderAct(id, 'done'), { ok: 'בוצע' }))}><Check size={17} strokeWidth={2.4} aria-hidden /></button>
  );
}

/**
 * WhatsApp / call / mail. Opening the link is logged separately from a call summary (PRD C02):
 * the mark says "פתחתי חיוג", the summary is what was agreed.
 */
export function ContactActions({ clientId, phone, email, name, compact }: { clientId: string; phone: string | null; email: string | null; name: string; compact?: boolean }) {
  const { run } = useAction();
  const mark = (kind: 'call_opened' | 'whatsapp_opened' | 'email_opened') => { void run(() => addTimeline(clientId, kind, name), { refresh: false }); };
  const wa = waLink(phone);
  return (
    <span className="row">
      {wa ? <a className={`cb cb--line${compact ? ' cb--sm' : ''}`} href={wa} target="_blank" rel="noopener noreferrer" onClick={() => mark('whatsapp_opened')}>
        <MessageCircle aria-hidden />וואטסאפ</a> : null}
      {phone ? <a className={`cb cb--line${compact ? ' cb--sm' : ''}`} href={`tel:${phone}`} onClick={() => mark('call_opened')}><Phone aria-hidden />חיוג</a> : null}
      {email ? <a className={`cb cb--line${compact ? ' cb--sm' : ''}`} href={`mailto:${email}`} onClick={() => mark('email_opened')}><Mail aria-hidden />מייל</a> : null}
    </span>
  );
}

export function Collapsible({ title, children, defaultOpen = false }: { title: React.ReactNode; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="card">
      <button type="button" className="card__head" style={{ width: '100%', background: 'none', border: 0, borderBottom: open ? '1px solid var(--c-line)' : 0, font: 'inherit', cursor: 'pointer', textAlign: 'start' }}
        aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {title}<span className="end faint small">{open ? 'הסתר' : 'הצג'}</span>
      </button>
      {open ? <div className="card__body">{children}</div> : null}
    </section>
  );
}
