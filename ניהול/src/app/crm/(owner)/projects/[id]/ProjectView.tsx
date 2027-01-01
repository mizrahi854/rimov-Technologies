'use client';

import { Check, Clock, Eye, EyeOff, Pencil, Plus, Send, SkipForward, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { PROJECT_KIND, PROJECT_STATUS, STAGE_STATUS, TASK_STATUS, date, dateShort, dateTime, ils, parseIls, relDay, time } from '@/lib/crm/format';
import type { Approval, ChangeRequest, Charge, FileRow, ProjectDetail, Stage } from '@/lib/crm/types';
import { moveProject, saveCharge, sendDraft, setChangeRequest, updateProject, updateStage } from '../../../actions';
import { approveOffline, finishProject } from '../../../flow-actions';
import type { ProjectKit } from '@/lib/crm/flow';
import { ProjectDoors, ReviewAsk, type DoorAgreement } from '../../../_components/ProjectDoors';
import { CopyPortalLink } from '../../../_components/CopyPortalLink';
import { TaskCheck } from '../../../_components/bits';
import { FileItem, Uploader, fileUrl } from '../../../_components/files';
import { ProjectExtras } from './ProjectExtras';
import { NewTaskButton, TaskDialog } from '../../../_components/forms';
import { Alert, Button, Dialog, Empty, Field, Input, Select, Textarea, useAction } from '../../../_components/ui';

export function ProjectView({ project: p, kit, agreement, approvals, files, charges, requests, viewers, minutes }: { requests: ChangeRequest[]; viewers: string[]; minutes: number; project: ProjectDetail; kit: ProjectKit; agreement: DoorAgreement | null; approvals: Approval[]; files: FileRow[]; charges: Charge[] }) {
  const { run, pending } = useAction();
  const [edit, setEdit] = useState(false);
  const [wait, setWait] = useState(false);
  const [skip, setSkip] = useState<Stage | null>(null);
  const [approvalFor, setApprovalFor] = useState<Stage | 'any' | null>(null);
  const [milestone, setMilestone] = useState(false);
  const [taskOpen, setTaskOpen] = useState<string | null>(null);
  const cur = p.stages.find((s) => s.status === 'in_progress' || s.status === 'waiting_client') ?? null;
  const next = cur ? p.stages.find((s) => s.position > cur.position && s.status === 'pending') : null;
  const openTasks = p.tasks.filter((t) => t.status !== 'done');
  const stageTasks = cur ? openTasks.filter((t) => t.stageId === cur.id) : [];
  const latestApproval = (stageId: string) => approvals.filter((a) => a.stageId === stageId).sort((a, b) => b.version - a.version)[0];
  const closed = p.status === 'done' || p.status === 'cancelled';

  // What blocks the next stage — said plainly at the top.
  const blockers: string[] = [];
  if (p.status === 'waiting_client') blockers.push(`מחכים ללקוח: ${p.waitReason}`);
  if (cur?.needsApproval) {
    const a = latestApproval(cur.id);
    blockers.push(!a ? 'עוד לא נשלחה טיוטה לאישור הלקוח' : a.state === 'open' ? `טיוטה ${a.version} מחכה לאישור הלקוח` : a.state === 'changes' ? `הלקוח ביקש תיקונים בטיוטה ${a.version}` : '');
  }
  if (stageTasks.length) blockers.push(`${stageTasks.length} משימות פתוחות בשלב`);
  const overdueTasks = openTasks.filter((t) => t.overdue);
  if (overdueTasks.length) blockers.push(`${overdueTasks.length} משימות באיחור`);
  const shownBlockers = blockers.filter(Boolean);

  const advance = () => next && run(() => moveProject(p.id, p.revision, next.key), { ok: `עבר ל${next.label}` });

  const finish = () => run(() => finishProject(p.id, p.revision), { ok: 'הפרויקט הסתיים' });

  return (
    <>
      <nav className="crumbs" aria-label="פירורי לחם"><Link href="/crm/projects">פרויקטים</Link><span aria-hidden>/</span><Link href={`/crm/clients/${p.clientId}`}>{p.clientName}</Link></nav>
      <div className="page-head" style={{ marginTop: 12 }}>
        <div className="page-head__text">
          <div className="row"><h1>{p.title}</h1><span className={`bdg ${p.status === 'waiting_client' ? 'bdg--warn' : p.status === 'done' ? 'bdg--ok' : ''}`}>{PROJECT_STATUS[p.status]}</span>
            {p.publishedAt ? <span className="bdg bdg--lime">משותף בפורטל</span> : <span className="bdg bdg--line">פנימי</span>}</div>
          <p className="muted small">{PROJECT_KIND[p.kind]} · {p.priceAgorot ? <>מחיר סגור <span className="num">{ils(p.priceAgorot)}</span></> : 'בלי מחיר'} · {p.dueOn ? `דדליין ${date(p.dueOn)}` : 'בלי דדליין'} · התקדמות אחרונה {relDay(p.lastProgressAt)}</p>
        </div>
        <div className="page-head__end">
          <Button variant="ghost" onClick={() => setEdit(true)}><Pencil aria-hidden />עריכה</Button>
          <Button variant="line" busy={pending} onClick={() => run(() => updateProject(p.id, p.revision, { published: !p.publishedAt }), { ok: p.publishedAt ? 'הוסתר מהפורטל' : 'שותף בפורטל' })}>
            {p.publishedAt ? <><EyeOff aria-hidden />הסתר מהלקוח</> : <><Eye aria-hidden />שתף בפורטל</>}</Button>
        </div>
      </div>

      {p.status === 'done' ? <ReviewAsk project={p} kit={kit} /> : null}
      <ProjectDoors project={p} kit={kit} charges={charges} agreement={agreement} onMoney={() => (charges.length ? document.getElementById('money')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) : setMilestone(true))} />
      {!closed ? (
        <section className="road" aria-label="איפה הפרויקט עומד">
          <div>
            <b>{cur ? `עכשיו: ${cur.label}` : 'כל השלבים הושלמו'}</b> <span className="muted">{next ? `אחר כך: ${next.label}` : ''}</span>
            {p.status !== 'waiting_client' && !shownBlockers.length ? <> <button type="button" className="link road__wait" onClick={() => setWait(true)}>מחכים ללקוח?</button></> : null}
            <div className="road__bar" aria-hidden>{p.stages.map((s) => <i key={s.id} data-s={s.status} />)}</div>
          </div>
          {next ? <Button variant="dark" busy={pending} onClick={advance}><Check aria-hidden />סיימנו, לשלב הבא</Button>
            : <Button variant="lime" busy={pending} onClick={finish}><Check aria-hidden />הפרויקט הסתיים</Button>}
        </section>
      ) : null}

      {!closed ? (
        shownBlockers.length ? (
          <div className="alert alert--warn" style={{ marginBottom: 16 }}><TriangleAlert aria-hidden />
            <div><b>מה מעכב את השלב הבא{next ? ` (${next.label})` : ''}:</b> {shownBlockers.join(' · ')}
              <div className="row" style={{ marginTop: 8 }}>
                {p.status === 'waiting_client'
                  ? <Button size="sm" variant="line" busy={pending} onClick={() => run(() => updateProject(p.id, p.revision, { status: 'active' }), { ok: 'חזר לעבודה' })}>קיבלנו · חזרה לעבודה</Button>
                  : <Button size="sm" variant="line" onClick={() => setWait(true)}><Clock aria-hidden />מחכה ללקוח</Button>}
                {cur?.needsApproval && latestApproval(cur.id)?.state !== 'approved' ? <Button size="sm" variant="dark" busy={pending} onClick={() => run(() => approveOffline(cur.id), { ok: 'נרשם שהלקוח אישר' })}><Check aria-hidden />הלקוח אישר בטלפון או בוואטסאפ</Button> : null}
                {cur?.needsApproval ? <Button size="sm" variant="line" onClick={() => setApprovalFor(cur)}><Send aria-hidden />שליחת טיוטה לאישור</Button> : null}
              </div></div></div>
        ) : null
      ) : null}

      <div className="split">
        <div className="stack">
          <section className="card" id="drafts" style={{ scrollMarginTop: 20 }}>
            <div className="card__head"><h2 className="h3">טיוטות ושינויים</h2><span className="end"><Button size="sm" variant="dark" onClick={() => setApprovalFor('any')}><Send aria-hidden />שליחת טיוטה</Button></span></div>
            <div className="card__body prt">{viewers.length ? <p className="small muted">רואים בפורטל: {viewers.join(', ')}</p>
              : <><p className="small muted">הלקוח עוד לא מחובר לפורטל. שלח לו את הקישור ואשר אותו.</p><CopyPortalLink size="sm" /></>}</div>
            {requests.length ? <div className="list">{requests.map((q) => <RequestRow key={q.id} q={q} />)}</div> : null}
            {approvals.length ? <div className="list">{approvals.map((a) => (
              <div key={a.id} className="li">
                <span className="li__main"><span className="li__title">טיוטה {a.version}{a.linkUrl ? <> · <a className="link" href={a.linkUrl} target="_blank" rel="noopener noreferrer">קישור</a></> : null}{a.fileId ? <> · <a className="link" href={fileUrl(a.fileId, true)} target="_blank" rel="noopener">{a.fileName}</a></> : null}</span>
                  {a.decision?.reason ? <span className="rq">״{a.decision.reason}״</span> : null}
                  <span className="li__sub">{a.decision ? `${a.decision.outcome === 'approved' ? 'אושרה' : 'ביקשו תיקונים'} · ${a.decision.by.replace(/ <.*$/, '')} · ${dateTime(a.decision.at)}` : `נשלחה ${dateTime(a.publishedAt)}`}</span></span>
                <span className={`bdg ${a.state === 'approved' ? 'bdg--ok' : a.state === 'changes' ? 'bdg--err' : a.state === 'open' ? 'bdg--warn' : 'bdg--line'}`}>
                  {{ draft: 'טיוטה', open: 'מחכה ללקוח', approved: 'אושרה', changes: 'לתקן', replaced: 'הוחלפה' }[a.state]}</span>
              </div>))}</div> : !requests.length ? <Empty title="עוד לא נשלחה טיוטה">שולחים קישור לאתר או תמונה. הלקוח מאשר או מבקש תיקונים.</Empty> : null}
          </section>

          <section className="card">
            <div className="card__head"><h2 className="h3">משימות</h2><span className="end"><NewTaskButton ctx={{ clientId: p.clientId, projectId: p.id, contacts: p.contacts }} /></span></div>
            {p.tasks.length ? <div className="list">{p.tasks.map((t) => (
              <div key={t.id} className="li">
                <TaskCheck id={t.id} done={t.status === 'done'} title={t.title} />
                <button className="li__main" style={{ background: 'none', border: 0, textAlign: 'start', font: 'inherit', color: 'inherit', cursor: 'pointer' }} onClick={() => setTaskOpen(t.id)}>
                  <span className="li__title" style={t.status === 'done' ? { textDecoration: 'line-through', color: 'var(--c-faint)' } : undefined}>{t.title}</span>
                  <span className="li__sub">{t.dueAt ? <span style={t.overdue ? { color: 'var(--c-err)' } : undefined}>{relDay(t.dueAt)} {time(t.dueAt)}</span> : 'בלי מועד'}
                    {t.assigneeName ? ` · מחכה ל${t.assigneeName}` : ''}{t.checklist.length ? ` · צ׳קליסט ${t.checklist.filter((c) => c.checked).length}/${t.checklist.length}` : ''}
                    {t.completedByKind === 'portal' ? ' · הושלם בפורטל' : ''}</span>
                </button>
                <span className="bdg">{TASK_STATUS[t.status]}</span>
              </div>))}</div> : <Empty title="אין משימות">משימה לאיש קשר של הלקוח מופיעה אצלו בפורטל, עם צ׳קליסט שהוא מסמן.</Empty>}
          </section>

          <section className="card" id="money" style={{ scrollMarginTop: 20 }}>
            <div className="card__head"><h2 className="h3">אבני דרך לתשלום</h2><span className="end"><Button size="sm" variant="ghost" onClick={() => setMilestone(true)}><Plus aria-hidden />אבן דרך</Button></span></div>
            {charges.length ? <div className="list">{charges.map((c) => (
              <Link key={c.id} href={`/crm/finance?charge=${c.id}`} className="li"><span className="li__main"><span className="li__title">{c.title}</span><span className="li__sub">לתשלום {dateShort(c.dueOn)}{c.paidAgorot ? ` · שולם ${ils(c.paidAgorot)}` : ''}</span></span>
                <span className="li__end"><span className="num">{ils(c.amountAgorot)}</span><span className={`bdg ${c.status === 'paid' ? 'bdg--ok' : c.late ? 'bdg--err' : 'bdg--line'}`}>{c.status === 'paid' ? 'שולם' : c.late ? 'באיחור' : c.status === 'partial' ? 'חלקי' : c.status === 'cancelled' ? 'בוטל' : 'פתוח'}</span></span></Link>))}</div>
              : <Empty title="אין אבני דרך">{p.priceAgorot ? `למשל 40/40/20 מתוך ${ils(p.priceAgorot)}.` : 'הגדר מחיר סגור ואבני דרך.'}</Empty>}
            {p.priceAgorot && charges.length ? <p className="small muted" style={{ padding: '0 24px 16px' }}>סה״כ באבני דרך <span className="num">{ils(charges.filter((c) => !c.cancelledAt).reduce((s, c) => s + c.amountAgorot, 0))}</span> מתוך <span className="num">{ils(p.priceAgorot)}</span></p> : null}
          </section>

          <section className="card">
            <div className="card__head"><h2 className="h3">קבצים</h2></div>
            <div className="card__body"><Uploader clientId={p.clientId} projectId={p.id} /></div>
            {files.length ? <div className="list">{files.map((f) => <FileItem key={f.id} f={f} />)}</div> : null}
          </section>
        </div>

        <aside className="stack">
          <ProjectExtras p={p} minutes={minutes} />
          <section className="card">
            <div className="card__head"><h2 className="h3">שלבים</h2><span className="end small faint">{p.stagesDone}/{p.stageCount}</span></div>
            <div className="card__body">
              <ol className="steps">
                {p.stages.map((s) => {
                  const a = s.needsApproval ? latestApproval(s.id) : undefined;
                  return (
                    <li key={s.id} className="step" data-status={s.status}>
                      <span className="step__dot" aria-hidden>{s.status === 'done' ? <Check /> : s.status === 'skipped' ? <SkipForward /> : s.position}</span>
                      <div className="step__body">
                        <div className="step__title">{s.label}
                          <span className="sr">· {STAGE_STATUS[s.status]}</span>
                          {s.status === 'in_progress' || s.status === 'waiting_client' ? <span className="bdg bdg--lime">{STAGE_STATUS[s.status]}</span> : null}
                          {s.needsApproval ? <span className="bdg bdg--line">אישור לקוח{a ? ` · ${a.state === 'approved' ? 'אושר' : a.state === 'open' ? 'ממתין' : a.state === 'changes' ? 'תיקונים' : ''}` : ''}</span> : null}
                          {!s.publishedAt ? <span className="bdg bdg--line" title="לא מוצג בפורטל">מוסתר</span> : null}
                        </div>
                        <span className="small muted">{s.status === 'skipped' ? `דולג: ${s.skipReason}` : s.finishedAt ? `הושלם ${dateShort(s.finishedAt)}` : s.dueOn ? `יעד ${dateShort(s.dueOn)}` : ''}</span>
                        {!closed ? <div className="row">
                          {s.status === 'pending' || s.status === 'done' ? <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => moveProject(p.id, p.revision, s.key), { ok: `השלב: ${s.label}` })}>
                            {s.status === 'done' ? 'פתיחה מחדש' : 'העבר לכאן'}</Button> : null}
                          {s.status === 'pending' ? <Button size="sm" variant="ghost" onClick={() => setSkip(s)}>דילוג</Button> : null}
                          {s.needsApproval && s.status !== 'skipped' ? <Button size="sm" variant="ghost" onClick={() => setApprovalFor(s)}>שליחת טיוטה</Button> : null}
                          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => updateStage(s.id, { published: !s.publishedAt }), { ok: s.publishedAt ? 'השלב הוסתר מהפורטל' : 'השלב מוצג בפורטל' })}>
                            {s.publishedAt ? 'הסתר' : 'הצג ללקוח'}</Button>
                        </div> : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>
          {!closed ? (
            <section className="card card--pad stack" style={{ gap: 8 }}>
              <h2 className="h3">סגירת פרויקט</h2>
              <p className="small muted">סיום דורש שכל שלבי החובה הושלמו או דולגו עם סיבה.</p>
              <div className="row">
                <Button size="sm" variant="primary" busy={pending} onClick={finish}>סימון כהושלם</Button>
                <Button size="sm" variant="danger" disabled={pending} onClick={() => { if (confirm('לבטל את הפרויקט? הנתונים נשמרים.')) void run(() => updateProject(p.id, p.revision, { status: 'cancelled' }), { ok: 'הפרויקט בוטל' }); }}>ביטול פרויקט</Button>
              </div>
            </section>
          ) : (
            <section className="card card--pad"><Button size="sm" variant="line" busy={pending} onClick={() => run(() => updateProject(p.id, p.revision, { status: 'active' }), { ok: 'הפרויקט נפתח מחדש' })}>פתיחה מחדש</Button></section>
          )}
          {p.scope ? <section className="card card--pad"><h2 className="h3" style={{ marginBottom: 6 }}>היקף</h2><p className="tl__note small">{p.scope}</p></section> : null}
          <section className="card">
            <div className="card__head"><h2 className="h3">היסטוריה</h2></div>
            <div className="card__body"><ol className="tl">{p.timeline.slice(0, 15).map((e) => (
              <li key={e.id} className="tl__item" style={{ gridTemplateColumns: '1fr' }}><p className="small">{e.note}</p><p className="tl__meta">{relDay(e.at)} {time(e.at)} · {e.by}</p></li>))}</ol>
              {!p.timeline.length ? <p className="small muted">אין עדיין</p> : null}</div>
          </section>
        </aside>
      </div>

      {edit ? <EditDialog p={p} onClose={() => setEdit(false)} /> : null}
      {wait ? <WaitDialog p={p} onClose={() => setWait(false)} /> : null}
      {skip ? <SkipDialog stage={skip} onClose={() => setSkip(null)} /> : null}
      {approvalFor ? <DraftDialog stageId={approvalFor === 'any' ? null : approvalFor.id} viewers={viewers} p={p} files={files} onClose={() => setApprovalFor(null)} /> : null}
      {milestone ? <MilestoneDialog p={p} onClose={() => setMilestone(false)} /> : null}
      {taskOpen ? <TaskDialog open onClose={() => setTaskOpen(null)} task={p.tasks.find((t) => t.id === taskOpen)} ctx={{ clientId: p.clientId, projectId: p.id, contacts: p.contacts }} /> : null}
    </>
  );
}

function EditDialog({ p, onClose }: { p: ProjectDetail; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [title, setTitle] = useState(p.title);
  const [price, setPrice] = useState(p.priceAgorot ? String(p.priceAgorot / 100) : '');
  const [due, setDue] = useState(p.dueOn ?? '');
  const [scope, setScope] = useState(p.scope ?? '');
  const ag = price ? parseIls(price) : null;
  return (
    <Dialog open onClose={onClose} title="עריכת פרויקט" footer={<><Button variant="primary" busy={pending} disabled={!!price && ag === null}
      onClick={async () => { const r = await run(() => updateProject(p.id, p.revision, { title, priceAgorot: ag ?? '', dueOn: due, scope }), { ok: 'נשמר' }); if (r.ok) onClose(); }}>שמירה</Button>
      <Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="cform">
        <Field label="שם">{(a) => <Input {...a} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />}</Field>
        <div className="cgrid">
          <Field label="מחיר סגור" optional error={price && ag === null ? 'סכום לא תקין' : null}>{(a) => <Input {...a} value={price} onChange={(e) => setPrice(e.target.value)} dir="ltr" inputMode="decimal" />}</Field>
          <Field label="דדליין" optional>{(a) => <Input {...a} type="date" value={due} onChange={(e) => setDue(e.target.value)} dir="ltr" />}</Field>
        </div>
        <Field label="היקף" optional>{(a) => <Textarea {...a} value={scope} onChange={(e) => setScope(e.target.value)} rows={5} maxLength={8000} />}</Field>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

function WaitDialog({ p, onClose }: { p: ProjectDetail; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [reason, setReason] = useState('');
  return (
    <Dialog open onClose={onClose} title="מחכה ללקוח" footer={<><Button variant="primary" busy={pending} disabled={!reason.trim()}
      onClick={async () => { const r = await run(() => updateProject(p.id, p.revision, { status: 'waiting_client', waitReason: reason }), { ok: 'סומן: מחכה ללקוח' }); if (r.ok) onClose(); }}>סימון</Button>
      <Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <Field label="מה מחכים לקבל?" hint="מוצג בלוח הבוקר ובפורטל של הלקוח" error={error}>{(a) => <Input {...a} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="לוגו בווקטור ותמונות לדף הבית" />}</Field>
    </Dialog>
  );
}

function SkipDialog({ stage, onClose }: { stage: Stage; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [reason, setReason] = useState('');
  return (
    <Dialog open onClose={onClose} title={`דילוג על ${stage.label}`} footer={<><Button variant="primary" busy={pending} disabled={reason.trim().length < 2}
      onClick={async () => { const r = await run(() => updateStage(stage.id, { skipReason: reason }), { ok: 'השלב דולג' }); if (r.ok) onClose(); }}>דילוג</Button>
      <Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <Field label="סיבה" hint="נשמרת בהיסטוריה" error={error}>{(a) => <Input {...a} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />}</Field>
    </Dialog>
  );
}

function RequestRow({ q }: { q: ChangeRequest }) {
  const { run, pending } = useAction();
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState('');
  return (
    <div className="li" style={{ flexWrap: 'wrap' }}>
      <span className="li__main"><span className="rq">{q.body}</span><span className="li__sub">בקשת שינוי · {q.by} · {dateTime(q.at)}{q.reply ? ` · ענית: ${q.reply}` : ''}</span></span>
      {q.doneAt ? <Button size="sm" variant="ghost" busy={pending} aria-label="טופל. לפתוח מחדש" onClick={() => run(() => setChangeRequest(q.id, false, null), { ok: 'הבקשה נפתחה מחדש' })}><Check aria-hidden />טופל</Button>
        : <Button size="sm" variant="line" onClick={() => setOpen(true)}>סימון שטופל</Button>}
      {open ? <Dialog open onClose={() => setOpen(false)} title="הבקשה טופלה" footer={<><Button variant="primary" busy={pending} onClick={async () => { const r = await run(() => setChangeRequest(q.id, true, reply || null), { ok: 'הלקוח יראה שטופל' }); if (r.ok) setOpen(false); }}>טופל</Button><Button variant="ghost" onClick={() => setOpen(false)}>ביטול</Button></>}>
        <Field label="תשובה ללקוח" optional>{(a) => <Textarea {...a} value={reply} onChange={(e) => setReply(e.target.value)} rows={2} maxLength={1000} placeholder="עודכן, אפשר לראות בטיוטה החדשה" />}</Field>
      </Dialog> : null}
    </div>
  );
}

function DraftDialog({ stageId, viewers, p, files, onClose }: { stageId: string | null; viewers: string[]; p: ProjectDetail; files: FileRow[]; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [link, setLink] = useState('');
  const [fileId, setFileId] = useState('');
  const [msg, setMsg] = useState('');
  const [list, setList] = useState(files);
  return (
    <Dialog open onClose={onClose} title="שליחת טיוטה ללקוח" footer={<><Button variant="primary" busy={pending} disabled={!fileId && !link.trim()}
      onClick={async () => { const r = await run(() => sendDraft(p.id, { stageId, fileId: fileId || null, link, message: msg }), { ok: 'הטיוטה בפורטל של הלקוח' }); if (r.ok) onClose(); }}><Send aria-hidden />שליחה</Button>
      <Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="cform">
        {!viewers.length ? <Alert kind="warn">הלקוח עוד לא מחובר לפורטל. הטיוטה תחכה לו שם עד שיירשם ותאשר אותו.</Alert> : null}
        <Field label="קישור לטיוטה" hint="כתובת האתר לצפייה">{(a) => <Input {...a} value={link} onChange={(e) => setLink(e.target.value)} dir="ltr" inputMode="url" maxLength={1000} placeholder="https://" />}</Field>
        {list.length ? <Field label="או קובץ" optional>{(a) => (
          <Select {...a} value={fileId} onChange={(e) => setFileId(e.target.value)}>
            <option value="">בלי קובץ</option>{list.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select>)}</Field> : null}
        <Uploader clientId={p.clientId} projectId={p.id} label="העלאת תמונה או PDF" onDone={(f) => { setList((l) => [f, ...l]); setFileId(f.id); }} />
        <Field label="הודעה ללקוח" optional>{(a) => <Textarea {...a} value={msg} onChange={(e) => setMsg(e.target.value)} rows={2} maxLength={2000} />}</Field>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

function MilestoneDialog({ p, onClose }: { p: ProjectDetail; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [due, setDue] = useState('');
  const [stage, setStage] = useState('');
  const ag = parseIls(amount);
  const pct = (n: number) => p.priceAgorot ? setAmount(String(Math.round(p.priceAgorot * n) / 100)) : undefined;
  return (
    <Dialog open onClose={onClose} title="אבן דרך לתשלום" footer={<><Button variant="primary" busy={pending} disabled={!title.trim() || !ag || !due}
      onClick={async () => { const r = await run(() => saveCharge({ clientId: p.clientId, projectId: p.id, stageId: stage || null, title, amountAgorot: ag, dueOn: due }), { ok: 'אבן הדרך נוספה' }); if (r.ok) onClose(); }}>הוספה</Button>
      <Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="cform">
        <Field label="שם">{(a) => <Input {...a} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="מקדמה 40%" maxLength={160} />}</Field>
        <div className="cgrid">
          <Field label="סכום" error={amount && !ag ? 'סכום לא תקין' : null} hint={p.priceAgorot ? <span className="row">{[0.4, 0.2, 0.5].map((n) => <button key={n} type="button" className="cb cb--ghost cb--sm" onClick={() => pct(n)}>{n * 100}%</button>)}</span> : undefined}>
            {(a) => <Input {...a} value={amount} onChange={(e) => setAmount(e.target.value)} dir="ltr" inputMode="decimal" placeholder="₪" />}</Field>
          <Field label="מועד תשלום">{(a) => <Input {...a} type="date" value={due} onChange={(e) => setDue(e.target.value)} dir="ltr" />}</Field>
          <Field label="קשור לשלב" optional className="wide">{(a) => <Select {...a} value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="">בלי שלב</option>{p.stages.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select>}</Field>
        </div>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
