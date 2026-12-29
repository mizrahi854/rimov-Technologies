'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { METHOD, dateShort, ils, parseIls } from '@/lib/crm/format';
import { CATEGORIES, STATUSES, counted } from '@/lib/crm/money';
import type { Expense, IncomeCategory, IncomeStatus, Ledger, LedgerEntry } from '@/lib/crm/types';
import { saveExpense, saveIncome, tagCharge } from '../../actions';
import { Button, Dialog, Empty, Field, Input, Select, Textarea, useAction } from '../../_components/ui';
import { EditDialog } from './ExpensesView';

type Row = { key: string; date: string | null; title: string; who: string; category: string; method: string | null; status: string; agorot: number } & ({ entry: LedgerEntry; expense?: undefined } | { expense: Expense; entry?: undefined });

/** Every movement in one list: income in its three states and documented expenses. */
export function TransactionsView({ ledger, expenses, onCharge, onExpenses }: { ledger: Ledger; expenses: Expense[]; onCharge: (id: string) => void; onExpenses: () => void }) {
  const { run, pending } = useAction();
  const [show, setShow] = useState<'all' | IncomeStatus | 'out'>('all');
  const [q, setQ] = useState('');
  const [income, setIncome] = useState<LedgerEntry | 'new' | null>(null);
  const [expense, setExpense] = useState<Expense | 'new' | null>(null);
  const [sure, setSure] = useState<string | null>(null);
  const names = (clientId: string | null, projectId: string | null) => [ledger.clients.find((c) => c.id === clientId)?.name, ledger.projects.find((p) => p.id === projectId)?.name].filter(Boolean).join(' · ');

  const rows: Row[] = [
    ...ledger.entries.map((e): Row => ({ key: `${e.source}:${e.id}`, date: e.date, title: e.title, who: [e.clientName, e.projectTitle].filter(Boolean).join(' · '), category: CATEGORIES[e.category], method: e.method, status: STATUSES[e.status], agorot: e.amountAgorot, entry: e })),
    ...expenses.filter(counted).map((x): Row => ({ key: `out:${x.id}`, date: x.issuedOn, title: x.vendor, who: names(x.clientId, x.projectId), category: 'הוצאה', method: x.method, status: 'שולם', agorot: -x.amountAgorot!, expense: x })),
  ].sort((a, b) => (b.date ?? '9999').localeCompare(a.date ?? '9999'));
  const found = rows.filter((r) => (show === 'all' || (show === 'out' ? !!r.expense : r.entry?.status === show)) && `${r.title} ${r.who} ${r.category}`.toLowerCase().includes(q.trim().toLowerCase()));

  const remove = (r: Row) => {
    if (sure !== r.key) return setSure(r.key);
    void run(() => (r.expense ? saveExpense(r.expense.id, { status: 'ignored' }) : saveIncome(r.entry.id, { archived: true })), { ok: 'הוסר' });
  };

  return (
    <div className="stack">
      <div className="between">
        <div className="row">
          <Select aria-label="סינון" value={show} onChange={(e) => setShow(e.target.value as typeof show)} style={{ width: 'auto' }}>
            <option value="all">הכול</option><option value="received">התקבל</option><option value="agreed">סוכם, ממתין</option><option value="expected">צפוי</option><option value="out">הוצאות</option>
          </Select>
          <Input aria-label="חיפוש" type="search" placeholder="חיפוש" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="row">
          <Button variant="line" onClick={() => setExpense('new')}><Plus aria-hidden />הוצאה</Button>
          <Button variant="primary" onClick={() => setIncome('new')}><Plus aria-hidden />הכנסה</Button>
        </div>
      </div>
      <section className="card">
        {found.length ? <div className="tbl-wrap"><table className="tbl tbl--stack">
          <thead><tr><th>עסקה</th><th>תאריך</th><th>קטגוריה</th><th>אמצעי</th><th>מצב</th><th className="n">סכום</th><th><span className="sr">פעולות</span></th></tr></thead>
          <tbody>{found.map((r) => (
            <tr key={r.key}>
              <td>{r.title}{r.who ? <span className="small muted"> · {r.who}</span> : null}{r.entry?.note ?? r.expense?.note ? <span className="small muted"> · {r.entry?.note ?? r.expense?.note}</span> : null}</td>
              <td data-label="תאריך">{r.date ? dateShort(r.date) : <span className="bdg bdg--warn">להשלמה</span>}</td>
              <td data-label="קטגוריה">{r.category}</td>
              <td data-label="אמצעי">{r.method ? METHOD[r.method as keyof typeof METHOD] : '—'}</td>
              <td data-label="מצב"><span className={`bdg ${r.expense ? 'bdg--line' : r.entry.status === 'received' ? 'bdg--ok' : r.entry.status === 'agreed' ? 'bdg--warn' : 'bdg--line'}`}>{r.status}</span></td>
              <td className="n" data-label="סכום"><bdi dir="ltr">{r.agorot < 0 ? '−' : ''}{ils(Math.abs(r.agorot))}</bdi></td>
              <td><div className="row">
                <Button size="sm" variant="ghost" icon aria-label={`עריכת ${r.title}`} onClick={() => (r.expense ? setExpense(r.expense) : setIncome(r.entry))}><Pencil aria-hidden /></Button>
                {r.expense || r.entry.source === 'manual'
                  ? <Button size="sm" variant="ghost" icon={sure !== r.key} disabled={pending} aria-label={`מחיקת ${r.title}`} onBlur={() => setSure(null)} onClick={() => remove(r)}>{sure === r.key ? 'למחוק?' : <Trash2 aria-hidden />}</Button>
                  : <Button size="sm" variant="ghost" onClick={() => onCharge(r.entry.chargeId!)}>לחיוב</Button>}
              </div></td>
            </tr>))}</tbody>
        </table></div> : <Empty center title="אין עסקאות להצגה">מוסיפים הכנסה או הוצאה בכפתורים למעלה.</Empty>}
      </section>
      <p className="small muted">תשלום על חיוב רשום ב״לחיוב״, לא כהכנסה נוספת, כדי שלא ייספר פעמיים. קבלות מהמייל שממתינות לאישור נמצאות ב<button type="button" className="link" onClick={onExpenses}>הוצאות</button>.</p>
      {income ? (income !== 'new' && income.source !== 'manual'
        ? <TagDialog ledger={ledger} entry={income} onClose={() => setIncome(null)} />
        : <IncomeDialog ledger={ledger} entry={income === 'new' ? null : income} onClose={() => setIncome(null)} />) : null}
      {expense ? <EditDialog ledger={ledger} expense={expense === 'new' ? null : expense} onClose={() => setExpense(null)} /> : null}
    </div>
  );
}

function CategorySelect({ value, onChange }: { value: IncomeCategory; onChange: (v: IncomeCategory) => void }) {
  return <Field label="קטגוריה">{(a) => <Select {...a} value={value} onChange={(e) => onChange(e.target.value as IncomeCategory)}>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>;
}

function IncomeDialog({ ledger, entry: x, onClose }: { ledger: Ledger; entry: LedgerEntry | null; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [title, setTitle] = useState(x?.title ?? '');
  const [amount, setAmount] = useState(x ? String(x.amountAgorot / 100) : '');
  const [date, setDate] = useState(x ? x.date ?? '' : ledger.today);
  const [status, setStatus] = useState<IncomeStatus>(x?.status ?? 'received');
  const [category, setCategory] = useState<IncomeCategory>(x?.category ?? 'site');
  const [method, setMethod] = useState(x?.method ?? '');
  const [note, setNote] = useState(x?.note ?? '');
  const [client, setClient] = useState(x?.clientId ?? '');
  const [project, setProject] = useState(x?.projectId ?? '');
  const agorot = parseIls(amount);
  const save = () => run(() => saveIncome(x?.id ?? null, { title, amountAgorot: agorot, date, status, category, method, note, clientId: client, projectId: project }), { ok: 'נשמר', onOk: onClose });
  return (
    <Dialog open onClose={onClose} title={x ? 'עריכת הכנסה' : 'הכנסה חדשה'} footer={<><Button variant="primary" busy={pending} disabled={!title.trim() || !agorot} onClick={save}>שמירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="cform">
        <Field label="עבור">{(a) => <Input {...a} value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />}</Field>
        <div className="cgrid">
          <Field label="סכום" error={amount && !agorot ? 'סכום לא תקין' : null}>{(a) => <Input {...a} dir="ltr" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
          <Field label="תאריך" optional>{(a) => <Input {...a} dir="ltr" type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
          <Field label="מצב">{(a) => <Select {...a} value={status} onChange={(e) => setStatus(e.target.value as IncomeStatus)}><option value="expected">צפוי, עוד לא סוכם</option><option value="agreed">סוכם, ממתין לתשלום</option><option value="received">התקבל בפועל</option></Select>}</Field>
          <CategorySelect value={category} onChange={setCategory} />
          <Field label="אמצעי תשלום" optional>{(a) => <Select {...a} value={method} onChange={(e) => setMethod(e.target.value)}><option value="">לא צוין</option>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
          <Field label="לקוח" optional>{(a) => <Select {...a} value={client} onChange={(e) => { setClient(e.target.value); setProject(''); }}><option value="">ללא</option>{ledger.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
          <Field label="פרויקט" optional className="wide">{(a) => <Select {...a} value={project} onChange={(e) => setProject(e.target.value)}><option value="">ללא</option>{ledger.projects.filter((p) => !client || p.clientId === client).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}</Field>
        </div>
        <Field label="הערות" optional>{(a) => <Textarea {...a} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

/** A payment or a charge: the money itself is locked, what it is counted as is not. */
function TagDialog({ ledger, entry: x, onClose }: { ledger: Ledger; entry: LedgerEntry; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [category, setCategory] = useState<IncomeCategory>(x.category);
  const [project, setProject] = useState(x.projectId ?? '');
  return (
    <Dialog open onClose={onClose} title={x.title} footer={<><Button variant="primary" busy={pending} onClick={() => run(() => tagCharge(x.chargeId!, category, project || null), { ok: 'עודכן', onOk: onClose })}>שמירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="cform">
        <p className="small muted">{x.clientName} · {ils(x.amountAgorot)} · את הסכום והתשלום מתקנים במסך החיוב.</p>
        <CategorySelect value={category} onChange={setCategory} />
        <Field label="פרויקט" optional>{(a) => <Select {...a} value={project} onChange={(e) => setProject(e.target.value)}><option value="">ללא</option>{ledger.projects.filter((p) => p.clientId === x.clientId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}</Field>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
