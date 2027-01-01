'use client';

import {
  AlarmClock, Archive, ArrowLeft, CalendarClock, CheckCircle2, FileText, Globe, Inbox, Mail, MessageCircle, MoreHorizontal, NotebookPen,
  Pencil, Phone, Plus, Sparkles, Star, UserRound, Users,
} from 'lucide-react';
import { CopyPortalLink } from '../../../_components/CopyPortalLink';
import Link from 'next/link';
import { useState } from 'react';
import {
  CLIENT_STATUS, DOC_KIND, DOC_STATUS, HEALTH, PROJECT_STATUS, TASK_STATUS, dateShort, dateTime, ils, relDay, time,
} from '@/lib/crm/format';
import type { Charge, ClientDetail, DocumentRow, FileRow, PortalAccount, Site, TimelineEntry } from '@/lib/crm/types';
import { addTimeline, archiveClient } from '../../../actions';
import { ContactActions, ReminderButtons, TaskCheck } from '../../../_components/bits';
import { FileItem, Uploader } from '../../../_components/files';
import { ClientDialog, ContactDialog, NewProjectButton, NewTaskButton, ReminderDialog } from '../../../_components/forms';
import { Button, Dialog, Empty, Tabs, Textarea, useAction } from '../../../_components/ui';

type PortalRow = PortalAccount['memberships'][number] & { accountId: string; email: string; state: string; displayName: string };
type Tab = 'activity' | 'projects' | 'tasks' | 'money' | 'files' | 'portal';

const KIND_ICON: Record<string, typeof Phone> = {
  note: NotebookPen, call: Phone, meeting: Users, call_opened: Phone, whatsapp_opened: MessageCircle, email_opened: Mail, status: Sparkles,
  converted: Inbox, project: FileText, stage: ArrowLeft, task: CheckCircle2, file: FileText, approval: CheckCircle2, document: FileText,
  payment: CheckCircle2, site: Globe, maintenance: Globe, portal: UserRound,
};
const KIND_LABEL: Record<string, string> = {
  note: 'הערה', call: 'שיחה', meeting: 'פגישה', call_opened: 'נפתח חיוג', whatsapp_opened: 'נפתח וואטסאפ', email_opened: 'נפתח מייל',
  lead_created: 'ליד נכנס', lead_note: 'הערה בליד', lead_status: 'סטטוס ליד', lead_contact: 'שיחה (ליד)', lead_next: 'תזכורת ליד', lead_owner: 'אחראי ליד', lead_edit: 'עריכת ליד',
};
const LEAD_STATUS: Record<string, string> = { new: 'חדש', contacted: 'נוצר קשר', discovery: 'בירור צרכים', quoting: 'הכנת הצעה', proposal: 'הצעה', thinking: 'חושבים על זה', waiting: 'בהמתנה', won: 'נסגר', irrelevant: 'לא רלוונטי' };

const SOURCE: Record<string, string> = { contact: 'הטופס באתר', service: 'עמוד שירות', quiz: 'השאלון באתר', manual: 'הוספה ידנית' };
function entryText(e: TimelineEntry) {
  if (e.kind === 'lead_status' && e.body) return `${LEAD_STATUS[String(e.body.from)] ?? e.body.from} ← ${LEAD_STATUS[String(e.body.to)] ?? e.body.to}`;
  if (e.kind === 'lead_created' && e.body) return `ליד חדש מ${SOURCE[String(e.body.source ?? '')] ?? 'האתר'}`;
  if (e.kind === 'lead_next' && e.body) return `${String(e.body.action ?? 'תזכורת')}${e.body.at ? ` · ${dateTime(String(e.body.at))}` : ''}`;
  if (e.kind.endsWith('_opened')) return `${KIND_LABEL[e.kind]}${e.note ? ` · ${e.note}` : ''}`;
  return e.note ?? KIND_LABEL[e.kind] ?? '';
}

export function ClientView({ client: c, files, portal, docs, charges, sites, initialTab, welcome }: {
  client: ClientDetail; files: FileRow[]; portal: PortalRow[]; docs: DocumentRow[]; charges: Charge[]; sites: Site[]; initialTab?: string; welcome?: boolean;
}) {
  const [now] = useState(() => Date.now());
  const [tab, setTab] = useState<Tab>((['activity', 'projects', 'tasks', 'money', 'files', 'portal'] as Tab[]).includes(initialTab as Tab) ? (initialTab as Tab) : 'activity');
  const [edit, setEdit] = useState(false);
  const [contact, setContact] = useState<null | 'new' | string>(null);
  const [reminder, setReminder] = useState(false);
  const [more, setMore] = useState(false);
  const { run, pending } = useAction();
  const primary = c.contacts.find((x) => x.primary) ?? c.contacts[0] ?? null;
  const openProjects = c.projects.filter((p) => ['draft', 'active', 'waiting_client'].includes(p.status));
  const waitingOnClient = c.tasks.filter((t) => t.assigneeContactId);
  const balance = charges.filter((x) => !x.cancelledAt).reduce((s, x) => s + x.balanceAgorot, 0);
  const late = charges.filter((x) => x.late);
  const sitesNeedingCare = sites.filter((s) => s.health === 'down' || s.health === 'suspect' || (s.nextRenewal && Date.parse(s.nextRenewal.renewOn) - now < 30 * 864e5));

  return (
    <>
      <nav className="crumbs" aria-label="פירורי לחם"><Link href="/crm/clients">לקוחות</Link><span aria-hidden>/</span><span>{c.name}</span></nav>
      <header className="ch" style={{ margin: '12px 0 20px' }}>
        <span className="ch__avatar" aria-hidden>{c.name.trim().charAt(0)}</span>
        <div className="ch__text">
          <div className="row"><h1>{c.name}</h1><span className={`bdg ${c.status === 'active' ? 'bdg--ok' : c.status === 'retainer' ? 'bdg--lime' : 'bdg--line'}`}>{CLIENT_STATUS[c.status]}</span>
            {c.archivedAt ? <span className="bdg bdg--warn">בארכיון</span> : null}</div>
          <p className="muted small">
            {primary ? <>{primary.name}{primary.roleTitle ? ` · ${primary.roleTitle}` : ''}{primary.phoneDisplay ? <> · <bdi dir="ltr">{primary.phoneDisplay}</bdi></> : null}{primary.email ? <> · <bdi dir="ltr">{primary.email}</bdi></> : null}</> : 'אין איש קשר עדיין'}
            {c.industry ? ` · ${c.industry}` : ''}{c.tags.length ? ` · ${c.tags.join(', ')}` : ''}
          </p>
          {/* What is open with this client, at a glance */}
          <div className="ch__open" aria-label="מה פתוח מול הלקוח">
            
            {c.tasks.length ? <span className={`bdg ${c.tasks.some((t) => t.overdue) ? 'bdg--err' : ''}`}>{c.tasks.length} משימות{c.tasks.some((t) => t.overdue) ? ' · יש באיחור' : ''}</span> : null}
            {waitingOnClient.length ? <span className="bdg bdg--warn">{waitingOnClient.length} מחכות ללקוח</span> : null}
            {balance > 0 ? <span className={`bdg ${late.length ? 'bdg--err' : 'bdg--line'}`}>יתרה <span className="num">{ils(balance)}</span>{late.length ? ' · באיחור' : ''}</span> : null}
            {c.reminders.length ? <span className="bdg bdg--lime">{c.reminders.length} תזכורות</span> : null}
            {sitesNeedingCare.length ? <span className="bdg bdg--warn">{sitesNeedingCare.length} אתרים לבדיקה</span> : null}
          </div>
        </div>
        <div className="actionbar actionbar--sticky">
          {primary ? <ContactActions clientId={c.id} phone={primary.phone} email={primary.email} name={primary.name} /> : <Button variant="line" onClick={() => setContact('new')}><Plus aria-hidden />איש קשר</Button>}
          <Button variant="line" icon onClick={() => setMore(true)} aria-label="עוד פעולות"><MoreHorizontal aria-hidden /></Button>
        </div>
      </header>

      {/* Projects first: this is what the file is for */}
      {openProjects.length ? (
        <div className="cprojects">
          {openProjects.map((p) => (
            <Link key={p.id} href={`/crm/projects/${p.id}`} className="cproject">
              <b>{p.title}</b><span>{p.currentStage?.label ?? PROJECT_STATUS[p.status]}</span>
              <i aria-hidden style={{ '--p': `${p.stageCount ? Math.round((p.stagesDone / p.stageCount) * 100) : 0}%` } as React.CSSProperties} /><ArrowLeft size={20} aria-hidden />
            </Link>))}
          <NewProjectButton clientId={c.id} variant="line" />
        </div>
      ) : (
        <section className="review">
          <div><h2>{welcome ? 'התיק מוכן. עכשיו פותחים פרויקט' : 'אין פרויקט פתוח'}</h2><p>שאלון, הסכם, הדמיות וכספים מחכים בתוך הפרויקט.</p></div>
          <NewProjectButton clientId={c.id} variant="dark" size="big" />
        </section>
      )}

      <div style={{ marginBottom: 16 }}>
        <Tabs<Tab> label="אזורי הלקוח" value={tab} onChange={setTab} items={[
          { value: 'activity', label: 'פעילות', count: c.timeline.length },
          { value: 'projects', label: 'פרויקטים', count: c.projects.length },
          { value: 'tasks', label: 'משימות', count: c.tasks.length + c.reminders.length },
          { value: 'money', label: 'כספים', count: charges.length },
          { value: 'files', label: 'קבצים', count: files.length },
          { value: 'portal', label: 'פורטל', count: portal.length },
        ]} />
      </div>

      {tab === 'activity' ? (
        <div className="split">
          <section className="card">
            <div className="card__head"><h2 className="h3">ציר פעילות</h2><span className="end small faint">כולל היסטוריית הליד</span></div>
            <div className="card__body"><Composer clientId={c.id} /></div>
            <div className="card__body" style={{ paddingTop: 0 }}>
              {c.timeline.length ? (
                <ol className="tl" aria-label="היסטוריה">
                  {c.timeline.map((e) => {
                    const Icon = KIND_ICON[e.kind.replace('lead_', '')] ?? (e.source === 'lead' ? Inbox : NotebookPen);
                    return (
                      <li key={e.id} className="tl__item">
                        <span className={`tl__icon${e.source === 'portal' ? ' tl__icon--portal' : e.source === 'lead' ? ' tl__icon--lead' : ''}`} aria-hidden><Icon /></span>
                        <div className="stack" style={{ gap: 2 }}>
                          <p className="tl__note">{entryText(e)}</p>
                          <p className="tl__meta"><span>{KIND_LABEL[e.kind] ?? (e.source === 'portal' ? 'מהפורטל' : e.source === 'lead' ? 'מהליד' : '')}</span>
                            <time dateTime={e.at}>{relDay(e.at)} {time(e.at)}</time>{e.by ? <bdi>{e.by}</bdi> : null}
                            {e.leadId ? <Link className="link" href={`/crm/leads?open=${e.leadId}`}>לליד</Link> : null}</p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : <Empty title="עוד אין פעילות">תעד שיחה, פגישה או הערה. פתיחת וואטסאפ או חיוג נרשמת כאן אוטומטית.</Empty>}
            </div>
          </section>
          <aside className="stack">
            <section className="card">
              <div className="card__head"><h2 className="h3">אנשי קשר</h2><span className="end"><Button size="sm" variant="ghost" onClick={() => setContact('new')}><Plus aria-hidden />הוספה</Button></span></div>
              {c.contacts.length ? <div className="list">{c.contacts.map((p) => (
                <div key={p.id} className="li" style={{ flexWrap: 'wrap' }}>
                  <span className="li__main"><span className="li__title">{p.name}{p.primary ? <span className="bdg bdg--line" style={{ marginInlineStart: 8 }}>ראשי</span> : null}</span>
                    <span className="li__sub">{p.roleTitle ? `${p.roleTitle} · ` : ''}{p.phoneDisplay ? <bdi dir="ltr">{p.phoneDisplay}</bdi> : null}{p.phoneDisplay && p.email ? ' · ' : ''}{p.email ? <bdi dir="ltr">{p.email}</bdi> : null}</span></span>
                  <span className="li__end"><Button size="sm" variant="ghost" icon onClick={() => setContact(p.id)} aria-label={`עריכת ${p.name}`}><Pencil aria-hidden /></Button></span>
                  <div style={{ width: '100%' }}><ContactActions clientId={c.id} phone={p.phone} email={p.email} name={p.name} compact /></div>
                </div>))}</div> : <Empty title="אין אנשי קשר" action={<Button size="sm" onClick={() => setContact('new')}><Plus aria-hidden />איש קשר</Button>} />}
            </section>
            {c.reminders.length ? (
              <section className="card">
                <div className="card__head"><h2 className="h3">תזכורות</h2></div>
                <div className="list">{c.reminders.map((r) => (
                  <div key={r.id} className="li"><span className="li__main"><span className="li__title">{r.label}</span><span className="li__sub">{relDay(r.dueAt)} {time(r.dueAt)}</span></span><ReminderButtons id={r.id} /></div>))}</div>
              </section>
            ) : null}
            {c.leads.length ? (
              <section className="card">
                <div className="card__head"><h2 className="h3">הליד המקורי</h2></div>
                <div className="list">{c.leads.map((l) => (
                  <Link key={l.leadId} href={`/crm/leads?open=${l.leadId}`} className="li"><span className="li__main"><span className="li__title">הגיע מ{SOURCE[l.source] ?? 'האתר'} · {LEAD_STATUS[l.status] ?? l.status}</span>
                    <span className="li__sub">הומר {relDay(l.convertedAt)}{l.hasQuiz ? ' · כולל שאלון' : ''}{l.nextAction ? ` · פתוח במקור: ${l.nextAction}` : ''}</span></span><ArrowLeft size={16} aria-hidden /></Link>))}</div>
              </section>
            ) : null}
            {c.notes ? <section className="card card--pad"><h2 className="h3" style={{ marginBottom: 6 }}>הערות</h2><p className="tl__note small">{c.notes}</p></section> : null}
          </aside>
        </div>
      ) : null}

      {tab === 'projects' ? (
        <section className="card">
          <div className="card__head"><h2 className="h3">פרויקטים</h2><span className="end"><NewProjectButton clientId={c.id} variant="line" /></span></div>
          {c.projects.length ? <div className="list">{c.projects.map((p) => (
            <Link key={p.id} href={`/crm/projects/${p.id}`} className="li">
              <span className="li__main"><span className="li__title">{p.title}</span>
                <span className="li__sub">{p.currentStage ? `שלב: ${p.currentStage.label}` : PROJECT_STATUS[p.status]} · {p.stagesDone}/{p.stageCount} שלבים{p.dueOn ? ` · דדליין ${dateShort(p.dueOn)}` : ''}</span></span>
              <span className="li__end">{p.flags.map((f) => <span key={f.code} className="bdg bdg--err">{f.label}</span>)}
                {p.priceAgorot ? <span className="num small muted">{ils(p.priceAgorot)}</span> : null}<span className="bdg">{PROJECT_STATUS[p.status]}</span></span>
            </Link>))}</div> : <Empty title="אין פרויקטים">פרויקט נפתח מתבנית שלבים לפי סוג (תדמית, חנות, CRM…).</Empty>}
          {sites.length ? (
            <div className="card__body" style={{ borderTop: '1px solid var(--c-line)' }}>
              <h3 className="h3" style={{ marginBottom: 8 }}>אתרים</h3>
              <div className="list">{sites.map((s) => (
                <Link key={s.id} href={`/crm/sites/${s.id}`} className="li" style={{ paddingInline: 0 }}><span className="li__main"><span className="li__title"><bdi dir="ltr">{s.url.replace('https://', '')}</bdi></span>
                  <span className="li__sub">{s.plan !== 'none' ? `תחזוקה ${s.plan === 'full' ? 'מלאה' : 'בסיסית'}` : 'בלי תחזוקה'}{s.nextRenewal ? ` · חידוש ${dateShort(s.nextRenewal.renewOn)}` : ''}</span></span>
                  <span className={`bdg ${s.health === 'down' ? 'bdg--err' : s.health === 'up' ? 'bdg--ok' : 'bdg--line'}`}>{HEALTH[s.health]}</span></Link>))}</div>
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === 'tasks' ? (
        <section className="card">
          <div className="card__head"><h2 className="h3">משימות פתוחות</h2>
            <span className="end"><Link className="cb cb--ghost cb--sm" href={`/crm/reviews?ask=${c.id}`}><Star aria-hidden />לבקש ביקורת</Link><Button size="sm" variant="ghost" onClick={() => setReminder(true)}><AlarmClock aria-hidden />תזכורת</Button>
              <NewTaskButton ctx={{ clientId: c.id, contacts: c.contacts }} /></span></div>
          {c.tasks.length ? <div className="list">{c.tasks.map((t) => (
            <div key={t.id} className="li">
              <TaskCheck id={t.id} done={t.status === 'done'} title={t.title} />
              <span className="li__main"><span className="li__title">{t.title}</span>
                <span className="li__sub">{t.dueAt ? <span style={t.overdue ? { color: 'var(--c-err)' } : undefined}>{relDay(t.dueAt)} {time(t.dueAt)}</span> : 'בלי מועד'}{t.projectTitle ? ` · ${t.projectTitle}` : ''}{t.assigneeName ? ` · אצל ${t.assigneeName}` : ''}
                  {t.checklist.length ? ` · ${t.checklist.filter((x) => x.checked).length}/${t.checklist.length}` : ''}</span></span>
              <span className="bdg">{TASK_STATUS[t.status]}</span>
            </div>))}</div> : <Empty title="אין משימות פתוחות" />}
        </section>
      ) : null}

      {tab === 'money' ? (
        <section className="card">
          <div className="card__head"><h2 className="h3">חיובים ותשלומים</h2><span className="end"><Link className="cb cb--line cb--sm" href={`/crm/finance?client=${c.id}`}>לכספים</Link></span></div>
          {charges.length ? (
            <div className="tbl-wrap"><table className="tbl tbl--stack">
              <thead><tr><th>חיוב</th><th>מועד</th><th className="n">סכום</th><th className="n">שולם</th><th>מצב</th></tr></thead>
              <tbody>{charges.map((x) => (
                <tr key={x.id}><td data-label="חיוב">{x.title}{x.projectTitle ? <span className="muted small"> · {x.projectTitle}</span> : null}</td><td data-label="מועד">{dateShort(x.dueOn)}</td>
                  <td className="n" data-label="סכום">{ils(x.amountAgorot)}</td><td className="n" data-label="שולם">{ils(x.paidAgorot)}</td>
                  <td><span className={`bdg ${x.status === 'paid' ? 'bdg--ok' : x.late ? 'bdg--err' : x.status === 'cancelled' ? 'bdg--line' : 'bdg--warn'}`}>
                    {x.status === 'paid' ? 'שולם' : x.status === 'cancelled' ? 'בוטל' : x.late ? 'באיחור' : x.status === 'partial' ? 'חלקי' : 'פתוח'}</span></td></tr>))}</tbody>
            </table></div>
          ) : <Empty title="אין חיובים">אבני דרך לתשלום וריטיינרים נוצרים בכספים.</Empty>}
          {docs.length ? (
            <div className="card__body" style={{ borderTop: '1px solid var(--c-line)' }}>
              <h3 className="h3" style={{ marginBottom: 8 }}>מסמכים</h3>
              <div className="list">{docs.map((d) => (
                <Link key={d.id} href={`/crm/documents/${d.id}`} className="li" style={{ paddingInline: 0 }}><span className="li__main"><span className="li__title">{d.title}</span>
                  <span className="li__sub">{DOC_KIND[d.kind]}{d.number ? <> · <bdi dir="ltr">{d.number}</bdi></> : ''}</span></span><span className="bdg">{DOC_STATUS[d.status]}</span></Link>))}</div>
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === 'files' ? (
        <section className="card">
          <div className="card__head"><h2 className="h3">קבצים</h2></div>
          <div className="card__body"><Uploader clientId={c.id} /></div>
          {files.length ? <div className="list">{files.map((f) => <FileItem key={f.id} f={f} />)}</div> : <Empty title="אין קבצים">חוזים, לוגואים, תוכן וצילומי מסך. הכל נשמר פרטי עד שמשתפים בפורטל.</Empty>}
        </section>
      ) : null}

      {tab === 'portal' ? (
        <section className="card">
          <div className="card__head"><h2 className="h3">גישה לפורטל</h2><span className="end row"><CopyPortalLink size="sm" /><Link className="cb cb--ghost cb--sm" href="/crm/settings?tab=portal">ניהול חשבונות</Link></span></div>
          {portal.length ? <div className="list">{portal.map((m) => (
            <div key={m.id} className="li"><span className="li__main"><span className="li__title">{m.displayName} · <bdi dir="ltr">{m.email}</bdi></span>
              <span className="li__sub">איש קשר: {m.contactName} · {[m.canFinance && 'כספים', m.canApprove && 'אישור עיצוב', m.canSign && 'חתימה'].filter(Boolean).join(', ') || 'צפייה והשלמת משימות'}</span></span>
              <span className={`bdg ${m.state === 'active' ? 'bdg--ok' : 'bdg--warn'}`}>{m.state === 'active' ? 'פעיל' : m.state === 'blocked' ? 'חסום' : m.state}</span></div>))}</div>
            : <Empty title="לאף איש קשר אין גישה">שולחים ללקוח את הקישור. אחרי ההרשמה אתה מאשר אותו בניהול חשבונות.</Empty>}
        </section>
      ) : null}

      <ClientDialog open={edit} onClose={() => setEdit(false)} client={c} />
      {contact ? <ContactDialog open onClose={() => setContact(null)} clientId={c.id} contact={contact === 'new' ? undefined : c.contacts.find((x) => x.id === contact)} /> : null}
      {reminder ? <ReminderDialog open onClose={() => setReminder(false)} clientId={c.id} /> : null}
      <Dialog open={more} onClose={() => setMore(false)} title="פעולות">
        <div className="list card">
          <button className="li" onClick={() => { setMore(false); setEdit(true); }}><Pencil size={18} aria-hidden /><span className="li__main li__title">עריכת פרטי הלקוח</span></button>
          <button className="li" onClick={() => { setMore(false); setContact('new'); }}><Plus size={18} aria-hidden /><span className="li__main li__title">איש קשר חדש</span></button>
          <Link className="li" href={`/crm/reviews?ask=${c.id}`}><Star size={18} aria-hidden /><span className="li__main li__title">לבקש ביקורת</span></Link>
          <button className="li" onClick={() => { setMore(false); setReminder(true); }}><CalendarClock size={18} aria-hidden /><span className="li__main li__title">תזכורת לחזור</span></button>
          <Link className="li" href={`/crm/documents?new=quote&client=${c.id}`}><FileText size={18} aria-hidden /><span className="li__main li__title">הצעת מחיר</span></Link>
          <button className="li" disabled={pending} onClick={() => { setMore(false); void run(() => archiveClient(c.id, !c.archivedAt), { ok: c.archivedAt ? 'הוחזר מהארכיון' : 'הועבר לארכיון' }); }}>
            <Archive size={18} aria-hidden /><span className="li__main li__title">{c.archivedAt ? 'החזרה מהארכיון' : 'העברה לארכיון'}</span></button>
        </div>
        {c.contacts.length > 1 ? <p className="small muted" style={{ marginTop: 12 }}>להסרת איש קשר: ערוך אותו ובחר ״הסרה״.</p> : null}
      </Dialog>
    </>
  );
}

function Composer({ clientId }: { clientId: string }) {
  const { run, pending } = useAction();
  const [kind, setKind] = useState<'call' | 'note' | 'meeting'>('call');
  const [note, setNote] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    const r = await run(() => addTimeline(clientId, kind, note), { ok: 'נשמר בציר' });
    if (r.ok) setNote('');
  };
  return (
    <form onSubmit={submit} className="stack" style={{ gap: 8 }}>
      <div className="row" role="radiogroup" aria-label="סוג רישום">
        {([['call', 'סיכום שיחה'], ['meeting', 'פגישה'], ['note', 'הערה']] as const).map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} className={`cb cb--sm ${kind === k ? 'cb--primary' : 'cb--ghost'}`} onClick={() => setKind(k)}>{l}</button>
        ))}
      </div>
      <Textarea aria-label="מה סוכם" value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder={kind === 'call' ? 'מה סוכם בשיחה?' : kind === 'meeting' ? 'סיכום הפגישה' : 'הערה'} maxLength={4000}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e); }} />
      <div className="row"><Button variant="primary" size="sm" type="submit" busy={pending} disabled={!note.trim()}>שמירה בציר</Button><span className="small faint">⌘↵ לשמירה</span></div>
    </form>
  );
}
