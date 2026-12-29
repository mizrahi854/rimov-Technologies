'use client';

import { Check, Copy, FileText, Mail, Pencil, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { BASE_PATH } from '@/config/base-path';
import { METHOD, dateShort, parseIls } from '@/lib/crm/format';
import { gmailScript, SCRIPT_SINCE } from '@/lib/crm/gmail-script';
import type { Expense, ExpenseKind, Expenses, Ledger } from '@/lib/crm/types';
import { addExpense, connectExpenses, saveExpense } from '../../actions';
import { Alert, Button, Dialog, Empty, Field, Input, Select, Tabs, useAction } from '../../_components/ui';

const money = (agorot: number, currency: string) => new Intl.NumberFormat('he-IL', { style: 'currency', currency, maximumFractionDigits: 2 }).format(agorot / 100);

const KINDS: { value: ExpenseKind; label: string; one: string }[] = [{ value: 'subscription', label: 'מנויים', one: 'מנוי' }, { value: 'domain', label: 'דומיינים ואחסון', one: 'דומיין' }, { value: 'other', label: 'שאר הקבלות', one: 'אחר' }];

export function ExpensesView({ data, ledger }: { data: Expenses; ledger: Ledger | null }) {
  const { run, pending } = useAction();
  const [edit, setEdit] = useState<Expense | 'new' | null>(null);
  const [connect, setConnect] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [kind, setKind] = useState<'all' | ExpenseKind>('all');
  const items = kind === 'all' ? data.items : data.items.filter((x) => x.category === kind);
  const waiting = items.filter((x) => x.status === 'pending');
  const approved = items.filter((x) => x.status === 'approved');
  const old = !!data.connectedAt && Date.parse(data.connectedAt) < Date.parse(SCRIPT_SINCE);
  const year = new Date().getFullYear();
  const shekels = approved.filter((x) => x.currency === 'ILS' && x.issuedOn.startsWith(String(year))).reduce((s, x) => s + (x.amountAgorot ?? 0), 0);

  const row = (x: Expense) => (
    <tr key={x.id}>
      <td>{x.vendor}{x.subject ? <span className="small muted"> · {x.subject}</span> : null}{kind === 'all' && x.category !== 'other' ? <> <span className="bdg bdg--line">{KINDS.find((k) => k.value === x.category)!.one}</span></> : null}</td>
      <td data-label="תאריך">{dateShort(x.issuedOn)}</td>
      <td className="n" data-label="סכום">{x.amountAgorot ? money(x.amountAgorot, x.currency) : <span className="bdg bdg--warn">חסר סכום</span>}</td>
      <td><div className="row">
        {x.files.map((f, i) => <a key={f.id} className="cb cb--ghost cb--sm" href={`${BASE_PATH}/api/crm/expenses/${f.id}`} target="_blank" rel="noopener" aria-label={f.name ?? 'קובץ'}><FileText aria-hidden />{x.files.length > 1 ? `קובץ ${i + 1}` : 'קובץ'}</a>)}
        <Button size="sm" variant="ghost" icon aria-label={`עריכת ${x.vendor}`} onClick={() => setEdit(x)}><Pencil aria-hidden /></Button>
        {x.status === 'pending' ? <>
          <Button size="sm" variant="line" disabled={pending} onClick={() => (x.amountAgorot ? run(() => saveExpense(x.id, { status: 'approved' }), { ok: 'נוסף להוצאות' }) : setEdit(x))}><Check aria-hidden />אישור</Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => saveExpense(x.id, { status: 'ignored' }), { ok: 'הוסר' })}><X aria-hidden />לא חשבונית</Button>
        </> : <Button size="sm" variant="ghost" disabled={pending} onBlur={() => setRemoving(null)} onClick={() => (removing === x.id ? run(() => saveExpense(x.id, { status: 'ignored' }), { ok: 'הוסר' }) : setRemoving(x.id))}><X aria-hidden />{removing === x.id ? 'להסיר?' : 'הסרה'}</Button>}
      </div></td>
    </tr>
  );
  const table = (items: Expense[]) => (
    <div className="tbl-wrap"><table className="tbl tbl--stack">
      <thead><tr><th>ספק</th><th>תאריך</th><th className="n">סכום</th><th><span className="sr">פעולות</span></th></tr></thead>
      <tbody>{items.map(row)}</tbody>
    </table></div>
  );

  return (
    <div className="stack">
      <div className="between">
        <p className="small muted">{data.lastSyncAt ? `Gmail מחובר · נמשך לאחרונה ב־${dateShort(data.lastSyncAt)}` : data.connectedAt ? 'החיבור נוצר, עוד לא הגיעה משיכה' : 'Gmail עוד לא מחובר'}{shekels ? ` · הוצאות השנה ${money(shekels, 'ILS')}` : ''}</p>
        <div className="row"><Button variant="line" onClick={() => setEdit('new')}><Plus aria-hidden />הוצאה ידנית</Button>
        <Button variant={data.lastSyncAt ? 'line' : 'primary'} onClick={() => setConnect(true)}><Mail aria-hidden />{data.connectedAt ? 'חיבור מחדש' : 'חיבור Gmail'}</Button></div>
      </div>
      {old ? <Alert kind="warn">החיבור הישן מביא רק מיילים עם קובץ מצורף. לוחצים ״חיבור מחדש״ פעם אחת, ומגיעות גם קבלות שכתובות בתוך המייל: דומיינים, מנויים וחנויות אפליקציות.</Alert> : null}
      <Tabs label="סוג ההוצאה" value={kind} onChange={setKind} items={[{ value: 'all', label: 'הכול', count: data.items.length || undefined }, ...KINDS.map((k) => ({ value: k.value, label: k.label, count: data.items.filter((x) => x.category === k.value).length || undefined }))]} />
      {waiting.length ? <section className="card" aria-label="ממתינות לאישור"><h2 className="h3" style={{ padding: '14px 16px 0' }}>ממתינות לאישור · {waiting.length}</h2>{table(waiting)}</section> : null}
      <section className="card" aria-label="הוצאות">
        {approved.length ? table(approved) : <Empty center title="אין עדיין הוצאות">קבלה מספק של העסק שיש בה מחיר נספרת כאן לבד.</Empty>}
      </section>
      {edit ? <EditDialog ledger={ledger} expense={edit === 'new' ? null : edit} onClose={() => setEdit(null)} /> : null}
      {connect ? <ConnectDialog connected={!!data.connectedAt} onClose={() => setConnect(false)} /> : null}
    </div>
  );
}

export function EditDialog({ expense: x, ledger, onClose }: { expense: Expense | null; ledger: Ledger | null; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [vendor, setVendor] = useState(x?.vendor ?? '');
  const [date, setDate] = useState(x?.issuedOn ?? new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState(x?.amountAgorot ? String(x.amountAgorot / 100) : '');
  const [currency, setCurrency] = useState<string>(x?.currency ?? 'ILS');
  const [category, setCategory] = useState<ExpenseKind>(x?.category ?? 'other');
  const [method, setMethod] = useState(x?.method ?? '');
  const [note, setNote] = useState(x?.note ?? '');
  const [client, setClient] = useState(x?.clientId ?? '');
  const [project, setProject] = useState(x?.projectId ?? '');
  const agorot = parseIls(amount);
  const data = { vendor, issuedOn: date, amountAgorot: agorot, currency, category, method, note, clientId: client, projectId: project };
  const save = () => run(() => (x ? saveExpense(x.id, { ...data, status: 'approved' }) : addExpense(data)), { ok: 'נשמר בהוצאות', onOk: onClose });
  return (
    <Dialog open onClose={onClose} title={x ? 'פרטי ההוצאה' : 'הוצאה ידנית'} footer={<Button variant="primary" busy={pending} disabled={!vendor.trim() || !date || !agorot} onClick={save}>שמירה ואישור</Button>}>
      <div className="stack">
        <Field label="ספק">{(a) => <Input {...a} value={vendor} onChange={(e) => setVendor(e.target.value)} maxLength={160} />}</Field>
        <Field label="תאריך">{(a) => <Input {...a} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label="סכום" hint={x?.hasFile ? 'כדאי לבדוק מול הקובץ' : undefined}>{(a) => <Input {...a} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
        <Field label="מטבע">{(a) => <Select {...a} value={currency} onChange={(e) => setCurrency(e.target.value)}><option value="ILS">שקל</option><option value="USD">דולר</option><option value="EUR">אירו</option></Select>}</Field>
        <Field label="סוג">{(a) => <Select {...a} value={category} onChange={(e) => setCategory(e.target.value as ExpenseKind)}>{KINDS.map((k) => <option key={k.value} value={k.value}>{k.one}</option>)}</Select>}</Field>
        <Field label="אמצעי תשלום" optional>{(a) => <Select {...a} value={method} onChange={(e) => setMethod(e.target.value)}><option value="">לא צוין</option>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
        {ledger ? <>
          <Field label="לקוח" optional>{(a) => <Select {...a} value={client} onChange={(e) => { setClient(e.target.value); setProject(''); }}><option value="">ללא</option>{ledger.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
          <Field label="פרויקט" optional>{(a) => <Select {...a} value={project} onChange={(e) => setProject(e.target.value)}><option value="">ללא</option>{ledger.projects.filter((p) => !client || p.clientId === client).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}</Field>
        </> : null}
        <Field label="הערות" optional>{(a) => <Input {...a} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />}</Field>
        {error ? <p className="small" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

function ConnectDialog({ connected, onClose }: { connected: boolean; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [script, setScript] = useState('');
  const [copied, setCopied] = useState(false);
  const create = () => run(connectExpenses, { refresh: false, onOk: (d) => setScript(gmailScript(`${location.origin}${BASE_PATH}/api/ingest/expenses`, d.token)) });
  return (
    <Dialog open onClose={onClose} title="חיבור Gmail" wide>
      <div className="stack">
        <ol className="stack" style={{ paddingInlineStart: 18, gap: 6 }}>
          <li>יוצרים כאן את הסקריפט ומעתיקים אותו.</li>
          <li>פותחים <a className="link" href="https://script.google.com/home/projects/create" target="_blank" rel="noopener noreferrer">פרויקט חדש ב-Google Apps Script</a>, מוחקים את מה שיש ומדביקים.</li>
          <li>שומרים, בוחרים למעלה <bdi dir="ltr">setup</bdi>, לוחצים ״הפעלה״ ומאשרים ל-Google.</li>
        </ol>
        <p className="small muted">הסקריפט רץ בתוך החשבון שלך, פעם בשעה. הוא מחפש מיילים של חשבוניות, קבלות ואישורי תשלום, ושולח ל-RIMOV את הקובץ. כשאין קובץ, המייל עצמו נשמר כ-PDF. בפעם הראשונה הוא עובר על שנה אחורה. הטקסט שלו כולל מפתח אישי, אז לא משתפים אותו.</p>
        {script ? <>
          <textarea className="ci" readOnly dir="ltr" rows={8} value={script} aria-label="הסקריפט" onFocus={(e) => e.target.select()} />
          <Button variant="primary" onClick={() => void navigator.clipboard.writeText(script).then(() => setCopied(true))}><Copy aria-hidden />{copied ? 'הועתק' : 'העתקה'}</Button>
        </> : <Button variant="primary" busy={pending} onClick={create}>יצירת הסקריפט</Button>}
        {connected && !script ? <p className="small muted">יצירה חדשה מבטלת את הסקריפט הקודם.</p> : null}
        {error ? <p className="small" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
