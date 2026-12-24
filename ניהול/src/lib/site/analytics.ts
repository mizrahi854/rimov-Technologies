/** Shared (server + client) types, labels and small helpers for the site analytics module. */

export interface Filters {
  from: string;
  to: string;
  channel?: string;
  campaign?: string;
  landing?: string;
  device?: string;
}

export const VIEWS = [
  { id: 'overview', label: 'סקירה' },
  { id: 'pages', label: 'עמודים' },
  { id: 'behavior', label: 'התנהגות' },
  { id: 'funnel', label: 'משפך המרות' },
  { id: 'sources', label: 'מקורות תנועה' },
  { id: 'reports', label: 'דוחות' },
  { id: 'settings', label: 'פרטיות והגדרות' },
] as const;
export type ViewId = (typeof VIEWS)[number]['id'];

export const PAGE_NAMES: Record<string, string> = {
  '/': 'דף הבית',
  '/systems': 'מערכות בהתאמה אישית',
  '/websites': 'אתרים',
  '/ecommerce': 'חנויות אונליין',
  '/work': 'עבודות ופרויקטים',
  '/privacy': 'מדיניות פרטיות',
  '/accessibility': 'הצהרת נגישות',
  '/demo': 'הדמיה',
};
export function pageName(path: string | null | undefined) {
  if (!path) return 'לא ידוע';
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return PAGE_NAMES[clean] ?? (clean.startsWith('/demo/') ? 'הדמיה' : clean);
}

export const CHANNEL_LABEL: Record<string, string> = {
  google: 'Google',
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  direct: 'כניסה ישירה',
  referral: 'אתרים מפנים',
  paid: 'קמפיינים ממומנים',
  utm: 'קישורי UTM',
};
export const CHANNEL_COLOR: Record<string, string> = {
  google: '#7c9cff',
  instagram: '#d6457f',
  facebook: '#5b7cfa',
  tiktok: '#35d3c8',
  direct: '#c9cbd1',
  referral: '#b79cff',
  paid: '#ffc24d',
  utm: '#8a5cf6',
};
export const channelLabel = (c: string | null | undefined) => CHANNEL_LABEL[c ?? ''] ?? (c || 'לא ידוע');

export const EVENT_LABEL: Record<string, string> = {
  visit: 'כניסה לאתר',
  page_view: 'צפייה בעמוד',
  click: 'לחיצה',
  cta: 'לחיצה על כפתור יצירת קשר',
  whatsapp: 'לחיצה על וואטסאפ',
  phone: 'לחיצה על טלפון',
  email: 'לחיצה על מייל',
  service_view: 'התעניינות בשירות',
  project_open: 'פתיחת פרויקט',
  form_view: 'הטופס נראה בעמוד',
  form_start: 'התחלת מילוי טופס',
  form_abandon: 'נטישת טופס',
  lead: 'פנייה התקבלה',
  video: 'צפייה בסרטון',
  scroll: 'גלילה',
  engage: 'זמן מעורבות',
};
export const DEVICE_LABEL: Record<string, string> = { mobile: 'מובייל', tablet: 'טאבלט', desktop: 'מחשב' };

export interface Kpis {
  visitors: number;
  sessions: number;
  pageviews: number;
  newVisitors: number;
  returningVisitors: number;
  avgDurationS: number;
  whatsapp: number;
  phone: number;
  email: number;
  cta: number;
  formStarts: number;
  convertedSessions: number;
  bounced: number;
  leads: number;
  conversionRate: number;
}
export interface SeriesPoint { day: string; visitors: number; sessions: number; pageviews: number; leads: number; contacts: number }
export interface Overview {
  range: { from: string; to: string; days: number; prevFrom: string; prevTo: string };
  cur: Kpis;
  prev: Kpis;
  series: SeriesPoint[];
  pages: { path: string; views: number; visitors: number }[];
  channels: { channel: string; sessions: number; visitors: number; leads: number }[];
  consent: { accept: number; reject: number };
  hasData: boolean;
  firstDataAt: string | null;
}
export interface LiveEvent { at: string; type: string; path: string | null; target: string | null; device: string | null; channel: string | null; value: number | null }
export interface Live { active: number; events: LiveEvent[]; now: string }
export interface PageRow {
  path: string; views: number; visits: number; visitors: number; engagedS: number; deepest: number;
  s25: number; s50: number; s75: number; s100: number; clicks: number; exits: number; exitRate: number; leads: number; landingConverted: number;
}
export interface PageDetail {
  path: string;
  series: { day: string; views: number; visitors: number }[];
  channels: { channel: string; sessions: number }[];
  clicks: { target: string; type: string; n: number }[];
  devices: { device: string; n: number }[];
  referrers: { referrer: string; n: number }[];
}
export interface Behavior {
  byType: { type: string; n: number }[];
  services: { target: string; n: number; visitors: number }[];
  projects: { target: string; n: number; visitors: number }[];
  ctas: { target: string; n: number; visitors: number }[];
  clicks: { target: string; n: number }[];
  contacts: { whatsapp: number; phone: number; email: number };
  scroll: { s25: number; s50: number; s75: number; s100: number; sessions: number };
  form: { viewed: number; started: number; submitted: number; abandoned: number };
  devices: { device: string; n: number }[];
}
export interface Funnel {
  stages: { key: string; n: number }[];
  started: number; abandoned: number; whatsapp: number; phone: number; email: number;
}
export interface Sources {
  channels: { channel: string; sessions: number; visitors: number; pages: number; avgS: number; leads: number; contacts: number }[];
  campaigns: { campaign: string | null; source: string | null; medium: string | null; sessions: number; leads: number }[];
  landings: { path: string; sessions: number; leads: number }[];
  referrers: { host: string; sessions: number }[];
}
export interface Options { channels: string[]; campaigns: string[]; landings: string[] }
export interface Report { group: 'day' | 'week' | 'month'; rows: { period: string; visitors: number; sessions: number; pageviews: number; avgS: number; leads: number; whatsapp: number; phone: number; email: number }[] }
export interface AnalyticsSettings { businessType: string; retentionDays: number; updatedAt: string; events: number; sessions: number; oldest: string | null }

/** Business types: which modules are relevant. Only "services" has measured events on this site today. */
export const BUSINESS_TYPES: { id: string; label: string; modules: string[] }[] = [
  { id: 'services', label: 'אתר שירותים', modules: ['פניות', 'שירותים', 'לחיצות ליצירת קשר'] },
  { id: 'store', label: 'חנות', modules: ['מוצרים', 'סל קניות', 'הזמנות'] },
  { id: 'realestate', label: 'נדל״ן', modules: ['צפיות בנכסים', 'פרויקטים', 'התעניינות'] },
  { id: 'booking', label: 'מערכת תורים', modules: ['הזמנות', 'ביטולים', 'תורים'] },
  { id: 'marketplace', label: 'מרקטפלייס', modules: ['חיפושים', 'ספקים', 'קטגוריות', 'פניות'] },
];

// ── formatting ──
export const nf = new Intl.NumberFormat('he-IL');
export const fmt = (n: number | null | undefined) => nf.format(Math.round(n ?? 0));
export function fmtDur(s: number) {
  if (!s || s < 1) return '—';
  if (s < 60) return `${Math.round(s)} שנ׳`;
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return r ? `${m}:${String(r).padStart(2, '0')} דק׳` : `${m} דק׳`;
}
export const pct = (n: number, d: number) => (d > 0 ? Math.round((1000 * n) / d) / 10 : 0);

export function delta(cur: number, prev: number): { pct: number | null; dir: 'up' | 'down' | 'flat' } {
  if (!prev) return { pct: null, dir: cur > 0 ? 'up' : 'flat' };
  const p = Math.round(((cur - prev) / prev) * 1000) / 10;
  return { pct: p, dir: p > 0 ? 'up' : p < 0 ? 'down' : 'flat' };
}

// ── dates (Israel calendar days, as 'YYYY-MM-DD') ──
const TZ = 'Asia/Jerusalem';
export const todayIL = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
export function shiftDay(day: string, by: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
}
export const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
export const RANGE_PRESETS = [
  { id: 'today', label: 'היום', days: 1 },
  { id: '7', label: '7 ימים', days: 7 },
  { id: '30', label: '30 ימים', days: 30 },
  { id: '90', label: '90 ימים', days: 90 },
] as const;
export function presetRange(days: number) {
  const to = todayIL();
  return { from: shiftDay(to, -(days - 1)), to };
}
export const dayLabel = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
export const dayLong = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function filtersToQuery(f: Partial<Filters> & { v?: string; path?: string; group?: string }) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) q.set(k, String(v));
  return q.toString();
}

/** A stable colour for an avatar, from any string. Soft, bright, readable with dark initials. */
const AV = ['#ffd9c7', '#d7e3ff', '#d9f3e2', '#ece4fb', '#ffeccf', '#cdeff0', '#f8d9ec', '#e6f2b6'];
export function avatarColor(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return AV[h % AV.length]!;
}

/** Unique devices: a browser that was already seen is never counted again as new. */
export interface DeviceRow { id: string; firstAt: string; lastAt: string; entries: number; pages: number; device: string | null; channel: string | null; lead: boolean; contacts: number; excluded: boolean; label: string | null }
export interface Devices { devices: number; fresh: number; back: number; allTime: number; excluded: number; byType: { device: string | null; n: number }[]; series: { day: string; n: number }[]; rows: DeviceRow[] }
