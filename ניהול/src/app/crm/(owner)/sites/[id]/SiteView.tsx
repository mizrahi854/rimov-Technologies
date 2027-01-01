'use client';

import { Activity, ExternalLink, Eye, EyeOff, Lightbulb, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ASSET_KIND, HEALTH, PAYER, date, dateShort, dateTime, relDay, time } from '@/lib/crm/format';
import type { SiteAsset, SiteDetail } from '@/lib/crm/types';
import { addMaintenance, checkSiteNow, deleteAsset, publishMaintenance, saveSite, suggestionAct } from '../../../actions';
import { Collapsible } from '../../../_components/bits';
import { Button, Dialog, Empty, Field, Input, Select, Textarea, useAction } from '../../../_components/ui';
import type { SiteIdea } from '@/lib/crm/os';
import { SiteHealth, SiteIdeas } from './SiteIdeas';
import { AssetDialog, SiteDialog } from '../SiteForms';

export function SiteView({ site: s, projects, ideas, today }: { ideas: SiteIdea[]; today: string; site: SiteDetail; projects: { id: string; title: string; clientId: string }[] }) {
  const { run, pending } = useAction();
  const [edit, setEdit] = useState(false);
  const [asset, setAsset] = useState<SiteAsset | 'new' | null>(null);
  const [log, setLog] = useState(false);
  const [dismiss, setDismiss] = useState<string | null>(null);
  const healthTone = s.health === 'down' ? 'bdg--err' : s.health === 'up' ? 'bdg--ok' : s.health === 'suspect' || s.health === 'limited' ? 'bdg--warn' : 'bdg--line';

  return (
    <>
      <nav className="crumbs"><Link href="/crm/sites">אתרים</Link><span aria-hidden>/</span><Link href={`/crm/clients/${s.clientId}`}>{s.clientName}</Link></nav>
      <div className="page-head" style={{ marginTop: 12 }}>
        <div className="page-head__text">
          <div className="row"><h1>{s.name}</h1><span className={`bdg ${healthTone}`}>{s.monitorEnabled ? HEALTH[s.health] : 'ללא ניטור'}</span>
            {s.publishedAt ? <span className="bdg bdg--lime">מוצג בפורטל</span> : <span className="bdg bdg--line">פנימי</span>}</div>
          <p className="small muted"><a className="link" href={s.url} target="_blank" rel="noopener noreferrer"><bdi dir="ltr">{s.url}</bdi></a>
            {s.projectTitle ? <> · <Link className="link" href={`/crm/projects/${s.projectId}`}>{s.projectTitle}</Link></> : null}
            {s.githubUrl ? <> · <a className="link" href={s.githubUrl} target="_blank" rel="noopener noreferrer">GitHub</a></> : null}
            {s.vercelProject ? <> · Vercel: <bdi dir="ltr">{s.vercelProject}</bdi></> : null}</p>
        </div>
        <div className="page-head__end">
          <Button variant="ghost" onClick={() => setEdit(true)}><Pencil aria-hidden />עריכה</Button>
          <Button variant="line" busy={pending} onClick={() => run(() => saveSite(s.id, s.revision, { published: !s.publishedAt }), { ok: s.publishedAt ? 'הוסתר מהפורטל' : 'מוצג בפורטל' })}>
            {s.publishedAt ? <><EyeOff aria-hidden />הסתר מהלקוח</> : <><Eye aria-hidden />הצג בפורטל</>}</Button>
          <Button variant="primary" onClick={() => setLog(true)}><Plus aria-hidden />תיעוד עבודה</Button>
        </div>
      </div>

      {s.openIncident ? <div className="alert alert--err" style={{ marginBottom: 16 }}><Activity aria-hidden /><span><b>האתר לא זמין</b> מאז {dateTime(s.openIncident.openedAt)} · {s.openIncident.cause}. האירוע נסגר אחרי שתי בדיקות תקינות ברצף.</span></div> : null}

      <div className="split">
        <div className="stack">
          {s.suggestions.length ? (
            <section className="card">
              <div className="card__head"><h2 className="h3 section-title"><Lightbulb size={18} aria-hidden />הצעות בדיקה ושדרוג</h2></div>
              <div className="card__body"><p className="small muted" style={{ marginBottom: 8 }}>אלה הצעות לפי כללים, לא בדיקות שבוצעו. כל פריט מסביר למה הוא מוצג.</p></div>
              <div className="list">{s.suggestions.map((g) => (
                <div key={g.id} className="li" style={{ flexWrap: 'wrap' }}>
                  <span className="li__main"><span className="li__title" style={{ whiteSpace: 'normal' }}>{g.title}</span>
                    <span className="li__sub">{g.state === 'snoozed' ? `נדחה עד ${dateShort(g.snoozedUntil)}` : `נצפה ${relDay(g.observedAt)}`}{Array.isArray(g.evidence.checks) ? ` · ${(g.evidence.checks as string[]).join(', ')}` : ''}</span></span>
                  <span className="row">
                    <Button size="sm" variant="line" disabled={pending} onClick={() => run(() => suggestionAct(g.id, 'task'), { ok: 'נוצרה משימה' })}>למשימה</Button>
                    <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => suggestionAct(g.id, 'snooze'), { ok: 'נדחה בשבוע' })}>דחייה בשבוע</Button>
                    <Button size="sm" variant="ghost" disabled={pending} onClick={() => setDismiss(g.id)}>לא רלוונטי</Button>
                  </span>
                </div>))}</div>
            </section>
          ) : null}

          <section className="card">
            <div className="card__head"><h2 className="h3">יומן תחזוקה</h2><span className="end small faint">{s.plan === 'none' ? 'בלי חבילה' : `חבילה ${s.plan === 'full' ? 'מלאה' : 'בסיסית'}`}{s.lastServiceAt ? ` · עדכון אחרון ${relDay(s.lastServiceAt)}` : ''}</span></div>
            {s.maintenance.length ? <ol className="list">{s.maintenance.map((m) => (
              <li key={m.id} className="li" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <span className="li__main"><span className="li__title" style={{ whiteSpace: 'normal' }}>{m.title}</span>
                  <span className="li__sub">{dateTime(m.performedAt)}{m.countsAsUpdate ? '' : ' · לא נספר כעדכון'}</span>
                  {m.internalNotes ? <span className="small tl__note" style={{ color: 'var(--c-ink-2)' }}>פנימי: {m.internalNotes}</span> : null}
                  {m.clientSummary ? <span className="small tl__note">ללקוח: {m.clientSummary}</span> : null}</span>
                <span className="row">
                  <span className={`bdg ${m.publishedAt ? 'bdg--lime' : 'bdg--line'}`}>{m.publishedAt ? 'פורסם' : 'פנימי'}</span>
                  {m.clientSummary ? <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => publishMaintenance(m.id, !m.publishedAt, null), { ok: m.publishedAt ? 'הוסר מהפורטל' : 'פורסם בפורטל' })}>
                    {m.publishedAt ? 'הסרה מהפורטל' : 'פרסום'}</Button> : null}
                </span>
              </li>))}</ol> : <Empty title="אין רשומות עבודה">״תיעוד עבודה״ שומר פירוט פנימי, ואתה בוחר מה יופיע ללקוח.</Empty>}
          </section>

          <SiteIdeas siteId={s.id} ideas={ideas} />
          {s.tasks.length ? <section className="card"><div className="card__head"><h2 className="h3">משימות לאתר</h2></div>
            <div className="list">{s.tasks.map((t) => <Link key={t.id} href={`/crm/tasks?open=${t.id}`} className="li"><span className="li__main"><span className="li__title">{t.title}</span>
              <span className="li__sub">{t.dueAt ? relDay(t.dueAt) : 'בלי מועד'}</span></span></Link>)}</div></section> : null}
        </div>

        <aside className="stack">
          <SiteHealth s={s} today={today} />
          <section className="card">
            <div className="card__head"><h2 className="h3">דומיין, אחסון ו־SSL</h2><span className="end"><Button size="sm" variant="ghost" onClick={() => setAsset('new')}><Plus aria-hidden />הוספה</Button></span></div>
            {s.assets.length ? <div className="list">{s.assets.map((a) => (
              <div key={a.id} className="li">
                <span className="li__main"><span className="li__title">{ASSET_KIND[a.kind]} · <bdi dir="ltr">{a.label}</bdi></span>
                  <span className="li__sub">{a.renewOn ? `חידוש ${date(a.renewOn)}` : 'נדרש תאריך'} · משלם {PAYER[a.payer ?? 'unknown']}{a.provider ? ` · ${a.provider}` : ''}{a.lastVerifiedAt ? ` · נבדק ${dateShort(a.lastVerifiedAt)}` : ''}</span></span>
                <span className="li__end">
                  {a.daysLeft !== null ? <span className={`bdg ${a.daysLeft <= 7 ? 'bdg--err' : a.daysLeft <= 30 ? 'bdg--warn' : 'bdg--line'}`}>{a.daysLeft < 0 ? 'פג' : `${a.daysLeft} ימים`}</span> : <span className="bdg bdg--warn">חסר</span>}
                  <Button size="sm" variant="ghost" icon onClick={() => setAsset(a)} aria-label={`עריכת ${a.label}`}><Pencil aria-hidden /></Button>
                  <Button size="sm" variant="ghost" icon disabled={pending} onClick={() => { if (confirm('למחוק את הנכס?')) void run(() => deleteAsset(a.id), { ok: 'נמחק' }); }} aria-label={`מחיקת ${a.label}`}><Trash2 aria-hidden /></Button>
                </span>
              </div>))}</div> : <Empty title="אין נכסים">הוסף דומיין, אחסון ו־SSL עם תאריכי חידוש. התראה תופיע 30, 7 ויום לפני.</Empty>}
            <p className="small faint" style={{ padding: '0 24px 16px' }}>תאריכים מוזנים ידנית ונבדקים מול הספק. תוקף ה־SSL נבדק לבד בכל בדיקת זמינות.</p>
          </section>

          <section className="card">
            <div className="card__head"><h2 className="h3">זמינות</h2>
              <span className="end"><Button size="sm" variant="line" busy={pending} disabled={!s.monitorEnabled && s.lifecycle !== 'live'}
                onClick={() => run(() => checkSiteNow(s.id, s.url, s.monitorPath), { ok: 'הבדיקה נרשמה' })}><RefreshCw aria-hidden />בדוק עכשיו</Button></span></div>
            <div className="card__body stack" style={{ gap: 8 }}>
              <p className="small">{s.monitorEnabled ? 'ניטור פעיל' : 'ניטור כבוי'} · נתיב <bdi dir="ltr">{s.monitorPath}</bdi> · בדיקה אחרונה {s.lastProbeAt ? `${relDay(s.lastProbeAt)} ${time(s.lastProbeAt)}` : 'לא בוצעה'}</p>
              {s.monitorStale ? <p className="small" style={{ color: 'var(--c-warn)' }}>אין בדיקה תקפה ב־45 הדקות האחרונות.</p> : null}
              <p className="small muted">{s.checkCounts.total} בדיקות ב־14 יום · {s.checkCounts.fail} כשלים · ללא התחייבות SLA</p>
            </div>
            {s.checks.length ? <Collapsible title={<span className="small">בדיקות אחרונות</span>}>
              <ol className="list">{s.checks.map((c, i) => <li key={i} className="li" style={{ paddingInline: 0, minHeight: 40 }}><span className="li__main small">{dateTime(c.at)} · {c.worker === 'cron' ? 'מתוזמן' : 'ידני'}{c.ms ? ` · ${c.ms}ms` : ''}{c.detail ? ` · ${c.detail}` : ''}</span>
                <span className={`bdg ${c.category === 'ok' ? 'bdg--ok' : c.category === 'fail' ? 'bdg--err' : 'bdg--warn'}`}>{c.status ?? (c.category === 'ok' ? 'OK' : '—')}</span></li>)}</ol>
            </Collapsible> : null}
          </section>
          <a className="cb cb--ghost" href={s.url} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />פתיחת האתר</a>
        </aside>
      </div>

      {edit ? <SiteDialog onClose={() => setEdit(false)} clients={[{ id: s.clientId, name: s.clientName }]} projects={projects} site={s} /> : null}
      {asset ? <AssetDialog siteId={s.id} asset={asset === 'new' ? undefined : asset} onClose={() => setAsset(null)} /> : null}
      {log ? <LogDialog siteId={s.id} onClose={() => setLog(false)} /> : null}
      {dismiss ? <DismissDialog id={dismiss} onClose={() => setDismiss(null)} /> : null}
    </>
  );
}

/** "מה שיניתי" (internal) vs "מה יופיע ללקוח" (published), with a preview of exactly what the client sees. */
function LogDialog({ siteId, onClose }: { siteId: string; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('update');
  const [internal, setInternal] = useState('');
  const [summary, setSummary] = useState('');
  const [counts, setCounts] = useState(true);
  const [publish, setPublish] = useState(false);
  return (
    <Dialog open onClose={onClose} title="תיעוד עבודה" wide footer={<><Button variant="primary" busy={pending} disabled={!title.trim() || (publish && !summary.trim())}
      onClick={async () => { const r = await run(() => addMaintenance(siteId, { title, kind, internalNotes: internal, clientSummary: summary, countsAsUpdate: counts, publish }), { ok: publish ? 'נשמר ופורסם' : 'נשמר' }); if (r.ok) onClose(); }}>
      {publish ? 'שמירה ופרסום' : 'שמירה'}</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="cform">
        <div className="cgrid">
          <Field label="כותרת">{(a) => <Input {...a} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} required />}</Field>
          <Field label="סוג">{(a) => <Select {...a} value={kind} onChange={(e) => setKind(e.target.value)}>
            {[['update', 'עדכון'], ['fix', 'תיקון'], ['content', 'תוכן'], ['check', 'בדיקה'], ['security', 'אבטחה'], ['other', 'אחר']].map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>}</Field>
        </div>
        <Field label="מה שיניתי (פנימי)" optional>{(a) => <Textarea {...a} value={internal} onChange={(e) => setInternal(e.target.value)} rows={3} maxLength={4000} />}</Field>
        <Field label="מה יופיע ללקוח" optional hint="רק הכותרת, התאריך והטקסט הזה עוברים לפורטל">{(a) => <Textarea {...a} value={summary} onChange={(e) => setSummary(e.target.value)} rows={2} maxLength={1000} />}</Field>
        <label className="cc"><input type="checkbox" checked={counts} onChange={(e) => setCounts(e.target.checked)} />שינוי בפועל באתר (מאפס את ״שבוע בלי עדכון״)</label>
        <label className="cc"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} disabled={!summary.trim()} />לפרסם בפורטל עכשיו</label>
        {summary.trim() ? (
          <div className="card card--pad" style={{ background: 'var(--c-sunk)' }} aria-label="תצוגה מקדימה">
            <p className="small faint" style={{ marginBottom: 6 }}>כך זה ייראה אצל הלקוח</p>
            <b>{title || 'כותרת'}</b><p className="small tl__note">{summary}</p><p className="tl__meta">{dateTime(new Date().toISOString())}</p>
          </div>
        ) : null}
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

function DismissDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [reason, setReason] = useState('');
  return (
    <Dialog open onClose={onClose} title="סגירת הצעה" footer={<><Button variant="primary" busy={pending} disabled={reason.trim().length < 2}
      onClick={async () => { const r = await run(() => suggestionAct(id, 'dismiss', reason), { ok: 'נסגר' }); if (r.ok) onClose(); }}>סגירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <Field label="למה לא רלוונטי?" error={error}>{(a) => <Input {...a} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />}</Field>
    </Dialog>
  );
}
