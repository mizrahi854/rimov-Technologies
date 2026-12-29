import type { Metadata } from 'next';
import { PushCard } from '@/components/push/PushCard';
import type { CrmLead } from '@/lib/crm/flow';
import { date, ils, isoDay, relDay, time } from '@/lib/crm/format';
import { ideaFor, type Morning } from '@/lib/crm/morning';
import { daysTo } from '@/lib/crm/shelf';
import type { Dashboard, Reminder, ShelfItem, Task } from '@/lib/crm/types';
import { pushKey } from '@/server/push';
import { load } from '../../_lib/load';
import { MorningView, type MorningRow } from './MorningView';
import '../today.css';
import './morning.css';

export const metadata: Metadata = { title: 'סיכום בוקר' };
export const dynamic = 'force-dynamic';

export default async function MorningPage() {
  const [m, d, t, l, a] = await Promise.all([
    load<Morning>('crm_morning_get'), load<Dashboard>('crm_dashboard'),
    load<{ tasks: Task[]; reminders: Reminder[] }>('crm_tasks_list', { p_view: 'open' }), load<CrmLead[]>('crm_leads'),
    load<ShelfItem[]>('crm_shelf_list', { p_area: 'asset' }),
  ]);
  const bad = [m, d, t, l].find((x) => !x.ok);
  if (!m.ok || !d.ok || !t.ok || !l.ok) return <div className="alert alert--err" role="alert">{bad && !bad.ok ? bad.error : ''}</div>;

  const now = d.data.generatedAt;
  const today = isoDay(now);
  const byDue = (x: { dueAt: string | null }, y: { dueAt: string | null }) => (x.dueAt ?? '9').localeCompare(y.dueAt ?? '9');
  const tasks: MorningRow[] = [
    ...[...t.data.reminders].filter((x) => isoDay(x.dueAt) <= today).sort(byDue).map((x) => ({ id: x.id, kind: 'reminder' as const, title: x.label, late: isoDay(x.dueAt) < today,
      sub: [`${relDay(x.dueAt)} ${time(x.dueAt)}`, x.clientName].filter(Boolean).join(' · '), href: '/crm/tasks' })),
    ...[...t.data.tasks].sort(byDue).map((x) => ({ id: x.id, kind: 'task' as const, title: x.title, late: !!x.dueAt && isoDay(x.dueAt) < today,
      sub: [x.dueAt ? relDay(x.dueAt) : 'בלי תאריך', x.clientName].filter(Boolean).join(' · '), href: x.projectId ? `/crm/projects/${x.projectId}` : '/crm/tasks' })),
  ];
  const leads: MorningRow[] = l.data.filter((x) => x.status !== 'won' && x.status !== 'irrelevant' && x.nextActionAt && isoDay(x.nextActionAt) <= today)
    .sort((x, y) => x.nextActionAt!.localeCompare(y.nextActionAt!))
    .map((x) => ({ id: x.id, kind: 'lead', title: x.businessName || x.contactName || x.phone || 'ליד', late: isoDay(x.nextActionAt!) < today, sub: `${x.nextAction || 'לחזור'} · ${relDay(x.nextActionAt)}`, href: `/crm/leads?open=${x.id}` }));
  const look: MorningRow[] = [
    ...d.data.sitesDown.map((x) => ({ id: `s${x.id}`, title: x.name, sub: 'האתר לא עונה', late: true, href: `/crm/sites/${x.id}` })),
    ...d.data.clientUpdates.map((x) => ({ id: `u${x.id}`, title: x.note, sub: `${x.clientName} · ${relDay(x.at)}`, late: false, href: x.projectId ? `/crm/projects/${x.projectId}` : `/crm/clients/${x.clientId}` })),
    ...d.data.money.late.map((x) => ({ id: `c${x.id}`, title: `${x.clientName} · ${x.title}`, sub: `${ils(x.balanceAgorot)} באיחור מ־${date(x.dueOn)}`, late: true, href: `/crm/finance?charge=${x.id}` })),
    ...d.data.money.dueSoon.map((x) => ({ id: `d${x.id}`, title: `${x.clientName} · ${x.title}`, sub: `${ils(x.balanceAgorot)} · ${relDay(x.dueOn)}`, late: false, href: `/crm/finance?charge=${x.id}` })),
    ...d.data.stuck.map((x) => ({ id: `p${x.id}`, title: x.title, sub: `${x.clientName} · ${x.flags.some((f) => f.code === 'overdue') ? 'עבר התאריך' : 'לא התקדם'}`, late: x.flags.some((f) => f.code === 'overdue'), href: `/crm/projects/${x.id}` })),
    ...(a.ok ? a.data : []).filter((x) => x.renewsOn && daysTo(x.renewsOn, today) >= 0 && daysTo(x.renewsOn, today) <= 7).map((x) => ({ id: `a${x.id}`, title: x.title, sub: `מתחדש ${relDay(x.renewsOn)}`, late: false, href: '/crm/assets' })),
  ].map((x) => ({ ...x, kind: 'look' as const }));

  return (
    <>
      <PushCard publicKey={pushKey()} compact />
      <MorningView morning={m.data} idea={ideaFor(today, m.data.skip)} tasks={tasks} leads={leads} look={look}
        day={new Date(now).toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', weekday: 'long', day: 'numeric', month: 'long' })} />
    </>
  );
}
