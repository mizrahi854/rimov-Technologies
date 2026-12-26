'use client';

import { Check, PenLine, Send } from 'lucide-react';
import { useState } from 'react';
import { CONSENT_TEXT } from '@/lib/crm/consent';
import { relDay, time } from '@/lib/crm/format';
import type { PortalTask } from '@/lib/crm/types';
import { portalCheck, portalComplete, portalDecide, portalRequest, portalSetName, portalSign } from '../actions';
import { Button, Field, Input, PasswordInput, Textarea, useAction } from '../../_components/ui';

export function TaskCard({ clientId, task }: { clientId: string; task: PortalTask }) {
  const { run, pending, error } = useAction();
  const [now] = useState(() => Date.now());
  const done = task.status === 'done';
  const missing = task.checklist.filter((c) => c.required && !c.checked).length;
  return (
    <article className="card card--pad stack" style={{ gap: 10 }}>
      <div className="between">
        <h3 className="h3">{task.title}</h3>
        {done ? <span className="bdg bdg--ok"><Check aria-hidden />הושלם</span> : task.dueAt ? <span className={`bdg ${Date.parse(task.dueAt) < now ? 'bdg--err' : 'bdg--line'}`}>עד {relDay(task.dueAt)}</span> : null}
      </div>
      {task.projectTitle ? <p className="small muted">{task.projectTitle}</p> : null}
      {task.description ? <p className="tl__note">{task.description}</p> : null}
      {task.checklist.length ? (
        <div className="stack" style={{ gap: 4 }} role="group" aria-label="מה צריך להעביר">
          {task.checklist.map((c) => (
            <label key={c.id} className="cc"><input type="checkbox" checked={c.checked} disabled={pending || done}
              onChange={(e) => run(() => portalCheck(clientId, task.id, c.id, e.target.checked))} />
              <span>{c.label}{c.required ? <span className="faint small"> · חובה</span> : null}</span></label>
          ))}
        </div>
      ) : null}
      {!done ? (
        <div className="row">
          <Button variant="primary" busy={pending} disabled={missing > 0} onClick={() => run(() => portalComplete(clientId, task.id), { ok: 'תודה! עדכנו את RIMOV' })}>
            <Check aria-hidden />סיימתי
          </Button>
          {missing ? <span className="small muted">נשארו {missing} פריטי חובה</span> : null}
        </div>
      ) : <p className="small muted">הושלם {relDay(task.completedAt)} {time(task.completedAt)}</p>}
      {error ? <p className="cf__err" role="alert">{error}</p> : null}
    </article>
  );
}

export function DecideBox({ clientId, id, version }: { clientId: string; id: string; version: number }) {
  const { run, pending, error } = useAction();
  const [changes, setChanges] = useState(false);
  const [reason, setReason] = useState('');
  return (
    <div className="stack">
      {!changes ? (
        <div className="row">
          <Button variant="lime" busy={pending} onClick={() => { if (confirm(`לאשר את טיוטה ${version}? נמשיך לעבוד לפיה.`)) void run(() => portalDecide(clientId, id, version, 'approved', null), { ok: 'הטיוטה אושרה' }); }}>
            <Check aria-hidden />אישור הטיוטה</Button>
          <Button variant="line" disabled={pending} onClick={() => setChanges(true)}><PenLine aria-hidden />בקשת תיקונים</Button>
        </div>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void run(() => portalDecide(clientId, id, version, 'changes', reason), { ok: 'בקשת התיקונים נשלחה' }); }}>
          <Field label="מה לתקן?" hint="כמה שיותר ספציפי — עמוד, אזור, מה לשנות">{(a) => <Textarea {...a} value={reason} onChange={(e) => setReason(e.target.value)} rows={4} required minLength={3} maxLength={2000} />}</Field>
          <div className="row"><Button variant="primary" type="submit" busy={pending} disabled={reason.trim().length < 3}>שליחה</Button><Button variant="ghost" onClick={() => setChanges(false)}>ביטול</Button></div>
        </form>
      )}
      {error ? <p className="cf__err" role="alert">{error}</p> : null}
    </div>
  );
}

/** Ask for a change at any time, not only on an open draft. */
export function RequestBox({ clientId, projectId }: { clientId: string; projectId: string }) {
  const { run, pending, error } = useAction();
  const [body, setBody] = useState('');
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void run(() => portalRequest(clientId, projectId, body), { ok: 'הבקשה נשלחה' }).then((r) => r.ok && setBody('')); }}>
      <Field label="מה לשנות?" hint="עמוד, אזור ומה תרצה שיהיה שם">{(a) => <Textarea {...a} value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={2000} />}</Field>
      <div><Button variant="dark" type="submit" busy={pending} disabled={body.trim().length < 3}><Send aria-hidden />שליחת הבקשה</Button></div>
      {error ? <p className="cf__err" role="alert">{error}</p> : null}
    </form>
  );
}

export function SignBox({ clientId, docId, signerName }: { clientId: string; docId: string; signerName: string }) {
  const { run, pending, error } = useAction();
  const [consent, setConsent] = useState(false);
  const [pw, setPw] = useState('');
  return (
    <form className="card card--pad stack noprint" onSubmit={(e) => { e.preventDefault(); void run(() => portalSign(clientId, docId, pw, consent), { ok: 'המסמך נחתם' }).then((r) => r.ok && setPw('')); }}>
      <h2 className="h3">חתימה</h2>
      <p className="small muted">חותם/ת: {signerName}. החתימה נרשמת על הגרסה שמוצגת למעלה בלבד, עם זמן שרת וטביעת hash של התוכן.</p>
      <label className="cc"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required /><span>{CONSENT_TEXT}</span></label>
      <Field label="הסיסמה שלך לפורטל" hint="אימות מחדש לפני חתימה">{(a) => <PasswordInput {...a} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required />}</Field>
      <div><Button variant="primary" type="submit" busy={pending} disabled={!consent || !pw}><PenLine aria-hidden />חתימה ואישור</Button></div>
      {error ? <p className="cf__err" role="alert">{error}</p> : null}
    </form>
  );
}

export function NameForm({ name }: { name: string }) {
  const { run, pending, error } = useAction();
  const [v, setV] = useState(name);
  return (
    <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); void run(() => portalSetName(v), { ok: 'השם עודכן' }); }}>
      <div style={{ flex: 1 }}><Field label="שם תצוגה" error={error}>{(a) => <Input {...a} value={v} onChange={(e) => setV(e.target.value)} maxLength={80} required autoComplete="name" />}</Field></div>
      <Button variant="line" type="submit" busy={pending} disabled={!v.trim() || v === name}>שמירה</Button>
    </form>
  );
}
