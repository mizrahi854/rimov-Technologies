'use client';

import { ArrowDown, ArrowUp, Copy, Lock, Plus, Save, Send, Trash2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { DOC_KIND, DOC_STATUS, dateTime } from '@/lib/crm/format';
import type { DocBlock, DocumentDetail } from '@/lib/crm/types';
import { cancelDocument, publishDocument, saveDocTemplate, saveDocument, supersedeDocument } from '../../../actions';
import { DocSheet } from '../../../_components/DocSheet';
import { PrintButton } from '../../../_components/PrintButton';
import { Alert, Button, Dialog, Field, Input, Tabs, Textarea, useAction } from '../../../_components/ui';

const VARS = ['client.name', 'contact.name', 'project.name', 'project.scope', 'project.price', 'project.due', 'site.url', 'retainer.monthly',
  'business.legal_name', 'business.signer_name', 'payment.amount', 'payment.date', 'charge.title'];
const TYPE_LABEL: Record<DocBlock['type'], string> = { heading: 'כותרת', paragraph: 'פסקה', list: 'רשימה', amounts: 'טבלת סכומים', signature: 'חתימות', notice: 'הבהרה' };
const VAR_LABEL: Record<string, string> = {
  'business.legal_name': 'שם משפטי של העסק (הגדרות)', 'business.signer_name': 'שם החותם מטעם העסק (הגדרות)', 'business.display_name': 'שם העסק',
  'client.name': 'שם הלקוח', 'project.name': 'שם הפרויקט', 'project.price': 'מחיר הפרויקט', 'site.url': 'כתובת האתר', 'retainer.monthly': 'סכום ריטיינר חודשי',
  'payment.amount': 'סכום התשלום', 'payment.date': 'תאריך התשלום', 'charge.title': 'שם החיוב',
};

export function DocEditor({ doc: d }: { doc: DocumentDetail }) {
  const router = useRouter();
  const draft = d.status === 'draft';
  const { run, pending } = useAction();
  const [view, setView] = useState<'edit' | 'preview'>(draft ? 'edit' : 'preview');
  const [title, setTitle] = useState(d.title);
  const [blocks, setBlocks] = useState<DocBlock[]>(d.version.blocks);
  const [dirty, setDirty] = useState(false);
  const [publish, setPublish] = useState(false);
  const [cancel, setCancel] = useState(false);
  const set = (i: number, patch: Partial<DocBlock>) => { setBlocks((b) => b.map((x, j) => (j === i ? { ...x, ...patch } : x))); setDirty(true); };
  const move = (i: number, dir: -1 | 1) => { setBlocks((b) => { const n = [...b]; const t = n[i + dir]; if (!t) return b; n[i + dir] = n[i]!; n[i] = t; return n; }); setDirty(true); };
  const save = () => run(() => saveDocument(d.id, d.revision, title, blocks), { ok: 'הטיוטה נשמרה', onOk: () => setDirty(false) });
  const sig = d.signature ? { signedAt: d.signature.signedAt, name: d.signature.signer.displayName ?? '', evidence: d.signature.evidenceSha256 } : null;

  return (
    <>
      <nav className="crumbs noprint"><Link href="/crm/documents">מסמכים</Link><span aria-hidden>/</span><Link href={`/crm/clients/${d.clientId}`}>{d.clientName}</Link></nav>
      <div className="page-head noprint" style={{ marginTop: 12 }}>
        <div className="page-head__text"><div className="row"><h1 className="h2">{d.title}</h1><span className="bdg">{DOC_STATUS[d.status]}</span>{d.number ? <span className="bdg bdg--line"><bdi dir="ltr">{d.number}</bdi></span> : null}</div>
          <p className="small muted">{DOC_KIND[d.kind]}{d.projectTitle ? ` · ${d.projectTitle}` : ''} · גרסה {d.version.version}{d.version.frozenAt ? ` · הוקפאה ${dateTime(d.version.frozenAt)}` : ''}</p></div>
        <div className="page-head__end">
          <PrintButton />
          {draft ? <>
            <Button variant="line" busy={pending} disabled={!dirty} onClick={save}><Save aria-hidden />שמירה</Button>
            <Button variant="primary" disabled={pending || dirty || !d.restrictions.canPublish || d.missing.length > 0} onClick={() => setPublish(true)}
              title={dirty ? 'קודם שמור' : undefined}><Send aria-hidden />שליחה בפורטל</Button>
          </> : d.status !== 'cancelled' ? <>
            <Button variant="line" busy={pending} onClick={async () => { const r = await run(() => supersedeDocument(d.id), { ok: 'נפתח מסמך מחליף' }); if (r.ok) router.push(`/crm/documents/${(r.data as { id: string }).id}`); }}><Copy aria-hidden />נוסח חדש</Button>
            <Button variant="danger" onClick={() => setCancel(true)}><XCircle aria-hidden />ביטול</Button>
          </> : null}
        </div>
      </div>

      <div className="stack noprint" style={{ marginBottom: 16 }}>
        {d.kind === 'payment_notice' ? <Alert kind="warn">אישור קבלת תשלום בלבד — לא קבלה ולא חשבונית מס. {d.restrictions.paymentNoticeEnabled ? 'השליחה הופעלה בהגדרות אחרי בדיקה מקצועית.' : 'שליחה ללקוח כבויה עד בדיקה מול רו״ח ורישום תיק (הגדרות ← פרטי העסק).'}</Alert> : null}
        {(d.kind === 'agreement' || d.kind === 'maintenance_annex') && !d.restrictions.signingEnabled ? <Alert kind="warn">אפשר לערוך ולהדפיס טיוטה. שליחה לחתימה כבויה עד שממלאים צד משפטי וחותם ומאשרים בדיקת נוסח (הגדרות ← פרטי העסק). סעיפים משפטיים מסומנים [נדרש לאישור מקצועי].</Alert> : null}
        {draft && d.missing.length ? <Alert kind="err">חסרים פרטים לפני שליחה: {d.missing.map((m) => VAR_LABEL[m] ?? m).join(' · ')}.{d.missing.some((m) => m.startsWith('business.')) ? <> <Link className="link" href="/crm/settings">להגדרות העסק</Link></> : null}</Alert> : null}
        {d.status === 'cancelled' ? <Alert kind="warn">המסמך בוטל: {d.cancelledReason}. המספר והראיות נשמרים.</Alert> : null}
        {d.signature ? <Alert kind="ok">נחתם ע״י {d.signature.signer.displayName} ({d.signature.signer.email}) · {dateTime(d.signature.signedAt)} · {d.signature.method} · {d.signature.device ?? ''}</Alert> : null}
        {d.recipients.length ? <p className="small muted">נמענים: {d.recipients.map((r) => `${r.contactName} (${r.purpose === 'signer' ? 'חותם' : 'קורא'}${r.firstViewedAt ? ` · נצפה ${dateTime(r.firstViewedAt)}` : ''})`).join(' · ')}</p> : null}
        {draft ? <Tabs label="מצב" value={view} onChange={setView} items={[{ value: 'edit', label: 'עריכה' }, { value: 'preview', label: 'תצוגה מקדימה' }]} /> : null}
      </div>

      {draft && view === 'edit' ? (
        <div className="split noprint">
          <div className="stack">
            <Field label="כותרת המסמך">{(a) => <Input {...a} value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} maxLength={160} />}</Field>
            {blocks.map((b, i) => (
              <div key={b.id + i} className="blk">
                <div className="blk__head">{TYPE_LABEL[b.type]}{b.type === 'notice' && d.kind === 'payment_notice' ? <Lock size={13} aria-label="נעול" /> : null}
                  <span className="end">
                    <Button size="sm" variant="ghost" icon disabled={i === 0} onClick={() => move(i, -1)} aria-label="הזזה למעלה"><ArrowUp aria-hidden /></Button>
                    <Button size="sm" variant="ghost" icon disabled={i === blocks.length - 1} onClick={() => move(i, 1)} aria-label="הזזה למטה"><ArrowDown aria-hidden /></Button>
                    <Button size="sm" variant="ghost" icon disabled={b.type === 'notice' && d.kind === 'payment_notice'} onClick={() => { setBlocks((x) => x.filter((_, j) => j !== i)); setDirty(true); }} aria-label="מחיקת מקטע"><Trash2 aria-hidden /></Button>
                  </span></div>
                <div className="blk__body">
                  {b.type !== 'notice' && b.type !== 'heading' ? <Input aria-label="כותרת המקטע" value={b.title ?? ''} onChange={(e) => set(i, { title: e.target.value })} placeholder="כותרת (רשות)" maxLength={120} /> : null}
                  {b.type === 'paragraph' || b.type === 'heading' || b.type === 'notice' ? (
                    <Textarea aria-label="טקסט" value={b.text ?? ''} onChange={(e) => set(i, { text: e.target.value })} rows={b.type === 'heading' ? 1 : 3} maxLength={6000}
                      disabled={b.type === 'notice' && d.kind === 'payment_notice'} />
                  ) : b.type === 'list' ? (
                    <Textarea aria-label="פריטים, שורה לכל פריט" value={(b.items ?? []).join('\n')} onChange={(e) => set(i, { items: e.target.value.split('\n') })} rows={4} />
                  ) : <p className="small muted">{b.type === 'amounts' ? 'מתמלא אוטומטית מהמחיר הסגור ומאבני הדרך של הפרויקט (או מהריטיינר).' : 'שמות הצדדים מתמלאים מפרטי העסק והלקוח.'}</p>}
                </div>
              </div>
            ))}
            <div className="row">
              {(['paragraph', 'list', 'heading', 'amounts', 'signature'] as const).map((t) => (
                <Button key={t} size="sm" variant="line" onClick={() => { setBlocks((x) => [...x, { id: `b${Date.now()}`, type: t, text: '', items: t === 'list' ? [''] : undefined }]); setDirty(true); }}><Plus aria-hidden />{TYPE_LABEL[t]}</Button>
              ))}
            </div>
            <div className="row">
              <Button variant="ghost" size="sm" disabled={pending} onClick={() => { if (confirm('לשמור את המבנה הזה כברירת המחדל למסמכים חדשים מסוג זה?')) void run(() => saveDocTemplate(d.kind, DOC_KIND[d.kind], blocks), { ok: 'נשמר כתבנית ברירת מחדל' }); }}>שמירה כתבנית ברירת מחדל</Button>
            </div>
          </div>
          <aside className="card card--pad stack" style={{ gap: 8 }}>
            <h2 className="h3">משתנים</h2>
            <p className="small muted">כתוב {'{{שם}}'} בתוך טקסט. הערכים נקראים מהמערכת בכל תצוגה, ונקפאים ברגע השליחה.</p>
            <div className="vars">{VARS.map((v) => <code key={v} title={String(d.data[v] ?? 'חסר')}>{`{{${v}}}`}</code>)}</div>
          </aside>
        </div>
      ) : (
        <DocSheet kind={d.kind} title={draft ? title : d.title} blocks={draft ? blocks : d.version.blocks} data={d.data} number={d.number} frozenAt={d.version.frozenAt} draft={draft}
          cancelled={d.status === 'cancelled' ? d.cancelledReason : null} sha256={d.version.htmlSha256} signature={sig} />
      )}

      {publish ? <PublishDialog doc={d} onClose={() => setPublish(false)} /> : null}
      {cancel ? <CancelDialog id={d.id} onClose={() => setCancel(false)} /> : null}
    </>
  );
}

function PublishDialog({ doc: d, onClose }: { doc: DocumentDetail; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [signer, setSigner] = useState<string>(d.needsSignature ? d.contacts.find((c) => c.canSign)?.membershipId ?? '' : '');
  const [readers, setReaders] = useState<string[]>([]);
  const eligible = d.kind === 'payment_notice' ? d.contacts.filter((c) => c.canFinance) : d.contacts;
  const recipients = [...(signer ? [{ membershipId: signer, purpose: 'signer' as const }] : []), ...readers.filter((r) => r !== signer).map((r) => ({ membershipId: r, purpose: 'reader' as const }))];
  return (
    <Dialog open onClose={onClose} title="שליחה בפורטל" footer={<><Button variant="primary" busy={pending} disabled={!recipients.length || (d.needsSignature && !signer)}
      onClick={async () => { const r = await run(() => publishDocument(d.id, d.revision, recipients), { ok: 'המסמך הוקפא ונשלח בפורטל' }); if (r.ok) onClose(); }}><Send aria-hidden />הקפאה ושליחה</Button>
      <Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="stack">
        <p className="small muted">השליחה מקפיאה את הגרסה, מקצה מספר רץ ושומרת טביעת sha256 של התוכן. שינוי אחרי שליחה = מסמך מחליף עם מספר חדש.</p>
        {!eligible.length ? <Alert kind="warn">לאף איש קשר של הלקוח אין חשבון פורטל פעיל{d.kind === 'payment_notice' ? ' עם הרשאת כספים' : ''}. שייך חשבון בהגדרות ← פורטל.</Alert> : null}
        {d.needsSignature ? (
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
            <legend className="cf__label" style={{ marginBottom: 6 }}>חותם (אחד)</legend>
            {eligible.filter((c) => c.canSign).map((c) => <label key={c.membershipId} className="cc"><input type="radio" name="signer" checked={signer === c.membershipId} onChange={() => setSigner(c.membershipId)} />{c.contactName} · <bdi dir="ltr">{c.email}</bdi></label>)}
            {!eligible.some((c) => c.canSign) ? <p className="small muted">אין איש קשר עם הרשאת חתימה.</p> : null}
          </fieldset>
        ) : null}
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
          <legend className="cf__label" style={{ marginBottom: 6 }}>{d.needsSignature ? 'קוראים נוספים' : 'נמענים'}</legend>
          {eligible.filter((c) => c.membershipId !== signer).map((c) => <label key={c.membershipId} className="cc"><input type="checkbox" checked={readers.includes(c.membershipId)}
            onChange={(e) => setReaders((r) => (e.target.checked ? [...r, c.membershipId] : r.filter((x) => x !== c.membershipId)))} />{c.contactName} · <bdi dir="ltr">{c.email}</bdi></label>)}
        </fieldset>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

function CancelDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [reason, setReason] = useState('');
  return (
    <Dialog open onClose={onClose} title="ביטול מסמך" footer={<><Button variant="danger" busy={pending} disabled={reason.trim().length < 2}
      onClick={async () => { const r = await run(() => cancelDocument(id, reason), { ok: 'המסמך בוטל' }); if (r.ok) onClose(); }}>ביטול המסמך</Button><Button variant="ghost" onClick={onClose}>חזרה</Button></>}>
      <div className="stack"><p className="small muted">המסמך, המספר והראיות נשמרים ומוצג ״בוטל״. במסמך חתום זה סימון תפעולי בלבד — ההשפעה החוזית [נדרש לאישור מקצועי].</p>
        <Field label="סיבה" error={error}>{(a) => <Input {...a} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />}</Field></div>
    </Dialog>
  );
}
