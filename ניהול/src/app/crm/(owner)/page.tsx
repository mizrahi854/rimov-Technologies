import { ArrowLeft, ArrowUpLeft, CircleAlert, Clock3, Plus, Target, TrendingUp, TriangleAlert } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { CrmLead, ProjectKit } from '@/lib/crm/flow';
import { LEAD_GROUPS, TEMP } from '@/lib/crm/flow';
import { ASSET_KIND, HEALTH, date, ils, isoDay, relDay, time } from '@/lib/crm/format';
import type { Dashboard, Finance, Project, Reminder, Task } from '@/lib/crm/types';
import type { Live } from '@/lib/site/analytics';
import { PushCard } from '@/components/push/PushCard';
import { adminList } from '@/server/agreements/data';
import { pushKey } from '@/server/push';
import { load } from '../_lib/load';
import { DayPanel, FollowUps, type DayItem, type Ring } from './DayPanel';
import { RemindButton } from './RemindButton';
import './today.css';

export const metadata: Metadata = { title: 'היום' };
export const dynamic = 'force-dynamic';

const DAY = 86_400_000;
const NAMES = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const plus = (iso: string, d: number) => new Date(Date.parse(iso + 'T12:00:00Z') + d * DAY).toISOString().slice(0, 10);
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

export default async function TodayPage() {
  const [r, l, f, p, t, agreements, live] = await Promise.all([
    load<Dashboard>('crm_dashboard'), load<CrmLead[]>('crm_leads'), load<Finance>('crm_finance', { p_year: null }),
    load<Project[]>('crm_projects_list', { p_status: 'open' }), load<{ tasks: Task[]; reminders: Reminder[] }>('crm_tasks_list', { p_view: 'open' }),
    adminList().catch(() => []), load<Live>('analytics_live', { p_limit: 1 }),
  ]);
  if (!r.ok) return <div className="alert alert--err" role="alert">{r.error}</div>;
  const d = r.data;
  const leads = l.ok ? l.data : [];
  const projects = p.ok ? p.data : [];
  const kits = await Promise.all(projects.slice(0, 12).map((x) => load<ProjectKit>('crm_kit_get', { p_project: x.id })));

  /* money */
  const year = f.ok ? f.data.year : new Date().getFullYear();
  const got = f.ok ? f.data.months.reduce((s, m) => s + m.receivedAgorot, 0) : 0;
  const due = f.ok ? f.data.openAgorot : 0;
  const lateSum = f.ok ? f.data.lateAgorot : 0;
  const charges = f.ok ? f.data.charges.filter((c) => !c.cancelledAt) : [];
  const openN = charges.filter((c) => c.balanceAgorot > 0).length;
  const all = got + due;

  /* leads */
  const open = leads.filter((x) => x.status !== 'won' && x.status !== 'irrelevant');
  const won = leads.filter((x) => x.status === 'won').length;
  const closed = won + leads.filter((x) => x.status === 'irrelevant').length;
  const stages = LEAD_GROUPS.filter((g) => g.status !== 'won' && g.status !== 'irrelevant').map((g) => ({ ...g, n: open.filter((x) => x.status === g.status).length }));
  const top = Math.max(...stages.map((s) => s.n));
  const topAt = top ? stages.findIndex((s) => s.n === top) : -1;
  const temps = [...TEMP.map((x) => ({ label: x.label, n: open.filter((o) => o.temp === x.id).length })), { label: 'לא סומן', n: open.filter((o) => !o.temp).length }];

  /* the day */
  const now = d.generatedAt;
  const today = isoDay(now);
  const sun = plus(today, -new Date(today + 'T12:00:00Z').getUTCDay());
  const week = NAMES.map((name, i) => { const iso = plus(sun, i); return { iso, name, num: Number(iso.slice(8)) }; });
  const late = (at: string) => Date.parse(at) < Date.parse(now);
  const items: (DayItem & { at: string })[] = [
    ...(t.ok ? t.data.tasks.filter((x) => x.dueAt).map((x) => ({ id: x.id, kind: 'task' as const, title: x.title, day: isoDay(x.dueAt!), late: late(x.dueAt!), sub: `${relDay(x.dueAt)}${x.clientName ? ` · ${x.clientName}` : ''}`, href: x.projectId ? `/crm/projects/${x.projectId}` : '/crm/tasks', at: x.dueAt! })) : []),
    ...(t.ok ? t.data.reminders.map((x) => ({ id: x.id, kind: 'reminder' as const, title: x.label, day: isoDay(x.dueAt), late: late(x.dueAt), sub: `${relDay(x.dueAt)} ${time(x.dueAt)}${x.clientName ? ` · ${x.clientName}` : ''}`, href: x.projectId ? `/crm/projects/${x.projectId}` : x.clientId ? `/crm/clients/${x.clientId}` : '/crm/tasks', at: x.dueAt })) : []),
    ...open.filter((x) => x.nextActionAt).map((x) => ({ id: x.id, kind: 'lead' as const, title: x.contactName || x.businessName || x.phone || 'ליד', day: isoDay(x.nextActionAt!), late: late(x.nextActionAt!), sub: `${x.nextAction || 'לחזור'} · ${relDay(x.nextActionAt)} ${time(x.nextActionAt)}`, href: `/crm/leads?open=${x.id}`, at: x.nextActionAt! })),
    ...open.filter((x) => x.status === 'new' && !x.nextActionAt).map((x) => ({ id: x.id, kind: 'lead' as const, title: x.contactName || x.businessName || x.phone || 'ליד', day: today, late: false, sub: `ליד חדש · נכנס ${relDay(x.createdAt)}`, href: `/crm/leads?open=${x.id}`, at: x.createdAt })),
  ].sort((a, b) => a.day.localeCompare(b.day) || a.at.localeCompare(b.at));

  /* where the open projects stand */
  const N = kits.length;
  const firstN = projects.slice(0, 12);
  const kit = kits.map((k) => (k.ok ? k.data : null));
  const rings: Ring[] = [
    { label: 'שאלון', done: kit.filter((k) => k?.brief?.answeredAt).length, total: N },
    { label: 'הסכם', done: firstN.filter((x) => agreements.some((a) => a.projectId === x.id && a.status === 'completed')).length, total: N },
    { label: 'הדמיות', done: kit.filter((k) => k?.mockups?.images.length).length, total: N },
    { label: 'שולם', done: firstN.filter((x) => { const c = charges.filter((y) => y.projectId === x.id); return c.length > 0 && c.every((y) => y.balanceAgorot <= 0); }).length, total: N },
  ];
  const lead = [...projects].sort((a, b) => (b.priceAgorot ?? 0) - (a.priceAgorot ?? 0))[0];

  /* everything that needs a look, in one list */
  const checks = [
    ...d.sitesDown.map((s) => ({ k: 's' + s.id, title: s.name, sub: s.clientName, tag: s.monitorStale && s.health !== 'down' ? 'ניטור לא עדכני' : HEALTH[s.health], bad: s.health === 'down', href: `/crm/sites/${s.id}` })),
    ...d.stuck.map((x) => ({ k: 'p' + x.id, title: x.title, sub: x.clientName, tag: x.flags.map((g) => (g.code === 'waiting' ? 'מחכה ללקוח' : g.code === 'overdue' ? 'עבר הדדליין' : `לא זז מאז ${date(x.lastProgressAt)}`)).join(' · '), bad: x.flags.some((g) => g.code === 'overdue'), href: `/crm/projects/${x.id}` })),
    ...d.money.late.map((c) => ({ k: 'c' + c.id, title: `${c.clientName} · ${c.title}`, sub: `באיחור מ־${date(c.dueOn)}`, tag: ils(c.balanceAgorot), bad: true, href: `/crm/finance?charge=${c.id}` })),
    ...d.money.dueSoon.map((c) => ({ k: 'd' + c.id, title: `${c.clientName} · ${c.title}`, sub: `לתשלום ${relDay(c.dueOn)}`, tag: ils(c.balanceAgorot), bad: false, href: `/crm/finance?charge=${c.id}` })),
    ...d.renewals.map((a) => ({ k: 'r' + a.id, title: `חידוש ${ASSET_KIND[a.kind]} · ${a.label}`, sub: a.clientName, tag: (a.daysLeft ?? 0) < 0 ? 'פג' : `${a.daysLeft} ימים`, bad: (a.daysLeft ?? 99) <= 7, href: `/crm/sites/${a.siteId}` })),
    ...d.maintenance.map((s) => ({ k: 'm' + s.id, title: s.name, sub: s.clientName, tag: `${s.daysSinceUpdate} ימים בלי עדכון`, bad: false, href: `/crm/sites/${s.id}` })),
    ...d.wonNotConverted.map((x) => ({ k: 'w' + x.id, title: x.name, sub: 'ליד שנסגר', tag: 'לפתוח תיק לקוח', bad: false, href: `/crm/leads?open=${x.id}` })),
    ...(d.missingRenewalDates ? [{ k: 'dates', title: `ל־${d.missingRenewalDates} נכסים אין תאריך חידוש`, sub: 'דומיינים ואחסון', tag: 'להשלים', bad: false, href: '/crm/sites' }] : []),
    ...(d.portalPending ? [{ k: 'portal', title: `${d.portalPending} חשבונות פורטל`, sub: 'נרשמו ומחכים לאישור שלך', tag: 'לאשר', bad: false, href: '/crm/settings?tab=portal' }] : []),
    ...d.clientUpdates.map((u) => ({ k: 'u' + u.id, title: u.note, sub: `${u.clientName} · ${relDay(u.at)}`, tag: 'מהלקוח', bad: false, href: u.projectId ? `/crm/projects/${u.projectId}` : `/crm/clients/${u.clientId}` })),
  ];

  return (
    <div className="today">
      <PushCard publicKey={pushKey()} compact />
      <div className="today__g">
        <section className="td td--hero">
          <div className="td__h">
            <div><small>נכנס השנה · {year}</small><h1>לסגור את השנה <em>חזק</em></h1></div>
            <div className="td__acts">
              {live.ok ? <Link className="online" href="/site/analytics"><i data-on={live.data.active > 0} aria-hidden />{live.data.active} באתר עכשיו</Link> : null}
              <RemindButton />
              <Link className="cb cb--primary" href="/crm/leads?new=1"><Plus aria-hidden />ליד חדש</Link>
            </div>
          </div>
          <p className="big"><b className="num">{ils(got)}</b>{all > 0 ? <span className="up"><TrendingUp size={15} aria-hidden />{pct(got, all)}% נגבה</span> : null}</p>
          <div className="goal" role="img" aria-label={all > 0 ? `נכנסו ${ils(got)} מתוך ${ils(all)}` : 'עוד אין חיובים השנה'}>
            <i style={{ width: `${all > 0 ? (got / all) * 83 : 0}%` }} />
            {all > 0 ? <span>צפוי {ils(all)}</span> : null}
          </div>
          <div className="minis">
            <Link href="/crm/finance"><i><Clock3 size={19} aria-hidden /></i><span>פתוח לגבייה</span><b className="num">{ils(due)}</b><small>{openN === 1 ? 'חיוב אחד' : `${openN} חיובים`}</small></Link>
            <Link href="/crm/finance"><i><CircleAlert size={19} aria-hidden /></i><span>באיחור</span><b className="num">{ils(lateSum)}</b><small>{lateSum ? 'צריך להתקשר' : 'אין חובות'}</small></Link>
            <Link href="/crm/leads"><i><Target size={19} aria-hidden /></i><span>אחוז סגירה</span><b className="num">{closed ? `${pct(won, closed)}%` : '—'}</b><small>{won} נסגרו מתוך {closed}</small></Link>
          </div>
        </section>

        <DayPanel items={items} week={week} today={today} rings={rings} label={new Date(now).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', weekday: 'long', day: 'numeric', month: 'long' })} />

        <section className="td td--pipe" aria-label="לידים לפי שלב">
          <div className="td__h"><div><h2>לידים לפי שלב</h2><b className="mid">{open.length}</b></div>
            <Link className="td__o" href="/crm/leads" aria-label="לכל הלידים"><ArrowUpLeft size={20} aria-hidden /></Link></div>
          <ul className="ovals">{stages.map((s, i) => (
            <li key={s.status} data-top={i === topAt}>{i === topAt ? <span className="ovals__tip"><b>{s.n}</b>{s.n === 1 ? 'ליד' : 'לידים'}</span> : s.n ? <span className="ovals__n">{s.n}</span> : null}
              <i style={{ height: 46 + (top ? (s.n / top) * 48 : 0) }} aria-hidden /><small>{s.label}</small><span className="sr">{s.n}</span></li>))}</ul>
        </section>

        <section className="td td--hot" aria-label="לידים חמים">
          <div className="td__h"><h2>לידים חמים</h2><Link className="td__o" href="/crm/leads" aria-label="ללידים"><ArrowUpLeft size={20} aria-hidden /></Link></div>
          <p className="hotn"><b>{temps[0]!.n}</b><span>מתוך {open.length}<br />לידים פתוחים</span></p>
          <ul>{temps.map((x) => <li key={x.label}><span>{x.label}</span><i aria-hidden><u style={{ width: `${pct(x.n, open.length)}%` }} /></i><b>{x.n}</b></li>)}</ul>
        </section>

        <section className="td td--team" aria-label="פרויקטים">
          <div className="td__h"><div><h2>פרויקטים</h2><small>{projects.length === 1 ? 'אחד פתוח' : `${projects.length} פתוחים`}</small></div>
            <Link className="td__o" href="/crm/projects" aria-label="לכל הפרויקטים"><ArrowUpLeft size={20} aria-hidden /></Link></div>
          {projects.length ? <ul className="team">{projects.slice(0, 4).map((x) => {
            const v = pct(x.stagesDone, x.stageCount);
            return <li key={x.id}><Link href={`/crm/projects/${x.id}`}><i className="ava" aria-hidden>{x.clientName.trim().charAt(0)}</i><span><b>{x.title}</b><small>{x.clientName} · {x.currentStage?.label ?? 'הושלם'}</small></span>
              <u aria-hidden><s style={{ width: `${v}%` }} /></u><em>{v}%</em></Link></li>;
          })}</ul> : <p className="td__none">עוד אין פרויקט פתוח. ליד שנסגר פותח אחד.</p>}
        </section>

        <FollowUps items={items} today={today} week={plus(today, 7)} month={plus(today, 30)} />

        {lead ? (
          <section className="td td--dark" aria-label="הפרויקט הגדול">
            <div className="td__h"><small><TrendingUp size={16} aria-hidden />{lead.priceAgorot ? 'הפרויקט הגדול' : 'הפרויקט הפעיל'}</small><i className="ava" aria-hidden>{lead.clientName.trim().charAt(0)}</i></div>
            <h2>{lead.title}</h2><p>{lead.clientName}</p>
            <div className="segs" aria-hidden>{Array.from({ length: lead.stageCount }, (_, i) => <i key={i} data-s={i < lead.stagesDone ? 'done' : i === lead.stagesDone ? 'now' : ''} />)}</div>
            <div className="dark__f"><div><small>{lead.currentStage?.label ?? 'הושלם'}</small><b className="num">{lead.priceAgorot ? ils(lead.priceAgorot) : `${lead.stagesDone}/${lead.stageCount}`}</b></div>
              <Link href={`/crm/projects/${lead.id}`}>לפרויקט<ArrowLeft size={17} aria-hidden /></Link></div>
          </section>
        ) : null}

        {checks.length ? (
          <section className="td td--wide" aria-label="דורש בדיקה">
            <div className="td__h"><h2>דורש בדיקה</h2><span className="cnt">{checks.length}</span></div>
            <ul className="due due--2">{checks.slice(0, 12).map((c) => (
              <li key={c.k}><i data-bad={c.bad} aria-hidden><TriangleAlert size={18} strokeWidth={1.9} /></i><Link href={c.href}><b>{c.title}</b><small>{c.sub}</small></Link><span className="due__tag" data-bad={c.bad}>{c.tag}</span></li>))}</ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
