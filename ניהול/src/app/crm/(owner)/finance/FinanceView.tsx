'use client';

import { FileText, Plus, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { METHOD, dateShort, ils, parseIls, toLocalInput, fromLocalInput } from '@/lib/crm/format';
import type { Charge, Expenses, Finance } from '@/lib/crm/types';
import { cancelCharge, createDocument, newOperationKey, recordPayment, reversePayment, saveCharge, saveRetainer } from '../../actions';
import { ExpensesView } from './ExpensesView';
import { Button, Dialog, Empty, Field, Input, Select, Tabs, Textarea, useAction } from '../../_components/ui';

type Opt = { id: string; name: string };
const MONTHS = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];

export function FinanceView({ fin, expenses, clients, sites, clientFilter, focus }: { fin: Finance; expenses: Expenses | null; clients: Opt[]; sites: { id: string; name: string; clientId: string }[]; clientFilter: string | null; focus: string | null }) {
  const router = useRouter();
  const [tab, setTab] = useState<'open' | 'all' | 'retainers' | 'report' | 'expenses'>('open');
  const [pay, setPay] = useState<Charge | null>(focus ? fin.charges.find((c) => c.id === focus) ?? null : null);
  const [newCharge, setNewCharge] = useState(false);
  const [retainer, setRetainer] = useState(false);
  const list = useMemo(() => fin.charges.filter((c) => (!clientFilter || c.clientId === clientFilter) && (tab === 'all' || (c.status !== 'paid' && c.status !== 'cancelled'))), [fin, clientFilter, tab]);
  const yearTotal = fin.months.reduce((s, m) => s + m.receivedAgorot, 0);
  const max = Math.max(1, ...fin.months.map((m) => m.receivedAgorot));
  const monthMap = new Map(fin.months.map((m) => [m.month, m.receivedAgorot]));

  return (
    <>
      <div className="kpis" style={{ marginBottom: 16 }}>
        <div className="kpi"><b className="num">{ils(fin.openAgorot)}</b><span>פתוח לגבייה</span></div>
        <div className={`kpi${fin.lateAgorot ? ' kpi--alert' : ''}`}><b className="num">{ils(fin.lateAgorot)}</b><span>באיחור</span></div>
        <div className="kpi"><b className="num">{ils(yearTotal)}</b><span>התקבל ב־{fin.year}</span></div>
        <div className="kpi"><b>{fin.retainers.filter((r) => r.state === 'active').length}</b><span>ריטיינרים פעילים</span></div>
      </div>
      <div className="between" style={{ marginBottom: 16 }}>
        <Tabs label="תצוגת כספים" value={tab} onChange={setTab} items={[{ value: 'open', label: 'פתוחים' }, ...(expenses ? [{ value: 'expenses' as const, label: 'הוצאות', count: expenses.items.filter((x) => x.status === 'pending').length || undefined }] : []), { value: 'all', label: 'כל החיובים' }, { value: 'retainers', label: 'ריטיינרים' }, { value: 'report', label: 'דוח חודשי' }]} />
        {tab === 'expenses' ? null : <div className="row">
          {clientFilter ? <Link className="cb cb--ghost cb--sm" href="/crm/finance">כל הלקוחות</Link> : null}
          <Button variant="line" onClick={() => setRetainer(true)} disabled={!clients.length}><Plus aria-hidden />ריטיינר</Button>
          <Button variant="primary" onClick={() => setNewCharge(true)} disabled={!clients.length}><Plus aria-hidden />חיוב</Button>
        </div>}
      </div>

      {tab === 'open' || tab === 'all' ? (
        <section className="card">
          {list.length ? <div className="tbl-wrap"><table className="tbl tbl--stack">
            <thead><tr><th>חיוב</th><th>לקוח</th><th>מועד</th><th className="n">סכום</th><th className="n">יתרה</th><th>מצב</th><th><span className="sr">פעולות</span></th></tr></thead>
            <tbody>{list.map((c) => (
              <tr key={c.id}>
                <td>{c.title}{c.projectTitle ? <span className="small muted"> · {c.projectTitle}</span> : null}</td>
                <td data-label="לקוח"><Link className="link" href={`/crm/clients/${c.clientId}`}>{c.clientName}</Link></td>
                <td data-label="מועד">{dateShort(c.dueOn)}</td>
                <td className="n" data-label="סכום">{ils(c.amountAgorot)}</td>
                <td className="n" data-label="יתרה">{ils(c.balanceAgorot)}</td>
                <td><span className={`bdg ${c.status === 'paid' ? 'bdg--ok' : c.status === 'cancelled' ? 'bdg--line' : c.late ? 'bdg--err' : 'bdg--warn'}`}>
                  {c.status === 'paid' ? 'שולם' : c.status === 'cancelled' ? 'בוטל' : c.late ? 'באיחור' : c.status === 'partial' ? 'חלקי' : 'פתוח'}</span></td>
                <td><Button size="sm" variant={c.status === 'paid' || c.status === 'cancelled' ? 'ghost' : 'line'} onClick={() => setPay(c)}>{c.status === 'paid' || c.status === 'cancelled' ? 'פרטים' : 'רישום תשלום'}</Button></td>
              </tr>))}</tbody>
          </table></div> : <Empty center title={tab === 'open' ? 'אין חיובים פתוחים' : 'אין חיובים'}>אבני דרך נוצרות מתוך פרויקט; חיובי ריטיינר נוצרים אוטומטית כל חודש.</Empty>}
        </section>
      ) : null}

      {tab === 'retainers' ? (
        <section className="card">
          {fin.retainers.length ? <div className="list">{fin.retainers.map((r) => (
            <div key={r.id} className="li"><span className="li__main"><span className="li__title">{r.name} · {r.clientName}</span>
              <span className="li__sub">חיוב ביום {r.billingDay} בחודש · מ־{dateShort(r.startsOn)}{r.endsOn ? ` עד ${dateShort(r.endsOn)}` : ''}{r.publishedAt ? ' · מוצג בפורטל' : ''}</span></span>
              <span className="li__end"><span className="num">{ils(r.monthlyAgorot)}</span><RetainerState id={r.id} state={r.state} published={!!r.publishedAt} /></span></div>))}</div>
            : <Empty center title="אין ריטיינרים">ריטיינר יוצר שורת חיוב אחת לכל חודש. יום 29–31 נצמד ליום האחרון בחודש קצר.</Empty>}
        </section>
      ) : null}

      {tab === 'report' ? (
        <section className="card card--pad stack">
          <div className="between"><h2 className="h3">התקבל בפועל לפי חודש · {fin.year}</h2>
            <div className="row"><Button size="sm" variant="ghost" onClick={() => router.push(`/crm/finance?year=${fin.year - 1}`)}>{fin.year - 1}</Button>
              <Button size="sm" variant="ghost" onClick={() => router.push(`/crm/finance?year=${fin.year + 1}`)}>{fin.year + 1}</Button></div></div>
          <p className="small muted">תקבולים פחות היפוכים, לפי תאריך הקבלה בשעון ישראל.</p>
          <div role="table" aria-label="הכנסות לפי חודש" className="stack" style={{ gap: 6 }}>
            {MONTHS.map((m, i) => {
              const key = `${fin.year}-${String(i + 1).padStart(2, '0')}`;
              const v = monthMap.get(key) ?? 0;
              return (
                <div key={key} role="row" style={{ display: 'grid', gridTemplateColumns: '48px 1fr 110px', gap: 12, alignItems: 'center' }}>
                  <span role="cell" className="small muted">{m}</span>
                  <span role="cell" className="progress" style={{ height: 10 }}><i style={{ width: `${(v / max) * 100}%`, background: v ? 'var(--c-ink)' : 'transparent' }} /></span>
                  <span role="cell" className="num small" style={{ textAlign: 'end' }}>{ils(v)}</span>
                </div>);
            })}
          </div>
          <p className="small"><b>סה״כ:</b> <span className="num">{ils(yearTotal)}</span></p>
        </section>
      ) : null}

      {tab === 'expenses' && expenses ? <ExpensesView data={expenses} /> : null}

      {pay ? <PaymentDialog charge={fin.charges.find((c) => c.id === pay.id) ?? pay} onClose={() => setPay(null)} /> : null}
      {newCharge ? <ChargeDialog clients={clients} clientId={clientFilter} onClose={() => setNewCharge(false)} /> : null}
      {retainer ? <RetainerDialog clients={clients} sites={sites} onClose={() => setRetainer(false)} /> : null}
    </>
  );
}

function RetainerState({ id, state, published }: { id: string; state: string; published: boolean }) {
  const { run, pending } = useAction();
  return (
    <span className="row">
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => saveRetainer(id, { published: !published }), { ok: published ? 'הוסתר מהפורטל' : 'מוצג בפורטל' })}>{published ? 'הסתר' : 'הצג ללקוח'}</Button>
      <Select aria-label="מצב ריטיינר" value={state} disabled={pending} style={{ height: 32, width: 'auto' }} onChange={(e) => run(() => saveRetainer(id, { state: e.target.value }), { ok: 'עודכן' })}>
        <option value="active">פעיל</option><option value="paused">מושהה</option><option value="ended">הסתיים</option></Select>
    </span>
  );
}

function PaymentDialog({ charge: c, onClose }: { charge: Charge; onClose: () => void }) {
  const router = useRouter();
  const { run, pending, error } = useAction();
  const [amount, setAmount] = useState(c.balanceAgorot > 0 ? String(c.balanceAgorot / 100) : '');
  const [at, setAt] = useState(toLocalInput(new Date().toISOString()));
  const [method, setMethod] = useState('transfer');
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [reverse, setReverse] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const ag = parseIls(amount);
  const open = c.status !== 'paid' && c.status !== 'cancelled';
  return (
    <Dialog open onClose={onClose} title={`${c.title} · ${c.clientName}`} wide>
      <div className="stack">
        <p className="small">סכום <span className="num">{ils(c.amountAgorot)}</span> · שולם <span className="num">{ils(c.paidAgorot)}</span> · יתרה <span className="num">{ils(c.balanceAgorot)}</span> · מועד {dateShort(c.dueOn)}</p>
        {c.payments.length ? <div className="card"><div className="list">{c.payments.map((p) => (
          <div key={p.id} className="li"><span className="li__main"><span className="li__title">{p.kind === 'receipt' ? 'התקבל' : 'היפוך'} · <span className="num">{ils(p.amountAgorot)}</span></span>
            <span className="li__sub">{dateShort(p.at)} · {METHOD[p.method]}{p.reference ? <> · אסמכתה <bdi dir="ltr">{p.reference}</bdi></> : ''}{p.note ? ` · ${p.note}` : ''}{p.reversed ? ' · בוטל בהיפוך' : ''}</span></span>
            {p.kind === 'receipt' && !p.reversed ? <span className="row">
              {p.noticeId ? <Link className="cb cb--ghost cb--sm" href={`/crm/documents/${p.noticeId}`}><FileText aria-hidden />אישור</Link>
                : <Button size="sm" variant="ghost" disabled={pending} onClick={async () => { const r = await run(() => createDocument({ kind: 'payment_notice', clientId: c.clientId, paymentEventId: p.id }), { ok: 'נפתחה טיוטת אישור' }); if (r.ok) router.push(`/crm/documents/${(r.data as { id: string }).id}`); }}>
                  <FileText aria-hidden />טיוטת אישור</Button>}
              <Button size="sm" variant="ghost" onClick={() => setReverse(p.id)}><Undo2 aria-hidden />היפוך</Button></span> : null}
          </div>))}</div></div> : null}

        {reverse ? (
          <div className="card card--pad stack">
            <Field label="סיבת ההיפוך" hint="תקבול רשום נעול; תיקון נעשה ברישום היפוך מקושר">{(a) => <Input {...a} value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} maxLength={300} />}</Field>
            <div className="row"><Button variant="danger" busy={pending} disabled={reverseReason.trim().length < 2}
              onClick={async () => { const k = await newOperationKey(); const r = await run(() => reversePayment(reverse, reverseReason, k), { ok: 'התשלום בוטל בהיפוך' }); if (r.ok) { setReverse(null); setReverseReason(''); } }}>היפוך התשלום</Button>
              <Button variant="ghost" onClick={() => setReverse(null)}>ביטול</Button></div>
          </div>
        ) : null}

        {open ? (
          <form className="card card--pad cform" onSubmit={async (e) => {
            e.preventDefault(); if (!ag) return;
            const key = await newOperationKey();
            const r = await run(() => recordPayment(c.id, ag, fromLocalInput(at)!, method, ref || null, note || null, key), { ok: 'התשלום נרשם' });
            if (r.ok) onClose();
          }}>
            <h3 className="h3">רישום כסף שהתקבל</h3>
            <div className="cgrid">
              <Field label="סכום" error={amount && !ag ? 'סכום לא תקין' : ag && ag > c.balanceAgorot ? 'גבוה מהיתרה' : null}>{(a) => <Input {...a} value={amount} onChange={(e) => setAmount(e.target.value)} dir="ltr" inputMode="decimal" required />}</Field>
              <Field label="מתי התקבל">{(a) => <Input {...a} type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} dir="ltr" required />}</Field>
              <Field label="אמצעי">{(a) => <Select {...a} value={method} onChange={(e) => setMethod(e.target.value)}>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
              <Field label="אסמכתה" optional>{(a) => <Input {...a} value={ref} onChange={(e) => setRef(e.target.value)} dir="ltr" maxLength={80} />}</Field>
              <Field label="הערה" optional className="wide">{(a) => <Input {...a} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />}</Field>
            </div>
            <div className="cform__actions"><Button variant="primary" type="submit" busy={pending} disabled={!ag || ag > c.balanceAgorot}>רישום תשלום</Button></div>
          </form>
        ) : null}

        {open && c.paidAgorot === 0 ? (
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}><Field label="ביטול החיוב" optional>{(a) => <Input {...a} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="סיבה" maxLength={300} />}</Field></div>
            <Button variant="danger" disabled={pending || cancelReason.trim().length < 2} onClick={async () => { const r = await run(() => cancelCharge(c.id, cancelReason), { ok: 'החיוב בוטל' }); if (r.ok) onClose(); }}>ביטול חיוב</Button>
          </div>
        ) : null}
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
        <p className="small faint">״טיוטת אישור״ פותחת אישור קבלת תשלום כטיוטה בלבד. שליחה ללקוח כבויה עד בדיקה מקצועית ורישום תיק, והמערכת לא מנפיקה קבלה או חשבונית מס.</p>
      </div>
    </Dialog>
  );
}

function ChargeDialog({ clients, clientId, onClose }: { clients: Opt[]; clientId: string | null; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [client, setClient] = useState(clientId ?? clients[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [due, setDue] = useState('');
  const [published, setPublished] = useState(false);
  const ag = parseIls(amount);
  return (
    <Dialog open onClose={onClose} title="חיוב חדש" footer={<><Button variant="primary" busy={pending} disabled={!client || !title.trim() || !ag || !due}
      onClick={async () => { const r = await run(() => saveCharge({ clientId: client, title, amountAgorot: ag, dueOn: due, published }), { ok: 'החיוב נוסף' }); if (r.ok) onClose(); }}>הוספה</Button>
      <Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="cform">
        <Field label="לקוח">{(a) => <Select {...a} value={client} onChange={(e) => setClient(e.target.value)}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
        <Field label="עבור">{(a) => <Input {...a} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />}</Field>
        <div className="cgrid">
          <Field label="סכום" error={amount && !ag ? 'סכום לא תקין' : null}>{(a) => <Input {...a} value={amount} onChange={(e) => setAmount(e.target.value)} dir="ltr" inputMode="decimal" />}</Field>
          <Field label="מועד תשלום">{(a) => <Input {...a} type="date" value={due} onChange={(e) => setDue(e.target.value)} dir="ltr" />}</Field>
        </div>
        <label className="cc"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />להציג בפורטל למי שיש לו הרשאת כספים</label>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

function RetainerDialog({ clients, sites, onClose }: { clients: Opt[]; sites: { id: string; name: string; clientId: string }[]; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [client, setClient] = useState(clients[0]?.id ?? '');
  const [site, setSite] = useState('');
  const [name, setName] = useState('תחזוקה חודשית');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('1');
  const [start, setStart] = useState(new Date().toISOString().slice(0, 10));
  const [scope, setScope] = useState('');
  const ag = parseIls(amount);
  return (
    <Dialog open onClose={onClose} title="ריטיינר חודשי" footer={<><Button variant="primary" busy={pending} disabled={!client || !ag || !name.trim()}
      onClick={async () => { const r = await run(() => saveRetainer(null, { clientId: client, siteId: site || null, name, monthlyAgorot: ag, billingDay: Number(day), startsOn: start, scope }), { ok: 'הריטיינר נוסף' }); if (r.ok) onClose(); }}>הוספה</Button>
      <Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="cform">
        <div className="cgrid">
          <Field label="לקוח">{(a) => <Select {...a} value={client} onChange={(e) => { setClient(e.target.value); setSite(''); }}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
          <Field label="אתר" optional>{(a) => <Select {...a} value={site} onChange={(e) => setSite(e.target.value)}><option value="">ללא</option>{sites.filter((s) => s.clientId === client).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>}</Field>
          <Field label="שם">{(a) => <Input {...a} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />}</Field>
          <Field label="לחודש" error={amount && !ag ? 'סכום לא תקין' : null}>{(a) => <Input {...a} value={amount} onChange={(e) => setAmount(e.target.value)} dir="ltr" inputMode="decimal" />}</Field>
          <Field label="יום חיוב בחודש">{(a) => <Input {...a} type="number" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} dir="ltr" />}</Field>
          <Field label="החל מ">{(a) => <Input {...a} type="date" value={start} onChange={(e) => setStart(e.target.value)} dir="ltr" />}</Field>
        </div>
        <Field label="מה כלול" optional>{(a) => <Textarea {...a} value={scope} onChange={(e) => setScope(e.target.value)} rows={3} maxLength={4000} />}</Field>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
