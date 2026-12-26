'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CLIENT_STATUS, PROJECT_KIND, fromLocalInput, parseIls, toLocalInput } from '@/lib/crm/format';
import type { Client, Contact, ProjectKind, Task } from '@/lib/crm/types';
import { archiveContact, createProject, saveClient, saveContact, saveReminder, saveTask } from '../actions';
import { Button, Dialog, Field, Input, Select, Textarea, useAction } from './ui';

/* ── Client ── */
export function ClientDialog({ open, onClose, client }: { open: boolean; onClose: () => void; client?: Client }) {
  const router = useRouter();
  const { run, pending, error } = useAction();
  const [name, setName] = useState(client?.name ?? '');
  const [status, setStatus] = useState(client?.status ?? 'active');
  const [industry, setIndustry] = useState(client?.industry ?? '');
  const [source, setSource] = useState(client?.source ?? '');
  const [legalId, setLegalId] = useState(client?.legalId ?? '');
  const [address, setAddress] = useState(client?.address ?? '');
  const [tags, setTags] = useState((client?.tags ?? []).join(', '));
  const [notes, setNotes] = useState(client?.notes ?? '');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const data = { name, status, industry, source, legalId, address, notes, tags: tags.split(',').map((t) => t.trim()).filter(Boolean) };
    const r = await run(() => saveClient(client?.id ?? null, client?.revision ?? null, data), { ok: client ? 'נשמר' : 'הלקוח נוסף' });
    if (r.ok && !client) {
      const id = (r.data as { id: string }).id;
      if (contactName.trim() || phone.trim() || email.trim()) {
        await run(() => saveContact(id, null, { name: contactName.trim() || name, phone, email, primary: true }), { refresh: false });
      }
      onClose();
      router.push(`/crm/clients/${id}`);
    } else if (r.ok) onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} title={client ? 'עריכת לקוח' : 'לקוח חדש'}
      footer={<><Button variant="primary" type="submit" form="client-form" busy={pending}>{client ? 'שמירה' : 'הוספת לקוח'}</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <form id="client-form" className="cform" onSubmit={submit}>
        <div className="cgrid">
          <Field label="שם העסק" className="wide">{(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoComplete="organization" />}</Field>
          <Field label="סטטוס">{(a) => <Select {...a} value={status} onChange={(e) => setStatus(e.target.value as Client['status'])}>
            {Object.entries(CLIENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
          <Field label="תחום" optional>{(a) => <Input {...a} value={industry} onChange={(e) => setIndustry(e.target.value)} maxLength={80} />}</Field>
          {!client ? <>
            <Field label="איש קשר ראשי" optional>{(a) => <Input {...a} value={contactName} onChange={(e) => setContactName(e.target.value)} maxLength={120} autoComplete="name" />}</Field>
            <Field label="טלפון" optional>{(a) => <Input {...a} value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" inputMode="tel" autoComplete="tel" placeholder="050-0000000" />}</Field>
            <Field label="אימייל" optional className="wide">{(a) => <Input {...a} value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" type="email" autoComplete="email" />}</Field>
          </> : null}
          <Field label="מקור הגעה" optional>{(a) => <Input {...a} value={source} onChange={(e) => setSource(e.target.value)} maxLength={80} placeholder="המלצה, אינסטגרם…" />}</Field>
          <Field label="ח.פ / ע.מ / ת.ז" optional>{(a) => <Input {...a} value={legalId} onChange={(e) => setLegalId(e.target.value)} dir="ltr" inputMode="numeric" maxLength={20} />}</Field>
          <Field label="כתובת" optional className="wide">{(a) => <Input {...a} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={200} autoComplete="street-address" />}</Field>
          <Field label="תגיות" optional hint="מופרדות בפסיק" className="wide">{(a) => <Input {...a} value={tags} onChange={(e) => setTags(e.target.value)} />}</Field>
          <Field label="הערות" optional className="wide">{(a) => <Textarea {...a} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} rows={3} />}</Field>
        </div>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </form>
    </Dialog>
  );
}

export function NewClientButton({ autoOpen }: { autoOpen?: boolean }) {
  const [open, setOpen] = useState(!!autoOpen);
  const router = useRouter();
  return <>
    <Button variant="primary" onClick={() => setOpen(true)}><Plus aria-hidden />לקוח חדש</Button>
    <ClientDialog open={open} onClose={() => { setOpen(false); if (autoOpen) router.replace('/crm/clients'); }} />
  </>;
}

/* ── Contact ── */
export function ContactDialog({ open, onClose, clientId, contact }: { open: boolean; onClose: () => void; clientId: string; contact?: Contact }) {
  const { run, pending, error } = useAction();
  const [name, setName] = useState(contact?.name ?? '');
  const [phone, setPhone] = useState(contact?.phoneDisplay ?? '');
  const [email, setEmail] = useState(contact?.email ?? '');
  const [role, setRole] = useState(contact?.roleTitle ?? '');
  const [primary, setPrimary] = useState(contact?.primary ?? false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await run(() => saveContact(clientId, contact?.id ?? null, { name, phone, email, roleTitle: role, primary }), { ok: 'איש הקשר נשמר' });
    if (r.ok) onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} title={contact ? 'עריכת איש קשר' : 'איש קשר חדש'}
      footer={<><Button variant="primary" type="submit" form="contact-form" busy={pending}>שמירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button>
        {contact ? <Button variant="danger" style={{ marginInlineStart: 'auto' }} disabled={pending} onClick={async () => {
          if (!confirm(`להסיר את ${contact.name}? ההיסטוריה נשמרת.`)) return;
          const r = await run(() => archiveContact(contact.id), { ok: 'איש הקשר הוסר' });
          if (r.ok) onClose();
        }}>הסרה</Button> : null}</>}>
      <form id="contact-form" className="cform" onSubmit={submit}>
        <div className="cgrid">
          <Field label="שם">{(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoComplete="name" />}</Field>
          <Field label="תפקיד" optional>{(a) => <Input {...a} value={role} onChange={(e) => setRole(e.target.value)} maxLength={80} />}</Field>
          <Field label="טלפון" optional hint="ישראלי או בינלאומי">{(a) => <Input {...a} value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" inputMode="tel" autoComplete="tel" />}</Field>
          <Field label="אימייל" optional>{(a) => <Input {...a} value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" type="email" autoComplete="email" />}</Field>
        </div>
        <label className="cc"><input type="checkbox" checked={primary} onChange={(e) => setPrimary(e.target.checked)} />איש קשר ראשי</label>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </form>
    </Dialog>
  );
}

/* ── Project ── */
export function ProjectDialog({ open, onClose, clients, clientId }: { open: boolean; onClose: () => void; clients?: { id: string; name: string }[]; clientId?: string }) {
  const router = useRouter();
  const { run, pending, error } = useAction();
  const [client, setClient] = useState(clientId ?? clients?.[0]?.id ?? '');
  const [kind, setKind] = useState<ProjectKind>('brand');
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [due, setDue] = useState('');
  const [scope, setScope] = useState('');
  const priceAg = price ? parseIls(price) : null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (price && priceAg === null) return;
    const r = await run(() => createProject(client, kind, title || PROJECT_KIND[kind], priceAg, due || null, scope || null), { ok: 'הפרויקט נפתח מהתבנית' });
    if (r.ok) { onClose(); router.push(`/crm/projects/${(r.data as { id: string }).id}`); }
  };
  return (
    <Dialog open={open} onClose={onClose} title="פרויקט חדש"
      footer={<><Button variant="primary" type="submit" form="project-form" busy={pending} disabled={!client}>פתיחת פרויקט</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <form id="project-form" className="cform" onSubmit={submit}>
        <div className="cgrid">
          {clients ? <Field label="לקוח" className="wide">{(a) => <Select {...a} value={client} onChange={(e) => setClient(e.target.value)} required>
            {clients.length ? null : <option value="">אין לקוחות עדיין</option>}
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field> : null}
          <Field label="סוג" hint="השלבים מועתקים מהתבנית העדכנית">{(a) => <Select {...a} value={kind} onChange={(e) => setKind(e.target.value as ProjectKind)}>
            {Object.entries(PROJECT_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
          <Field label="שם הפרויקט">{(a) => <Input {...a} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={PROJECT_KIND[kind]} maxLength={120} />}</Field>
          <Field label="מחיר סגור" optional error={price && priceAg === null ? 'סכום לא תקין' : null}>{(a) => <Input {...a} value={price} onChange={(e) => setPrice(e.target.value)} dir="ltr" inputMode="decimal" placeholder="₪" />}</Field>
          <Field label="דדליין" optional>{(a) => <Input {...a} type="date" value={due} onChange={(e) => setDue(e.target.value)} dir="ltr" />}</Field>
          <Field label="היקף" optional className="wide" hint="ממלא את ״מטרת הפרויקט״ בהצעת המחיר ובהסכם">{(a) => <Textarea {...a} value={scope} onChange={(e) => setScope(e.target.value)} rows={3} maxLength={8000} />}</Field>
        </div>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </form>
    </Dialog>
  );
}

export function NewProjectButton({ clients, clientId, variant = 'primary', size }: { clients?: { id: string; name: string }[]; clientId?: string; variant?: 'primary' | 'line' | 'dark'; size?: 'big' }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button variant={variant} size={size} onClick={() => setOpen(true)}><Plus aria-hidden />פרויקט חדש</Button>
    <ProjectDialog open={open} onClose={() => setOpen(false)} clients={clients} clientId={clientId} />
  </>;
}

/* ── Task ── */
type Ctx = { clientId?: string | null; projectId?: string | null; siteId?: string | null; contacts?: Contact[]; clients?: { id: string; name: string }[] };
export function TaskDialog({ open, onClose, task, ctx }: { open: boolean; onClose: () => void; task?: Task; ctx: Ctx }) {
  const { run, pending, error } = useAction();
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [due, setDue] = useState(toLocalInput(task?.dueAt));
  const [clientId, setClientId] = useState(task?.clientId ?? ctx.clientId ?? '');
  const [assignee, setAssignee] = useState(task?.assigneeContactId ?? '');
  const [items, setItems] = useState<{ id?: string; label: string; required: boolean }[]>(task?.checklist.map((c) => ({ id: c.id, label: c.label, required: c.required })) ?? []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      title, description, dueAt: due ? fromLocalInput(due) : '', clientId: clientId || null, projectId: task?.projectId ?? ctx.projectId ?? null,
      siteId: task?.siteId ?? ctx.siteId ?? null, stageId: task?.stageId ?? null, assigneeContactId: assignee || null,
      checklist: items.filter((i) => i.label.trim()),
    };
    const r = await run(() => saveTask(task?.id ?? null, task?.revision ?? null, data), { ok: task ? 'המשימה נשמרה' : 'המשימה נוספה' });
    if (r.ok) onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} title={task ? 'עריכת משימה' : 'משימה חדשה'}
      footer={<><Button variant="primary" type="submit" form="task-form" busy={pending}>שמירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <form id="task-form" className="cform" onSubmit={submit}>
        <Field label="מה צריך לעשות">{(a) => <Input {...a} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={160} />}</Field>
        <div className="cgrid">
          <Field label="מועד" optional>{(a) => <Input {...a} type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} dir="ltr" />}</Field>
          {ctx.clients && !ctx.projectId ? <Field label="לקוח" optional>{(a) => <Select {...a} value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">משימה חופשית</option>{ctx.clients!.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field> : null}
          {ctx.contacts?.length ? <Field label="מחכה ללקוח?" optional hint="משימה לאיש קשר מופיעה אצלו בפורטל">{(a) => <Select {...a} value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">משימה פנימית שלי</option>{ctx.contacts!.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field> : null}
        </div>
        <Field label="פירוט" optional>{(a) => <Textarea {...a} value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={4000} />}</Field>
        <div className="stack" style={{ gap: 8 }}>
          <span className="cf__label">צ׳קליסט</span>
          {items.map((it, i) => (
            <div key={i} className="row" style={{ flexWrap: 'nowrap' }}>
              <Input aria-label={`פריט ${i + 1}`} value={it.label} onChange={(e) => setItems((l) => l.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} maxLength={200} />
              <label className="cc" style={{ whiteSpace: 'nowrap', alignItems: 'center' }}><input type="checkbox" checked={it.required}
                onChange={(e) => setItems((l) => l.map((x, j) => (j === i ? { ...x, required: e.target.checked } : x)))} />חובה</label>
              <Button type="button" variant="ghost" size="sm" onClick={() => setItems((l) => l.filter((_, j) => j !== i))} aria-label="הסר פריט">הסר</Button>
            </div>
          ))}
          <Button type="button" variant="line" size="sm" onClick={() => setItems((l) => [...l, { label: '', required: false }])}><Plus aria-hidden />פריט</Button>
        </div>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </form>
    </Dialog>
  );
}

export function NewTaskButton({ ctx, variant = 'line', label = 'משימה' }: { ctx: Ctx; variant?: 'primary' | 'line'; label?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button variant={variant} onClick={() => setOpen(true)}><Plus aria-hidden />{label}</Button>
    {open ? <TaskDialog open onClose={() => setOpen(false)} ctx={ctx} /> : null}
  </>;
}

/* ── Reminder ── */
const at = (days: number, hour: number) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return toLocalInput(d.toISOString()); };
const QUICK = [
  ['בעוד שעה', () => toLocalInput(new Date(Date.now() + 3_600_000).toISOString())],
  ['היום בערב', () => at(0, 19)],
  ['מחר בבוקר', () => at(1, 9)],
  ['בעוד שבוע', () => at(7, 9)],
] as const;

/** A note to myself: what, on which day, at what time. The phone rings then. */
export function ReminderDialog({ open, onClose, clientId, projectId, clients }: { open: boolean; onClose: () => void; clientId?: string; projectId?: string; clients?: { id: string; name: string }[] }) {
  const { run, pending, error } = useAction();
  const [label, setLabel] = useState('');
  const [client, setClient] = useState(clientId ?? '');
  const [due, setDue] = useState(() => at(1, 9));
  const [past, setPast] = useState(false);
  const [day = '', hour = ''] = due.split('T');
  const pick = (v: string) => { setDue(v); setPast(false); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const dueAt = fromLocalInput(due);
    if (dueAt && Date.parse(dueAt) <= Date.now()) return setPast(true);
    const r = await run(() => saveReminder({ label, kind: 'other', dueAt, clientId: client || null, projectId: projectId ?? null }), { ok: 'התזכורת נקבעה' });
    if (r.ok) onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} title="תזכורת לעצמי"
      footer={<><Button variant="primary" type="submit" form="rem-form" busy={pending}>להזכיר לי</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <form id="rem-form" className="cform" onSubmit={submit}>
        <Field label="מה להזכיר">{(a) => <Input {...a} value={label} onChange={(e) => setLabel(e.target.value)} required maxLength={200} placeholder="להתקשר לגבי התוכן" />}</Field>
        <fieldset className="opts"><legend className="sr">מתי, בקיצור</legend>
          <div>{QUICK.map(([name, value]) => <button key={name} type="button" aria-pressed={due === value()} onClick={() => pick(value())}>{name}</button>)}</div>
        </fieldset>
        <div className="cgrid">
          <Field label="באיזה יום">{(a) => <Input {...a} type="date" value={day} onChange={(e) => pick(`${e.target.value}T${hour}`)} required dir="ltr" />}</Field>
          <Field label="באיזו שעה">{(a) => <Input {...a} type="time" value={hour} onChange={(e) => pick(`${day}T${e.target.value}`)} required dir="ltr" />}</Field>
          {clients && !clientId ? <Field label="לקוח" optional className="wide">{(a) => <Select {...a} value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="">בלי שיוך</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field> : null}
        </div>
        {past ? <p className="cf__err" role="alert">הזמן הזה כבר עבר</p> : error ? <p className="cf__err" role="alert">{error}</p> : null}
      </form>
    </Dialog>
  );
}
