'use client';

import { Ban, KeyRound, Link2, Mail, Trash2, Unlink } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { CopyPortalLink } from '../../_components/CopyPortalLink';
import { PROJECT_KIND, dateTime, relDay } from '@/lib/crm/format';
import type { Business, PortalAccount, Template } from '@/lib/crm/types';
import { accountAct, linkAccount, rotateMonitorToken, saveBusiness, saveTemplate, sendAccountReset, unlinkMembership } from '../../actions';
import { Alert, Button, Dialog, Empty, Field, Input, Select, Tabs, Textarea, useAction } from '../../_components/ui';

type Tab = 'business' | 'portal' | 'templates' | 'monitor' | 'audit';
type ContactOpt = { id: string; name: string; email: string | null; clientId: string; clientName: string };
const STATE: Record<PortalAccount['state'], string> = { unverified: 'טרם אימת מייל', pending: 'ממתין לאישור', active: 'פעיל', blocked: 'חסום', deleted: 'נמחק' };

export function SettingsView({ initialTab, business, accounts, contacts, templates, audit, tokenSetAt }: {
  initialTab?: string; business: Business; accounts: PortalAccount[]; contacts: ContactOpt[]; templates: Template[];
  audit: { at: string; kind: string; action: string; target: string; clientName: string | null }[]; tokenSetAt: string | null;
}) {
  const [tab, setTab] = useState<Tab>((['business', 'portal', 'templates', 'monitor', 'audit'] as Tab[]).includes(initialTab as Tab) ? (initialTab as Tab) : 'business');
  const pending = accounts.filter((a) => a.state === 'pending').length;
  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <Tabs<Tab> label="הגדרות" value={tab} onChange={setTab} items={[
          { value: 'business', label: 'פרטי העסק' }, { value: 'portal', label: 'פורטל לקוחות', count: pending || undefined },
          { value: 'templates', label: 'תבניות שלבים' }, { value: 'monitor', label: 'ניטור' }, { value: 'audit', label: 'יומן ביקורת' },
        ]} />
      </div>
      {tab === 'business' ? <BusinessForm b={business} /> : null}
      {tab === 'portal' ? <PortalAccounts accounts={accounts} contacts={contacts} /> : null}
      {tab === 'templates' ? <Templates templates={templates} /> : null}
      {tab === 'monitor' ? <Monitor setAt={tokenSetAt} /> : null}
      {tab === 'audit' ? (
        <section className="card">{audit.length ? <div className="list">{audit.map((e, i) => (
          <div key={i} className="li"><span className="li__main"><span className="li__title latin" style={{ fontSize: 14 }}>{e.action}</span>
            <span className="li__sub">{dateTime(e.at)} · {e.kind === 'portal' ? 'לקוח בפורטל' : e.kind === 'owner' ? 'בעלים' : e.kind}{e.clientName ? ` · ${e.clientName}` : ''}</span></span></div>))}</div>
          : <Empty title="אין אירועים" />}<p className="small faint" style={{ padding: '12px 24px' }}>ביומן אין תוכן מסמכים, סיסמאות או גוף בקשות.</p></section>
      ) : null}
    </>
  );
}

function BusinessForm({ b }: { b: Business }) {
  const { run, pending, error } = useAction();
  const [f, setF] = useState({ displayName: b.displayName, legalName: b.legalName ?? '', legalId: b.legalId ?? '', signerName: b.signerName ?? '', signerTitle: b.signerTitle ?? '',
    address: b.address ?? '', email: b.email ?? '', phone: b.phone ?? '', website: b.website ?? '', registrationStatus: b.registrationStatus });
  const [signing, setSigning] = useState(b.signingEnabled);
  const [notice, setNotice] = useState(b.paymentNoticeEnabled);
  const [note, setNote] = useState('');
  const turningOn = (signing && !b.signingEnabled) || (notice && !b.paymentNoticeEnabled);
  const up = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void run(() => saveBusiness({ ...f, signingEnabled: signing, paymentNoticeEnabled: notice, reviewedNote: note }), { ok: 'פרטי העסק נשמרו' }); }}>
      <section className="card card--pad cform">
        <h2 className="h3">פרטי העסק במסמכים</h2>
        <p className="small muted">נשמרים פעם אחת וממלאים את כל התבניות. שום ערך לא מומצא: שדה ריק נשאר ריק ומסומן ״חסר״ במסמך.</p>
        <div className="cgrid">
          <Field label="שם תצוגה">{(a) => <Input {...a} value={f.displayName} onChange={up('displayName')} maxLength={120} />}</Field>
          <Field label="מעמד רישום">{(a) => <Select {...a} value={f.registrationStatus} onChange={up('registrationStatus')}>
            <option value="none">אין תיק עסקי פתוח</option><option value="osek_patur">עוסק פטור</option><option value="osek_murshe">עוסק מורשה</option><option value="company">חברה</option></Select>}</Field>
          <Field label="שם משפטי (הצד להסכם)" optional>{(a) => <Input {...a} value={f.legalName} onChange={up('legalName')} maxLength={120} />}</Field>
          <Field label="מספר מזהה (ת.ז / ע.מ / ח.פ)" optional>{(a) => <Input {...a} value={f.legalId} onChange={up('legalId')} dir="ltr" maxLength={20} />}</Field>
          <Field label="שם החותם" optional>{(a) => <Input {...a} value={f.signerName} onChange={up('signerName')} maxLength={120} />}</Field>
          <Field label="תפקיד החותם" optional>{(a) => <Input {...a} value={f.signerTitle} onChange={up('signerTitle')} maxLength={80} />}</Field>
          <Field label="אימייל" optional>{(a) => <Input {...a} value={f.email} onChange={up('email')} dir="ltr" type="email" />}</Field>
          <Field label="טלפון" optional>{(a) => <Input {...a} value={f.phone} onChange={up('phone')} dir="ltr" inputMode="tel" />}</Field>
          <Field label="כתובת" optional>{(a) => <Input {...a} value={f.address} onChange={up('address')} maxLength={200} />}</Field>
          <Field label="אתר" optional>{(a) => <Input {...a} value={f.website} onChange={up('website')} dir="ltr" placeholder="https://rimov-technologies.com" />}</Field>
        </div>
      </section>

      <section className="card card--pad cform">
        <h2 className="h3">הגבלות מקצועיות</h2>
        <Alert kind="warn">לפי מה שמסרת אין כרגע תיק עסקי פתוח. לכן המערכת לא מנפיקה קבלות או חשבוניות מס בשום מצב, ושליחת אישורי תשלום וחוזים לחתימה כבויה עד שתאשר בדיקה מקצועית. מה מותר לך להוציא, ומה עושים לגבי כסף שכבר התקבל — [נדרש לאישור מקצועי: רו״ח / יועץ מס].</Alert>
        <label className="cc"><input type="checkbox" checked={signing} onChange={(e) => setSigning(e.target.checked)} />
          <span>הפעלת שליחת הסכמים ונספחים לחתימה בפורטל<br /><span className="small muted">דורש שם משפטי ושם חותם. בדיקת הנוסח, הסמכות וזמן השמירה — מול עו״ד.</span></span></label>
        <label className="cc"><input type="checkbox" checked={notice} onChange={(e) => setNotice(e.target.checked)} disabled={f.registrationStatus === 'none' && !b.paymentNoticeEnabled} />
          <span>הפעלת שליחת ״אישור קבלת תשלום״ ללקוח<br /><span className="small muted">{f.registrationStatus === 'none' ? 'זמין רק אחרי רישום תיק. ' : ''}גם אז זה לא קבלה. קבלה רשמית תופק בעתיד דרך ספק מאושר (Morning / iCount).</span></span></label>
        {turningOn ? <Field label="מי בדק ומתי" hint="נרשם ביומן הביקורת">{(a) => <Textarea {...a} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="נבדק מול רו״ח … בתאריך …" />}</Field> : null}
        {b.reviewedAt ? <p className="small muted">אישור אחרון: {dateTime(b.reviewedAt)}{b.reviewedNote ? ` · ${b.reviewedNote}` : ''}</p> : null}
        <div className="row"><span className="bdg bdg--line">הנפקת מסמכי מס: כבויה</span></div>
      </section>
      {error ? <p className="cf__err" role="alert">{error}</p> : null}
      <div><Button variant="primary" type="submit" busy={pending}>שמירת פרטי העסק</Button></div>
    </form>
  );
}

function PortalAccounts({ accounts, contacts }: { accounts: PortalAccount[]; contacts: ContactOpt[] }) {
  const { run, pending } = useAction();
  const [link, setLink] = useState<PortalAccount | null>(null);
  return (
    <div className="stack">
      <section className="card card--pad stack" style={{ gap: 6 }}>
        <div className="between"><p><b>שולחים ללקוח את הקישור, הוא נרשם, ואתה מאשר כאן.</b></p><CopyPortalLink size="sm" /></div>
        <p className="small">המייל של הנרשמים לא נבדק, אז ודא מול הלקוח שהוא זה שנרשם לפני שאתה מאשר.</p>
        <p className="small muted">איפוס סיסמה שולח קישור; אתה לא רואה ולא בוחר סיסמה. מחיקה מנתקת את הכניסה ומשאירה את הלקוח, ההיסטוריה והחתימות. רישום מחדש באותו מייל דורש שיוך מחדש.</p>
      </section>
      <section className="card">
        {accounts.length ? <div className="list">{accounts.map((a) => (
          <div key={a.id} className="li" style={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <span className="li__main">
              <span className="li__title">{a.displayName} · <bdi dir="ltr">{a.email}</bdi></span>
              <span className="li__sub">נרשם {relDay(a.createdAt)}</span>
              {a.memberships.map((m) => (
                <span key={m.id} className="small" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
                  <b>{m.clientName}</b> · {m.contactName} · {[m.canFinance && 'כספים', m.canApprove && 'אישור עיצוב', m.canSign && 'חתימה'].filter(Boolean).join(', ') || 'צפייה'}
                  <Button size="sm" variant="ghost" onClick={() => setLink(a)}>הרשאות</Button>
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => { if (confirm(`לנתק את ${a.email} מ${m.clientName}?`)) void run(() => unlinkMembership(m.id), { ok: 'השיוך בוטל' }); }}><Unlink aria-hidden />ניתוק</Button>
                </span>))}
              {a.state === 'pending' && a.suggestions.length ? <span className="small muted">התאמה אפשרית לפי מייל: {a.suggestions.map((s) => `${s.contactName} (${s.clientName})`).join(', ')}</span> : null}
            </span>
            <span className="row">
              <span className={`bdg ${a.state === 'active' ? 'bdg--ok' : a.state === 'pending' ? 'bdg--ink' : a.state === 'blocked' ? 'bdg--err' : 'bdg--line'}`}>{STATE[a.state]}</span>
              {a.state !== 'unverified' && a.state !== 'blocked' ? <Button size="sm" variant={a.state === 'pending' ? 'primary' : 'line'} onClick={() => setLink(a)}><Link2 aria-hidden />{a.state === 'pending' ? 'אישור' : 'שיוך'}</Button> : null}
              {a.hasLogin ? <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => sendAccountReset(a.id), { ok: 'נשלח קישור לאיפוס סיסמה', refresh: false })}><Mail aria-hidden />איפוס</Button> : null}
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => accountAct(a.id, a.state === 'blocked' ? 'unblock' : 'block'), { ok: a.state === 'blocked' ? 'החסימה הוסרה' : 'החשבון נחסם' })}>
                <Ban aria-hidden />{a.state === 'blocked' ? 'ביטול חסימה' : 'חסימה'}</Button>
              <Button size="sm" variant="danger" disabled={pending} onClick={() => { if (confirm(`למחוק את חשבון הכניסה של ${a.email}? הלקוח, ההיסטוריה והחתימות נשמרים. לא ניתן לבטל.`)) void run(() => accountAct(a.id, 'delete'), { ok: 'חשבון הכניסה נמחק' }); }}>
                <Trash2 aria-hidden />מחיקה</Button>
            </span>
          </div>))}</div> : <Empty center title="אין חשבונות פורטל">כשלקוח יירשם, הוא יופיע כאן כממתין לאישור.</Empty>}
      </section>
      {link ? <LinkDialog account={link} contacts={contacts} onClose={() => setLink(null)} /> : null}
    </div>
  );
}

function LinkDialog({ account: a, contacts, onClose }: { account: PortalAccount; contacts: ContactOpt[]; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const existing = a.memberships[0];
  const [contact, setContact] = useState(existing?.contactId ?? a.suggestions[0]?.contactId ?? '');
  const [finance, setFinance] = useState(existing?.canFinance ?? false);
  // A new client can see drafts, approve and sign from the first minute; money stays a deliberate choice.
  const [approve, setApprove] = useState(existing?.canApprove ?? true);
  const [sign, setSign] = useState(existing?.canSign ?? true);
  const chosen = contacts.find((c) => c.id === contact);
  return (
    <Dialog open onClose={onClose} title={a.state === 'pending' ? `אישור ${a.displayName}` : `שיוך ${a.email}`} footer={<><Button variant="primary" busy={pending} disabled={!contact}
      onClick={async () => { const r = await run(() => linkAccount(a.id, contact, { finance, approve, sign }), { ok: a.state === 'pending' ? 'החשבון אושר' : 'החשבון שויך' }); if (r.ok) onClose(); }}>{a.state === 'pending' ? 'אישור וחיבור ללקוח' : 'שמירה'}</Button>
      <Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="cform">
        {a.state === 'pending' ? <p className="small">נרשם עם <bdi dir="ltr">{a.email}</bdi>. המייל לא נבדק, ודא מול הלקוח שזה הוא.</p> : null}
        <Field label="איש קשר" hint="החשבון יראה את מה שפורסם ללקוח של איש הקשר">{(p) => <Select {...p} value={contact} onChange={(e) => setContact(e.target.value)}>
          <option value="">בחר איש קשר</option>{contacts.map((c) => <option key={c.id} value={c.id}>{c.clientName} · {c.name}{c.email ? ` (${c.email})` : ''}</option>)}</Select>}</Field>
        {chosen && chosen.email && chosen.email.toLowerCase() !== a.email.toLowerCase() ? <Alert kind="warn">המייל של איש הקשר ({chosen.email}) שונה מהמייל של החשבון. ודא שזה אותו אדם לפני שיוך.</Alert> : null}
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
          <legend className="cf__label" style={{ marginBottom: 6 }}>הרשאות מעבר לצפייה והשלמת משימות</legend>
          <label className="cc"><input type="checkbox" checked={finance} onChange={(e) => setFinance(e.target.checked)} />צפייה בכספים ובמסמכי תשלום</label>
          <label className="cc"><input type="checkbox" checked={approve} onChange={(e) => setApprove(e.target.checked)} />אישור טיוטות</label>
          <label className="cc"><input type="checkbox" checked={sign} onChange={(e) => setSign(e.target.checked)} />חתימה על מסמכים</label>
        </fieldset>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

function Templates({ templates }: { templates: Template[] }) {
  const [edit, setEdit] = useState<Template | null>(null);
  return (
    <section className="card">
      <div className="card__head"><h2 className="h3">תבניות שלבים לפי סוג פרויקט</h2></div>
      <div className="list">{templates.map((t) => (
        <div key={t.id} className="li"><span className="li__main"><span className="li__title">{PROJECT_KIND[t.kind]} · גרסה {t.version}</span>
          <span className="li__sub" style={{ whiteSpace: 'normal' }}>{t.stages.map((s) => s.label + (s.needsApproval ? ' (אישור)' : '')).join(' ← ')}</span></span>
          <Button size="sm" variant="ghost" onClick={() => setEdit(t)}>עריכה</Button></div>))}</div>
      <p className="small faint" style={{ padding: '12px 24px' }}>פרויקט שומר עותק של השלבים שלו. עריכה כאן משפיעה רק על פרויקטים חדשים.</p>
      {edit ? <TemplateDialog t={edit} onClose={() => setEdit(null)} /> : null}
    </section>
  );
}

const KEYS: [string, string][] = [['spec', 'אפיון'], ['design', 'עיצוב'], ['design_approval', 'אישור עיצוב'], ['dev', 'פיתוח'], ['content', 'תוכן'], ['qa', 'בדיקות'], ['launch', 'עלייה לאוויר'], ['care', 'ליווי']];
function TemplateDialog({ t, onClose }: { t: Template; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [stages, setStages] = useState(t.stages.map((s) => ({ ...s })));
  const set = (i: number, p: Partial<Template['stages'][number]>) => setStages((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <Dialog open wide onClose={onClose} title={`תבנית · ${PROJECT_KIND[t.kind]}`} footer={<><Button variant="primary" busy={pending} disabled={!stages.length}
      onClick={async () => { const r = await run(() => saveTemplate(t.kind, t.title, stages), { ok: 'נשמרה גרסה חדשה' }); if (r.ok) onClose(); }}>שמירת גרסה חדשה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="stack">
        {stages.map((s, i) => (
          <div key={i} className="row" style={{ flexWrap: 'nowrap' }}>
            <Select aria-label="עמודת קנבן" value={s.key} onChange={(e) => set(i, { key: e.target.value as typeof s.key })} style={{ width: 150 }}>{KEYS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            <Input aria-label="שם השלב" value={s.label} onChange={(e) => set(i, { label: e.target.value })} maxLength={60} />
            <label className="cc" style={{ whiteSpace: 'nowrap', alignItems: 'center' }}><input type="checkbox" checked={!!s.needsApproval} onChange={(e) => set(i, { needsApproval: e.target.checked })} />אישור</label>
            <label className="cc" style={{ whiteSpace: 'nowrap', alignItems: 'center' }}><input type="checkbox" checked={s.required !== false} onChange={(e) => set(i, { required: e.target.checked })} />חובה</label>
            <Button size="sm" variant="ghost" onClick={() => setStages((l) => l.filter((_, j) => j !== i))} aria-label="הסרת שלב">הסר</Button>
          </div>))}
        <div><Button size="sm" variant="line" onClick={() => setStages((l) => [...l, { key: 'dev', label: 'שלב חדש', required: true }])}>הוספת שלב</Button></div>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

function Monitor({ setAt }: { setAt: string | null }) {
  const { run, pending } = useAction();
  const [token, setToken] = useState<string | null>(null);
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => '');
  const endpoint = `${origin}/app/api/crm/monitor`;
  return (
    <section className="card card--pad stack">
      <h2 className="h3">בדיקות זמינות אוטומטיות</h2>
      <p className="small">״בדוק עכשיו״ בעמוד האתר עובד כבר עכשיו. בדיקה כל 15 דקות דורשת מתזמן חיצוני שקורא לכתובת הזו עם טוקן:</p>
      <p className="secret" style={{ background: 'var(--c-sunk)', color: 'var(--c-ink)' }}><bdi dir="ltr">POST {endpoint}</bdi></p>
      <p className="small muted">מומלץ: Supabase Cron + pg_net כל 15 דקות (Vercel Hobby מאפשר הפעלה פעם ביום בלבד). המתזמן עוד לא הוגדר — זה דורש הרשאה לפרויקט ה־Supabase שלך.</p>
      <p className="small">{setAt ? `טוקן הוגדר ${dateTime(setAt)}. יצירת טוקן חדש מבטלת את הקודם.` : 'עוד לא נוצר טוקן.'}</p>
      {token ? <div className="stack" style={{ gap: 6 }}><p className="small"><b>הטוקן מוצג פעם אחת בלבד.</b> שמור אותו בהגדרות המתזמן כ־<bdi dir="ltr">Authorization: Bearer …</bdi></p><p className="secret">{token}</p></div> : null}
      <div><Button variant="line" busy={pending} onClick={() => run(() => rotateMonitorToken(), { ok: 'נוצר טוקן חדש', onOk: (d) => setToken(d.token), refresh: false })}><KeyRound aria-hidden />{setAt ? 'יצירת טוקן חדש' : 'יצירת טוקן'}</Button></div>
    </section>
  );
}
