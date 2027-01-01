import type { ProjectKind } from './types';

// ─── Calendar ───
export type CalCategory = 'meeting' | 'call' | 'task' | 'delivery' | 'payment' | 'renewal' | 'content' | 'marketing' | 'goal' | 'personal';
export type CalSource = 'event' | 'project' | 'task' | 'reminder' | 'lead' | 'charge' | 'income' | 'retainer' | 'asset' | 'content' | 'goal';
export interface RawEvent { id: string; title: string; category: CalCategory; starts_at: string; ends_at: string | null; all_day: boolean; place: string | null; note: string | null; client_id: string | null; project_id: string | null; repeat: Repeat; repeat_until: string | null; remind: number[] }
export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export interface CalItem {
  key: string; source: CalSource; id: string; title: string; category: CalCategory; day: string; endDay: string; at: string | null; time: string | null;
  clientId: string | null; clientName: string | null; projectId: string | null; note: string | null; amountAgorot: number | null; path: string; done: boolean; movable: boolean; event: RawEvent | null;
}
export interface Ref { id: string; name: string; clientId?: string }
export interface Calendar { today: string; items: CalItem[]; feed: string | null; clients: Ref[]; projects: Ref[] }
export const CATEGORY: Record<CalCategory, { label: string; color: string }> = {
  meeting: { label: 'פגישות', color: '#2f6fdb' }, call: { label: 'שיחות', color: '#0f8f86' }, delivery: { label: 'מסירות', color: '#e8603f' }, task: { label: 'משימות', color: '#6b6873' },
  payment: { label: 'תשלומים', color: '#1c7a46' }, renewal: { label: 'חידושים', color: '#a3661b' }, content: { label: 'תוכן', color: '#b23a8a' }, marketing: { label: 'שיווק', color: '#7a4fc9' },
  goal: { label: 'יעדים', color: '#111114' }, personal: { label: 'אישי', color: '#5b7d1e' },
};
export const REPEAT: Record<Repeat, string> = { none: 'לא חוזר', daily: 'כל יום', weekly: 'כל שבוע', monthly: 'כל חודש', yearly: 'כל שנה' };
export const REMIND: [number, string][] = [[0, 'בזמן האירוע'], [60, 'שעה לפני'], [1440, 'יום לפני'], [2880, 'יומיים לפני'], [10080, 'שבוע לפני']];

export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const dow = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
export const weekOf = (day: string) => { const s = addDays(day, -dow(day)); return Array.from({ length: 7 }, (_, i) => addDays(s, i)); };
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
export const monthEnd = (day: string) => addDays(`${addMonths(day, 1).slice(0, 7)}-01`, -1);
export function addMonths(day: string, n: number) {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last), 12)).toISOString().slice(0, 10);
}
/** The weeks a month is drawn with, Sunday first. */
export function monthGrid(day: string) {
  const first = `${day.slice(0, 7)}-01`, start = addDays(first, -dow(first)), last = monthEnd(day);
  return Array.from({ length: Math.ceil((daysBetween(start, last) + 1) / 7) }, (_, w) => Array.from({ length: 7 }, (_, i) => addDays(start, w * 7 + i)));
}
export const on = <T extends { day: string; endDay: string }>(items: T[], day: string) => items.filter((i) => i.day <= day && i.endDay >= day);

// ─── Notifications ───
export interface Notice { id: string; kind: string; title: string; body: string | null; path: string; at: string; readAt: string | null; snoozedUntil: string | null }
export interface NoticeRules { push: boolean; from: number; to: number; quoteDays: number; days: Record<'delivery' | 'task' | 'payment' | 'renewal' | 'content' | 'goal', number[]> }

// ─── Goals ───
export const METRIC = {
  manual: 'אני מעדכן ביד', income: 'הכנסות שהתקבלו', profit: 'רווח (הכנסות פחות הוצאות)', paying_clients: 'לקוחות משלמים', care_clients: 'לקוחות בתחזוקה חודשית', mrr: 'הכנסה חודשית קבועה', google_reviews: 'ביקורות בגוגל', reviews: 'ביקורות חדשות',
  instagram_followers: 'עוקבים באינסטגרם', new_leads: 'לידים חדשים', deals: 'עסקאות שנסגרו', projects_done: 'פרויקטים שהסתיימו', tasks_done: 'משימות שבוצעו', hours: 'שעות עבודה', content: 'תכנים שפורסמו',
} as const;
export type Metric = keyof typeof METRIC;
export const MONEY_METRIC: Metric[] = ['income', 'profit', 'mrr'];
/** How many there are now, as opposed to how many were added in the period. */
const LEVEL: Metric[] = ['care_clients', 'mrr', 'google_reviews', 'instagram_followers'];
export const PERIOD = { day: 'יומי', week: 'שבועי', month: 'חודשי', quarter: 'רבעוני', year: 'שנתי' } as const;
export type Period = keyof typeof PERIOD;
export interface Goal { id: string; title: string; scope: 'business' | 'personal'; period: Period; startsOn: string; endsOn: string; metric: Metric; unit: 'ils' | 'count'; target: number; note: string | null; achievedAt: string | null; archivedAt: string | null; value: number; start: number; series: number[] | null }
export interface Goals { today: string; year: number; years: number[]; goals: Goal[]; income: number[]; instagram: { day: string; value: number }[] }

export function goalState(g: Goal, today: string) {
  const all = daysBetween(g.startsOn, g.endsOn) + 1;
  const gone = Math.min(all, Math.max(0, daysBetween(g.startsOn, today) + 1));
  const part = gone / all, grown = g.value - g.start, need = g.target - g.start;
  const pct = Math.max(0, Math.round((g.value / g.target) * 100));
  const reached = g.value >= g.target;
  const expected = LEVEL.includes(g.metric) ? g.start + need * part : g.target * part;
  // a few days say nothing about a year
  const early = part < 0.08 || gone < Math.min(5, all);
  const forecast = gone && !early ? Math.max(g.value, Math.round(g.start + grown / part)) : null;
  const status: 'done' | 'missed' | 'future' | 'ok' | 'behind' = reached ? 'done' : today > g.endsOn ? 'missed' : today < g.startsOn ? 'future' : !early && g.value < expected * 0.85 ? 'behind' : 'ok';
  return { pct, left: Math.max(0, g.target - g.value), part, expected: Math.round(expected), forecast, status, daysLeft: Math.max(0, all - gone) };
}
export function spanOf(period: Period, day: string): [string, string] {
  if (period === 'day') return [day, day];
  if (period === 'week') { const w = weekOf(day); return [w[0]!, w[6]!]; }
  if (period === 'month') return [`${day.slice(0, 7)}-01`, monthEnd(day)];
  if (period === 'year') return [`${day.slice(0, 4)}-01-01`, `${day.slice(0, 4)}-12-31`];
  const q = Math.floor((Number(day.slice(5, 7)) - 1) / 3) * 3 + 1, from = `${day.slice(0, 4)}-${String(q).padStart(2, '0')}-01`;
  return [from, monthEnd(addMonths(from, 2))];
}

// ─── Reviews ───
export type ReviewSource = 'google' | 'b144' | 'direct' | 'other';
export const SOURCE: Record<ReviewSource, string> = { google: 'Google', b144: 'בזק B144', direct: 'ישירות אצלנו', other: 'מקור אחר' };
export interface ReviewRow { id: string; source: ReviewSource; sourceLabel: string | null; sourceUrl: string | null; name: string; business: string | null; stars: number | null; text: string; day: string; photo: string | null; state: 'new' | 'published' | 'hidden'; hiddenReason: string | null; pinned: boolean; clientId: string | null; projectId: string | null; projectTitle: string | null; verified: boolean }
export interface ReviewRequest { id: string; token: string; clientId: string; clientName: string; projectTitle: string | null; channel: string; createdAt: string; sentAt: string | null; openedAt: string | null; wentTo: string[]; receivedAt: string | null }
export interface ReviewsAll { rules: { auto: 'verified' | 'all' | 'none'; show: number; b144Url: string; links?: { label: string; url: string }[] }; google: { rating: number; total: number; at: string } | null; rating: number | null; reviews: ReviewRow[]; requests: ReviewRequest[]; clients: (Ref & { phone: string | null })[]; projects: Ref[] }

// ─── Time ───
export interface TimeProject { id: string; title: string; kind: ProjectKind; status: string; clientId: string; clientName: string; priceAgorot: number | null; plannedMinutes: number | null; minutes: number; receivedAgorot: number; waitingAgorot: number; expensesAgorot: number }
export interface TimeEntry { id: string; projectId: string; day: string; startedAt: string; endedAt: string; minutes: number; byHand: boolean; note: string | null }
export interface TimeData { today: string; running: { id: string; projectId: string; projectTitle: string; startedAt: string; note: string | null } | null; entries: TimeEntry[]; projects: TimeProject[] }
export const hm = (min: number) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}`;
/** "2:30", "2.5" or "150 דק" → minutes. */
export function parseMinutes(s: string): number | null {
  const t = s.trim();
  const c = /^(\d{1,3}):([0-5]\d)$/.exec(t); if (c) return Number(c[1]) * 60 + Number(c[2]) || null;
  const m = /^(\d{1,4})\s*דק/.exec(t); if (m) return Number(m[1]) || null;
  return /^\d{1,4}(\.\d+)?$/.test(t) ? Math.round(Number(t) * 60) || null : null;
}
/** Profit = received − documented expenses. Money that has not arrived is shown beside it, never inside it. */
export function profit(p: Pick<TimeProject, 'receivedAgorot' | 'expensesAgorot' | 'minutes' | 'plannedMinutes'>) {
  const net = p.receivedAgorot - p.expensesAgorot;
  return { net, margin: p.receivedAgorot > 0 ? Math.round((net / p.receivedAgorot) * 100) : null, perHour: p.minutes >= 15 ? Math.round(net / (p.minutes / 60)) : null, over: p.plannedMinutes && p.minutes > p.plannedMinutes ? p.minutes - p.plannedMinutes : 0 };
}
export function byGroup(list: TimeProject[], key: (p: TimeProject) => string) {
  const map = new Map<string, TimeProject & { n: number }>();
  for (const p of list) {
    const k = key(p), x = map.get(k);
    if (!x) map.set(k, { ...p, title: k, n: 1 });
    else { x.n++; x.minutes += p.minutes; x.receivedAgorot += p.receivedAgorot; x.waitingAgorot += p.waitingAgorot; x.expensesAgorot += p.expensesAgorot; }
  }
  return [...map.values()].sort((a, b) => b.receivedAgorot - a.receivedAgorot);
}

// ─── Follow-up ───
export interface Followup { kind: 'due' | 'new' | 'quote' | 'quiet' | 'reminder' | 'payment' | 'review'; type: 'lead' | 'client'; id: string; refId?: string; name: string; business: string | null; phone: string | null; email: string | null; since: string; status?: string; action: string | null; amountAgorot: number | null; chance?: number | null; lastContactAt: string | null; quoteToken?: string | null; quoteSentAt?: string | null; quoteSeenAt?: string | null; message?: string | null; path: string; last: string | null }
export const FOLLOW: Record<Followup['kind'], string> = { new: 'פנייה שלא טופלה', due: 'קבעת לחזור', reminder: 'תזכורת', quote: 'הצעה בלי תשובה', payment: 'תשלום באיחור', review: 'לבקש ביקורת', quiet: 'לא דיברתם שבוע' };
const first = (n: string) => { const f = n.trim().split(/\s+/)[0] ?? ''; return /[֐-׿a-z]/i.test(f) ? f : ''; };
/** A starting point to edit before sending. What was written in an internal summary stays inside, unless the owner adds it. */
export function draftFor(f: Followup, links: { quote?: string; review?: string } = {}) {
  const who = f.name === f.business ? '' : first(f.name);
  const hi = `היי${who ? ` ${who}` : ''}, מדברים מ־RIMOV.`;
  const body: Record<Followup['kind'], string> = {
    new: 'קיבלתי את הפנייה שלך ואשמח להבין מה צריך. מתי נוח לדבר כמה דקות?',
    due: 'קבענו שאחזור אליך. מתי נוח לדבר היום?',
    reminder: 'רציתי לבדוק איך הכול מתקדם. יש משהו שצריך ממני?',
    quote: `רציתי לשאול אם עברת על ההצעה ששלחתי${f.quoteSentAt ? '' : ' לך'}. אם משהו לא ברור או שצריך להתאים, אשמח לעבור עליה יחד.${links.quote ? `\n${links.quote}` : ''}`,
    payment: `תזכורת קטנה לגבי התשלום על ${f.action ?? 'העבודה'}. אם כבר שולם, אפשר להתעלם.`,
    review: `היה כיף לעבוד איתך על ${f.action ?? 'הפרויקט'}. אשמח לכמה מילים על העבודה, זה לוקח דקה:${links.review ? `\n${links.review}` : ''}`,
    quiet: 'לא דיברנו כמה ימים ורציתי לשאול אם זה עדיין רלוונטי. אם כן, אשמח להתקדם, ואם לא, הכול בסדר.',
  };
  return `${hi}\n${body[f.kind]}`;
}
export const LOST = ['המחיר', 'בחרו מישהו אחר', 'לא עכשיו', 'לא ענו', 'לא מתאים לנו', 'עושים לבד'];

// ─── Content ───
export type ContentKind = 'post' | 'reel' | 'story' | 'carousel' | 'article' | 'other';
export type ContentState = 'idea' | 'draft' | 'ready' | 'published';
export interface Content { id: string; title: string; kind: ContentKind; state: ContentState; publishAt: string | null; caption: string | null; assetUrl: string | null; link: string | null; campaignId: string | null; reach: number | null; likes: number | null; saves: number | null; replies: number | null; publishedAt: string | null }
export interface Campaign { id: string; name: string; goal: string | null; startsOn: string | null; endsOn: string | null; budgetAgorot: number | null; posts: number; reach: number | null; visits: number; leads: number }
export const CONTENT_KIND: Record<ContentKind, string> = { post: 'פוסט', reel: 'ריל', story: 'סטורי', carousel: 'קרוסלה', article: 'מאמר', other: 'אחר' };
export const CONTENT_STATE: Record<ContentState, string> = { idea: 'רעיון', draft: 'בהכנה', ready: 'מוכן לפרסום', published: 'פורסם' };
export const CHANNEL: Record<string, string> = { google: 'גוגל', instagram: 'אינסטגרם', facebook: 'פייסבוק', tiktok: 'טיקטוק', paid: 'ממומן', direct: 'כניסה ישירה', utm: 'קישור מסומן', referral: 'אתר אחר', search: 'חיפוש', social: 'רשתות', email: 'מייל', other: 'אחר' };
export interface Growth { today: string; from: string; to: string; visits: number; visitors: number; channels: { name: string; n: number }[]; days: { day: string; n: number }[]; leads: number; siteLeads: number; won: number; sources: { name: string; n: number; won: number }[]; published: number; reach: number; metrics: { metric: string; day: string; value: number }[] }

// ─── CEO report ───
export interface ReportData {
  income: number; expenses: number; dealsClosed: number; newLeads: number; lostLeads: number; openQuotes: number; pipelineAgorot: number; projectsDone: string[]; upcoming: { title: string; day: string }[]; tasksNext: number; lateTasks: string[];
  unpaid: { title: string; client: string; agorot: number; day: string }[]; careClients: number; mrr: number; hours: number; reviews: number; reviewsAsked: number; sitesDown: number; marketing: Omit<Growth, 'days' | 'metrics' | 'today'>; instagram: number | null;
  goals: { title: string; unit: 'ils' | 'count'; target: number; value: number; startsOn: string; endsOn: string }[]; before: { income: number; expenses: number; dealsClosed: number; newLeads: number; hours: number; reviews: number };
}
export interface Report { id: string; period: 'week' | 'month'; startsOn: string; endsOn: string; createdAt: string; data: ReportData }
export interface Advice { text: string; href: string }
const one = (n: number, single: string, many: string) => (n === 1 ? single : `${n} ${many}`);
/** What to do next, only from numbers that are in the report. */
export function advice(r: Pick<Report, 'period' | 'endsOn' | 'data'>): Advice[] {
  const d = r.data, out: Advice[] = [], owed = d.unpaid.reduce((n, x) => n + x.agorot, 0);
  if (d.unpaid.length) out.push({ text: `לגבות ${one(d.unpaid.length, 'תשלום אחד שלא התקבל', 'תשלומים שלא התקבלו')}, ${Math.round(owed / 100).toLocaleString('he-IL')} ₪ ביחד`, href: '/crm/finance' });
  if (d.lateTasks.length) out.push({ text: `לסגור ${one(d.lateTasks.length, 'משימה אחת באיחור', 'משימות באיחור')}, להתחיל מ״${d.lateTasks[0]}״`, href: '/crm/tasks' });
  if (d.openQuotes) out.push({ text: `לחזור ל${one(d.openQuotes, 'מי שקיבל הצעה ועוד לא ענה', 'אנשים שקיבלו הצעה ועוד לא ענו')}`, href: '/crm/followup' });
  if (d.upcoming.length) out.push({ text: `לוודא שהמסירה של ״${d.upcoming[0]!.title}״ בזמן`, href: '/crm/calendar' });
  const behind = d.goals.filter((g) => { const part = (daysBetween(g.startsOn, r.endsOn) + 1) / (daysBetween(g.startsOn, g.endsOn) + 1); return part >= 0.15 && part <= 1 && g.value < g.target * part * 0.85; });
  if (behind.length) out.push({ text: `לתת דחיפה ליעד ״${behind[0]!.title}״: ${Math.round((behind[0]!.value / behind[0]!.target) * 100)}% עד עכשיו`, href: '/crm/goals' });
  if (d.projectsDone.length > d.reviewsAsked) out.push({ text: 'לבקש ביקורת ממי שהפרויקט שלו הסתיים', href: '/crm/reviews' });
  if (d.newLeads === 0) out.push({ text: 'לא נכנסו לידים: לפנות השבוע לעסקים חדשים מהרשימה', href: '/marketing' });
  else if (d.newLeads >= 3 && d.dealsClosed === 0) out.push({ text: `נכנסו ${d.newLeads} לידים ואף אחד לא נסגר: לעבור עליהם אחד אחד`, href: '/crm/leads' });
  if (!d.marketing.published) out.push({ text: 'לא פורסם תוכן: לקבוע שני פוסטים בלוח', href: '/marketing/content' });
  if (d.sitesDown) out.push({ text: `היו ${one(d.sitesDown, 'תקלה אחת', 'תקלות')} באתרים של לקוחות: לעבור על הסיבה`, href: '/crm/sites' });
  return out.slice(0, 6);
}
export function reportCsv(r: Report) {
  const d = r.data, s = (n: number) => (n / 100).toFixed(2), rows: (string | number)[][] = [['מדד', 'ערך', 'תקופה קודמת'],
    ['הכנסות', s(d.income), s(d.before.income)], ['הוצאות', s(d.expenses), s(d.before.expenses)], ['רווח', s(d.income - d.expenses), s(d.before.income - d.before.expenses)], ['לידים חדשים', d.newLeads, d.before.newLeads], ['עסקאות שנסגרו', d.dealsClosed, d.before.dealsClosed],
    ['הצעות פתוחות', d.openQuotes, ''], ['פרויקטים שהסתיימו', d.projectsDone.length, ''], ['משימות באיחור', d.lateTasks.length, ''], ['תשלומים שלא התקבלו', s(d.unpaid.reduce((n, x) => n + x.agorot, 0)), ''], ['לקוחות בתחזוקה', d.careClients, ''], ['הכנסה חודשית קבועה', s(d.mrr), ''],
    ['שעות עבודה', d.hours, d.before.hours], ['ביקורות חדשות', d.reviews, d.before.reviews], ['כניסות לאתר', d.marketing.visits, ''], ...d.goals.map((g) => [`יעד: ${g.title}`, g.unit === 'ils' ? s(g.value) : g.value, `מתוך ${g.unit === 'ils' ? s(g.target) : g.target}`])];
  // a cell that starts like a formula is kept as text
  return '﻿' + rows.map((row) => row.map((c) => { const t = String(c); return `"${(/^[=+@-]/.test(t) && !/^-?[\d.]+$/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; }).join(',')).join('\r\n');
}
export const spanLabel = (r: Pick<Report, 'period' | 'startsOn' | 'endsOn'>) => r.period === 'month' ? new Date(`${r.startsOn}T12:00:00Z`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  : `${Number(r.startsOn.slice(8))}.${Number(r.startsOn.slice(5, 7))} עד ${Number(r.endsOn.slice(8))}.${Number(r.endsOn.slice(5, 7))}.${r.endsOn.slice(0, 4)}`;

export interface WorkTemplate { kind: ProjectKind; auto: boolean; tasks: { title: string; day: number; items: string[] }[]; handover: string[] }
export const IDEA = { upgrade: 'שדרוג', design: 'עיצוב', content: 'תוכן', ux: 'חוויית משתמש' } as const;
export interface SiteIdea { id: string; kind: keyof typeof IDEA; body: string; doneAt: string | null }
