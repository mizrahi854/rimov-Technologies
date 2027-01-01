import type { ClientStatus, DocKind, DocStatus, ProjectKind, ProjectStatus, StageStatus, TaskStatus } from './types';

const TZ = 'Asia/Jerusalem';

export function ils(agorot: number | null | undefined, opts: { cents?: boolean } = {}) {
  if (agorot === null || agorot === undefined) return '—';
  const v = agorot / 100;
  return '₪' + v.toLocaleString('he-IL', { minimumFractionDigits: opts.cents || v % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

/** "12,500" or "12500.50" → agorot. Returns null for anything that is not a positive amount. */
export function parseIls(input: string): number | null {
  const s = input.replace(/[₪,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const v = Math.round(Number(s) * 100);
  return v > 0 ? v : null;
}

export function date(d: string | null | undefined) {
  if (!d) return '—';
  const x = d.length === 10 ? new Date(d + 'T12:00:00Z') : new Date(d);
  return x.toLocaleDateString('he-IL', { timeZone: TZ, day: 'numeric', month: 'numeric', year: 'numeric' });
}
export function dateShort(d: string | null | undefined) {
  if (!d) return '—';
  const x = d.length === 10 ? new Date(d + 'T12:00:00Z') : new Date(d);
  return x.toLocaleDateString('he-IL', { timeZone: TZ, day: 'numeric', month: 'short' });
}
export function dateTime(d: string | null | undefined) {
  if (!d) return '—';
  return new Date(d).toLocaleString('he-IL', { timeZone: TZ, day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}
export function time(d: string | null | undefined) {
  if (!d) return '';
  return new Date(d).toLocaleTimeString('he-IL', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
}

/** Relative day label in Israel time: "היום", "מחר", "לפני 3 ימים". */
export function relDay(d: string | null | undefined) {
  if (!d) return '';
  const today = isoDay(new Date().toISOString());
  const day = d.length === 10 ? d : isoDay(d);
  const diff = Math.round((Date.parse(day) - Date.parse(today)) / 86400000);
  if (diff === 0) return 'היום';
  if (diff === 1) return 'מחר';
  if (diff === -1) return 'אתמול';
  if (diff > 1 && diff < 14) return `בעוד ${diff} ימים`;
  if (diff < -1 && diff > -30) return `לפני ${-diff} ימים`;
  return date(d);
}

export function isoDay(d: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));
}

/** Value for <input type="datetime-local"> in Israel time. */
export function toLocalInput(d: string | null | undefined) {
  if (!d) return '';
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(d));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '00';
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
}

/** "2026-11-20T09:00" (Israel wall time) → ISO UTC. */
export function fromLocalInput(v: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const guess = new Date(v + ':00Z');
  const asIl = new Date(guess.toLocaleString('en-US', { timeZone: TZ }));
  const asUtc = new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess.getTime() - (asIl.getTime() - asUtc.getTime())).toISOString();
}

export function bytes(n: number) {
  return n >= 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`;
}

export const CLIENT_STATUS: Record<ClientStatus, string> = { active: 'פעיל', retainer: 'ריטיינר', finished: 'הסתיים', inactive: 'לא פעיל' };
export const PROJECT_KIND: Record<ProjectKind, string> = { brand: 'אתר תדמית', shop: 'חנות', crm: 'מערכת CRM', landing: 'דף נחיתה', automation: 'אוטומציה', maintenance: 'תחזוקה', other: 'אחר' };
export const PROJECT_STATUS: Record<ProjectStatus, string> = { draft: 'טיוטה', active: 'פעיל', waiting_client: 'מחכה ללקוח', done: 'הושלם', cancelled: 'בוטל' };
export const STAGE_STATUS: Record<StageStatus, string> = { pending: 'ממתין', in_progress: 'בביצוע', waiting_client: 'מחכה ללקוח', done: 'הושלם', skipped: 'דולג' };
export const TASK_STATUS: Record<TaskStatus, string> = { open: 'פתוחה', in_progress: 'בביצוע', waiting_client: 'מחכה ללקוח', done: 'בוצעה', cancelled: 'בוטלה' };
export const DOC_KIND: Record<DocKind, string> = { quote: 'הצעת מחיר', agreement: 'הסכם עבודה', maintenance_annex: 'נספח תחזוקה', payment_notice: 'אישור קבלת תשלום' };
export const DOC_STATUS: Record<DocStatus, string> = { draft: 'טיוטה', sent: 'נשלח', viewed: 'נצפה', signed: 'נחתם', cancelled: 'בוטל' };
export const STAGE_COLUMNS = [
  { key: 'spec', label: 'אפיון' }, { key: 'design', label: 'עיצוב' }, { key: 'design_approval', label: 'אישור עיצוב' },
  { key: 'dev', label: 'פיתוח' }, { key: 'content', label: 'תוכן' }, { key: 'qa', label: 'בדיקות' },
  { key: 'launch', label: 'עלייה לאוויר' }, { key: 'care', label: 'ליווי' },
] as const;
export const METHOD: Record<string, string> = { transfer: 'העברה בנקאית', bit: 'ביט', paybox: 'פייבוקס', cash: 'מזומן', check: 'צ׳ק', card: 'כרטיס אשראי', other: 'אחר' };
export const HEALTH: Record<string, string> = { unknown: 'טרם נבדק', up: 'זמין', suspect: 'חשוד', down: 'לא זמין', limited: 'בדיקה מוגבלת' };
export const ASSET_KIND: Record<string, string> = { domain: 'דומיין', hosting: 'אחסון', ssl: 'SSL' };
export const PAYER: Record<string, string> = { studio: 'RIMOV', client: 'הלקוח', unknown: 'לא ידוע' };

/** wa.me needs digits only. */
/** Accepts +972…, 972… and local 05… numbers. */
export function waLink(phone: string | null) {
  const d = (phone ?? '').replace(/[^0-9]/g, '');
  if (d.length < 8) return null;
  return `https://wa.me/${d.startsWith('00') ? d.slice(2) : d.startsWith('0') ? `972${d.slice(1)}` : d}`;
}
