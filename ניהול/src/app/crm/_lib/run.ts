import 'server-only';
import { revalidatePath } from 'next/cache';
import { randomUUID } from 'node:crypto';
import type { ActionResult } from '@/lib/types';
import { DbError } from '@/server/session';

const ERR: Record<string, string> = {
  unauthorized: 'אין לך הרשאה לפעולה הזו',
  not_found: 'הפריט לא נמצא או שאין גישה אליו',
  exists: 'כבר קיים',
  invalid: 'הנתונים לא תקינים',
  conflict: 'מישהו עדכן את הפריט בינתיים. רעננו את הנתונים — בדוק ונסה שוב',
  rate_limited: 'יותר מדי ניסיונות. נסה שוב בעוד כמה דקות',
  unavailable: 'השרת לא זמין כרגע. השינוי לא נשמר',
};

/** Hebrew messages for the reasons SQL functions report (errcode 22023 + hint). */
const HINT: Record<string, string> = {
  not_won: 'אפשר להמיר רק ליד בסטטוס ״נסגר״',
  price: 'חסר מחיר בהצעה',
  phone: 'מספר הטלפון לא תקין',
  wait_reason: 'כתוב מה מחכים לקבל מהלקוח',
  stages_open: 'יש שלבי חובה פתוחים. סיים או דלג עליהם עם סיבה',
  approval_required: 'שלב האישור לא אושר עדיין בפורטל',
  closed: 'הפריט סגור',
  stage: 'השלב לא קיים בפרויקט הזה',
  active_stage: 'אי אפשר לדלג על השלב הפעיל',
  contact: 'איש הקשר לא שייך ללקוח הזה',
  checklist: 'יש פריטי חובה בצ׳קליסט שלא סומנו',
  type: 'סוג הקובץ לא נתמך',
  size: 'הקובץ גדול מ־15MB או ריק',
  no_client: 'קודם שייך את הקובץ ללקוח',
  no_approval: 'לשלב הזה אין אישור לקוח',
  file: 'הקובץ לא שייך ללקוח של הפרויקט',
  draft: 'צריך קישור או קובץ',
  draft_link: 'הקישור לא תקין. צריך כתובת שמתחילה ב־https',
  request: 'כתוב מה לשנות',
  unverified: 'החשבון עוד לא אימת את כתובת האימייל',
  reason: 'כתוב סיבה',
  project: 'הפרויקט לא שייך ללקוח הזה',
  site: 'האתר לא שייך ללקוח הזה',
  retainer_plan: 'כדי לסמן ״ריטיינר״ צריך תוכנית ריטיינר פעילה (בכספים)',
  has_payments: 'יש תשלומים רשומים. בטל אותם קודם בהיפוך',
  amount: 'הסכום חייב להיות חיובי ולא גבוה מהיתרה',
  future: 'אי אפשר לרשום תאריך עתידי. רושמים רק מה שכבר קרה',
  time: 'זמן לא תקין: בין דקה ל־24 שעות, ולא ביום עתידי',
  payment: 'התשלום לא נמצא או בוטל',
  not_draft: 'אפשר לערוך רק טיוטה. לנוסח חדש צור מסמך מחליף',
  notice: 'בבלוק ההבהרה של אישור התשלום אסור לגעת',
  notice_disabled: 'שליחת אישורי תשלום כבויה עד בדיקה מקצועית (הגדרות ← פרטי העסק)',
  signing_disabled: 'חתימה על הסכמים כבויה עד שממלאים צד משפטי ומאשרים בדיקה מקצועית (הגדרות ← פרטי העסק)',
  recipient: 'אחד הנמענים לא משויך ללקוח',
  signer: 'לנמען שנבחר אין הרשאת חתימה',
  one_signer: 'צריך לבחור חותם אחד בדיוק',
  recipients: 'בחר לפחות נמען אחד בפורטל',
  finance: 'לאישור תשלום צריך נמען עם הרשאת כספים',
  review_note: 'כדי להפעיל, כתוב מי בדק ומתי (רו״ח / עו״ד)',
  legal_party: 'קודם מלא שם משפטי ושם חותם',
  registration: 'אישורי תשלום נפתחים רק אחרי רישום תיק עסקי',
  password_short: 'סיסמת הכספת צריכה לכלול לפחות 14 תווים',
  selftest: 'בדיקת ההצפנה נכשלה. הכספת לא הופעלה',
  wrong_password: 'סיסמת הכספת שגויה',
  wrong_recovery: 'מפתח השחזור שגוי',
  vault_locked: 'הכספת ננעלה. פתח אותה מחדש',
  no_server_key: 'חסר מפתח שרת לכספת (CRM_VAULT_SERVER_KEY). הכספת לא זמינה בסביבה הזו',
  confirm: 'הקלד בדיוק ״איפוס כספת״',
  challenge: 'אימות החתימה פג. התחל שוב',
  internal: 'זה חשבון פנימי',
  invalid_project: 'הפרויקט לא תקין',
  mismatch: 'הסיסמאות לא תואמות',
  consent: 'צריך לסמן את הצהרת ההסכמה',
  reauth: 'הסיסמה שגויה. החתימה לא נשמרה',
};

export function message(e: unknown) {
  if (e instanceof DbError) {
    const h = e.hint ?? '';
    if (h.startsWith('missing:')) return `חסרים פרטים למסמך: ${h.slice(8).split(',').join(', ')}`;
    return HINT[h] ?? ERR[e.code] ?? ERR.unavailable!;
  }
  return ERR.unavailable!;
}

export async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith('NEXT_')) throw e;
    if (!(e instanceof DbError)) {
      const ref = randomUUID().slice(0, 8);
      console.error(`[crm] unexpected error ${ref}`, (e as Error)?.message);
      return { ok: false, code: 'unavailable', error: `${ERR.unavailable} · מזהה ${ref}` };
    }
    return { ok: false, code: e.code, error: message(e) };
  }
}

/** A write: on success the CRM pages are marked stale. */
export async function mutate<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  const r = await run(fn);
  if (r.ok) revalidatePath('/crm', 'layout');
  return r;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function uuid(v: unknown): string {
  if (typeof v !== 'string' || !UUID.test(v)) throw new DbError('invalid');
  return v;
}
export function uuidOrNull(v: unknown): string | null {
  return v === null || v === undefined || v === '' ? null : uuid(v);
}
export function text(v: unknown, max = 4000): string {
  if (typeof v !== 'string' || v.length > max) throw new DbError('invalid');
  return v;
}
export function int(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v)) throw new DbError('invalid');
  return v;
}
