import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ASSET_KIND, HEALTH, PAYER, date, dateShort, ils, relDay, time } from '@/lib/crm/format';
import type { Dashboard } from '@/lib/crm/types';
import { ReminderButtons, TaskCheck } from '../_components/bits';
import { PushCard } from '@/components/push/PushCard';
import { pushKey } from '@/server/push';
import { load } from '../_lib/load';

export const metadata: Metadata = { title: 'היום' };
export const dynamic = 'force-dynamic';

function Section({ title, tone, count, children, more, className = '', hide }: { title: string; tone?: 'err' | 'warn' | 'lime'; count?: number; children: React.ReactNode; more?: { href: string; label: string }; className?: string; hide?: boolean }) {
  if (hide) return null;
  return (
    <section className={`card ${className}`} aria-labelledby={`s-${title}`}>
      <div className="card__head">
        <h2 className="h3 section-title" id={`s-${title}`}><span className={`dot${tone ? ` dot--${tone}` : ''}`} aria-hidden />{title}</h2>
        <span className="end">
          {count !== undefined ? <span className="bdg">{count}</span> : null}
          {more ? <Link className="cb cb--ghost cb--sm" href={more.href}>{more.label}<ArrowLeft aria-hidden /></Link> : null}
        </span>
      </div>
      {children}
    </section>
  );
}

const ok = (t: string) => <p className="empty small muted" style={{ padding: '16px 24px' }}>{t}</p>;

export default async function TodayPage() {
  const r = await load<Dashboard>('crm_dashboard');
  if (!r.ok) return <div className="alert alert--err" role="alert">{r.error}</div>;
  const d = r.data;
  const calls = d.today.reminders.length + d.today.leadCalls.length;
  const urgent = d.sitesDown.filter((s) => s.health === 'down').length + d.overdue.length;
  const nothing = !d.sitesDown.length && !d.overdue.length && !calls && !d.today.tasks.length && !d.newLeads.length && !d.stuck.length
    && !d.money.late.length && !d.renewals.length && !d.maintenance.length;
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  const hello = hour < 12 ? 'בוקר טוב' : hour < 17 ? 'צהריים טובים' : 'ערב טוב';

  return (
    <>
      <div className="dash-hero">
        <div className="stack" style={{ gap: 6 }}>
          <span className="eyebrow">{hello} · {new Date().toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', weekday: 'long', day: 'numeric', month: 'long' })}</span>
          <h1>
            {urgent ? (urgent === 1 ? 'דבר אחד דחוף היום' : `${urgent} דברים דחופים היום`)
              : d.newLeads.length ? (d.newLeads.length === 1 ? 'ליד חדש מחכה לשיחה' : `${d.newLeads.length} לידים חדשים מחכים לשיחה`)
              : calls ? (calls === 1 ? 'שיחה אחת להחזיר היום' : `${calls} שיחות להחזיר היום`)
              : nothing ? 'הכול מטופל' : 'אין משהו דחוף'}
          </h1>
        </div>
        <nav className="pipe pipe--4" aria-label="סיכום">
          <Link href="/crm/leads" data-hot={d.newLeads.length > 0}><b>{d.newLeads.length}</b><span>לידים חדשים</span></Link>
          <Link href="/crm/tasks?view=today" data-hot={calls > 0}><b>{calls}</b><span>לחזור היום</span></Link>
          <Link href="/crm/tasks?view=overdue" data-hot={d.overdue.length > 0}><b>{d.overdue.length}</b><span>באיחור</span></Link>
          <Link href="/crm/finance" data-hot={d.money.late.length > 0}><b className="num">{ils(d.money.late.reduce((s, c) => s + c.balanceAgorot, 0))}</b><span>חובות באיחור</span></Link>
        </nav>
      </div>
      <PushCard publicKey={pushKey()} compact />

      <div className="dash">
        {d.sitesDown.length ? (
          <Section title="אתרים שדורשים בדיקה" tone="err" count={d.sitesDown.length} className="span-12" more={{ href: '/crm/sites', label: 'לכל האתרים' }}>
            <div className="list">
              {d.sitesDown.map((s) => (
                <Link key={s.id} href={`/crm/sites/${s.id}`} className="li">
                  <span className="li__main"><span className="li__title">{s.name} · <bdi dir="ltr">{s.url.replace('https://', '')}</bdi></span>
                    <span className="li__sub">{s.clientName} · בדיקה אחרונה {s.lastProbeAt ? `${relDay(s.lastProbeAt)} ${time(s.lastProbeAt)}` : 'לא בוצעה'}</span></span>
                  <span className={`bdg ${s.health === 'down' ? 'bdg--err' : 'bdg--warn'}`}>{s.monitorStale && s.health !== 'down' ? 'ניטור לא עדכני' : HEALTH[s.health]}</span>
                </Link>
              ))}
            </div>
          </Section>
        ) : null}

        <Section title="באיחור" hide={!d.overdue.length} tone="err" count={d.overdue.length} more={{ href: '/crm/tasks?view=overdue', label: 'כל המשימות' }}>
          {d.overdue.length ? <div className="list">{d.overdue.slice(0, 8).map((t) => (
            <div key={t.id} className="li">
              <TaskCheck id={t.id} done={false} title={t.title} />
              <span className="li__main"><span className="li__title">{t.title}</span>
                <span className="li__sub"><b style={{ color: 'var(--c-err)', fontWeight: 500 }}>{relDay(t.dueAt)}</b>{t.clientName ? ` · ${t.clientName}` : ''}{t.projectTitle ? ` · ${t.projectTitle}` : ''}</span></span>
              {t.projectId ? <Link className="cb cb--ghost cb--sm" href={`/crm/projects/${t.projectId}`} aria-label={`לפרויקט ${t.projectTitle}`}><ArrowLeft aria-hidden /></Link> : null}
            </div>))}</div> : ok('אין משימות באיחור.')}
        </Section>

        <Section title="לחזור היום" hide={!calls} tone="lime" count={calls} more={{ href: '/crm/tasks?view=today', label: 'היום' }}>
          {calls ? <div className="list">
            {d.today.reminders.map((r) => (
              <div key={r.id} className="li">
                <span className="li__main"><span className="li__title">{r.label}</span>
                  <span className="li__sub">{r.clientName ? <Link className="link" href={`/crm/clients/${r.clientId}`}>{r.clientName}</Link> : 'תזכורת'} · {relDay(r.dueAt)} {time(r.dueAt)}</span></span>
                <ReminderButtons id={r.id} />
              </div>
            ))}
            {d.today.leadCalls.map((l) => (
              <Link key={l.id} href={`/crm/leads?open=${l.id}`} className="li">
                <span className="li__main"><span className="li__title">{l.name}</span><span className="li__sub">ליד · {l.nextAction ?? 'לחזור'} · {relDay(l.at)} {time(l.at)}</span></span>
                <span className="bdg bdg--line">ליד</span>
              </Link>
            ))}
          </div> : ok('אין שיחות או תזכורות להיום.')}
        </Section>

        <Section title="פרויקטים תקועים" hide={!d.stuck.length} tone="warn" count={d.stuck.length} more={{ href: '/crm/projects', label: 'קנבן' }}>
          {d.stuck.length ? <div className="list">{d.stuck.map((p) => (
            <Link key={p.id} href={`/crm/projects/${p.id}`} className="li">
              <span className="li__main"><span className="li__title">{p.title} · {p.clientName}</span>
                <span className="why">{p.flags.map((f) => f.code === 'waiting' ? `מחכה ללקוח: ${f.reason}` : f.code === 'overdue' ? `עבר הדדליין (${date(p.dueOn)})` : `לא זז מאז ${dateShort(p.lastProgressAt)}`).join(' · ')}</span></span>
              <span className="bdg">{p.currentStage?.label ?? '—'}</span>
            </Link>))}</div> : ok('כל הפרויקטים מתקדמים.')}
        </Section>

        <Section title="לידים חדשים" hide={!d.newLeads.length && !d.wonNotConverted.length} count={d.newLeads.length} more={{ href: '/crm/leads', label: 'לכל הלידים' }}>
          {d.newLeads.length ? <div className="list">{d.newLeads.map((l) => (
            <Link key={l.id} href={`/crm/leads?open=${l.id}`} className="li">
              <span className="li__main"><span className="li__title">{l.name}</span><span className="li__sub">{relDay(l.createdAt)}{l.message ? ` · ${l.message}` : ''}</span></span>
              <span className="bdg bdg--lime">חדש</span>
            </Link>))}</div> : ok('אין לידים שלא טופלו.')}
          {d.wonNotConverted.length ? (
            <div className="card__body" style={{ borderTop: '1px solid var(--c-line)' }}>
              <p className="small">{d.wonNotConverted.length} לידים שנסגרו מחכים לתיק לקוח: {d.wonNotConverted.slice(0, 3).map((l, i) => (
                <span key={l.id}>{i ? ', ' : ''}<Link className="link" href={`/crm/leads?open=${l.id}`}>{l.name}</Link></span>))}</p>
            </div>) : null}
        </Section>

        <Section title="כסף" hide={!d.money.late.length && !d.money.dueSoon.length} tone={d.money.late.length ? 'err' : undefined} count={d.money.late.length + d.money.dueSoon.length} more={{ href: '/crm/finance', label: 'כספים' }}>
          {d.money.late.length || d.money.dueSoon.length ? <div className="list">
            {[...d.money.late, ...d.money.dueSoon].map((c) => (
              <Link key={c.id} href={`/crm/finance?charge=${c.id}`} className="li">
                <span className="li__main"><span className="li__title">{c.clientName} · {c.title}</span>
                  <span className="li__sub">{c.late ? <b style={{ color: 'var(--c-err)', fontWeight: 500 }}>באיחור מ־{date(c.dueOn)}</b> : `לתשלום ${relDay(c.dueOn)}`}{c.paidAgorot ? ` · שולם ${ils(c.paidAgorot)}` : ''}</span></span>
                <span className="num">{ils(c.balanceAgorot)}</span>
              </Link>))}
          </div> : ok('אין חיובים באיחור או קרובים.')}
        </Section>

        <Section title="חידושים ב־30 יום" hide={!d.renewals.length && !d.missingRenewalDates} tone={d.renewals.some((a) => (a.daysLeft ?? 99) <= 7) ? 'err' : undefined} count={d.renewals.length}>
          {d.renewals.length ? <div className="list">{d.renewals.map((a) => (
            <Link key={a.id} href={`/crm/sites/${a.siteId}`} className="li">
              <span className="li__main"><span className="li__title">{ASSET_KIND[a.kind]} · <bdi dir="ltr">{a.label}</bdi></span>
                <span className="li__sub">{a.clientName} · משלם: {PAYER[a.payer ?? 'unknown']}{a.provider ? ` · ${a.provider}` : ''}</span></span>
              <span className={`bdg ${(a.daysLeft ?? 99) <= 7 ? 'bdg--err' : 'bdg--warn'}`}>{(a.daysLeft ?? 0) < 0 ? 'פג' : `${a.daysLeft} ימים`}</span>
            </Link>))}</div> : ok('אין חידושים קרובים.')}
          {d.missingRenewalDates ? <p className="small muted" style={{ padding: '0 24px 16px' }}>ל־{d.missingRenewalDates} נכסים אין תאריך חידוש. נדרש תאריך.</p> : null}
        </Section>

        <Section title="תחזוקה: שבוע בלי עדכון" hide={!d.maintenance.length} count={d.maintenance.length} more={{ href: '/crm/sites', label: 'אתרים' }}>
          {d.maintenance.length ? <div className="list">{d.maintenance.map((s) => (
            <Link key={s.id} href={`/crm/sites/${s.id}`} className="li">
              <span className="li__main"><span className="li__title">{s.name}</span><span className="li__sub">{s.clientName} · {s.daysSinceUpdate} ימים מהעדכון האחרון</span></span>
              <span className="bdg bdg--line">הצעות בדיקה</span>
            </Link>))}</div> : ok('כל האתרים בתחזוקה עודכנו השבוע.')}
        </Section>

        {d.clientUpdates.length || d.portalPending ? (
          <Section title="מהלקוחות" tone="lime" count={d.clientUpdates.length} className="span-12">
            <div className="list">
              {d.portalPending ? <Link href="/crm/settings?tab=portal" className="li"><span className="li__main"><span className="li__title">{d.portalPending} חשבונות פורטל ממתינים לשיוך</span>
                <span className="li__sub">בדוק מול פרטי הקשר המוכרים ושייך ללקוח</span></span><span className="bdg bdg--ink">לשיוך</span></Link> : null}
              {d.clientUpdates.map((u) => (
                <Link key={u.id} href={u.projectId ? `/crm/projects/${u.projectId}` : `/crm/clients/${u.clientId}`} className="li">
                  <span className="li__main"><span className="li__title">{u.note}</span><span className="li__sub">{u.clientName} · {relDay(u.at)} {time(u.at)}</span></span>
                </Link>))}
            </div>
          </Section>
        ) : null}
      </div>
    </>
  );
}
