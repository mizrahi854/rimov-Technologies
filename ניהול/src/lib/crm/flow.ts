import type { Prospect } from '@/lib/crm/outreach';
import type { Quote } from '@/lib/crm/quote';
import type { Lead, LeadStatus, LeadTemp } from '@/lib/site/types';

/** Lead → client → project kit → recommendation. Shared shapes and texts. */

export interface CrmLead extends Lead {
  dealAgorot: number | null; chance: number | null; lostReason: string | null; lastContactAt: string | null;
  clientId: string | null;
  /** The business in שיווק this lead came from. */
  prospectId?: string | null;
  prospect?: Prospect | null;
  quote?: Quote | null;
  lastNote: { text: string | null; at: string; kind: 'note' | 'contact' } | null;
}

/** The list is grouped in this order: what needs a call comes first. */
export const LEAD_GROUPS: { status: LeadStatus; label: string; hint: string }[] = [
  { status: 'new', label: 'חדשים', hint: 'עוד לא דיברתם' },
  { status: 'contacted', label: 'פנינו אליהם', hint: 'היה קשר ראשון' },
  { status: 'discovery', label: 'בשיחות', hint: 'מבררים מה צריך' },
  { status: 'quoting', label: 'הכנת הצעת מחיר', hint: 'מחכים להצעה ממך' },
  { status: 'proposal', label: 'קיבלו הצעה', hint: 'מחכים לתשובה על מחיר' },
  { status: 'thinking', label: 'חושבים על זה', hint: 'לא להציק, לחזור בזמן' },
  { status: 'waiting', label: 'בהמתנה', hint: 'משהו מעכב כרגע' },
  { status: 'won', label: 'נסגרו', hint: 'הפכו ללקוחות' },
  { status: 'irrelevant', label: 'לא רלוונטי', hint: '' },
];
export const TEMP: { id: LeadTemp; label: string }[] = [
  { id: 'hot', label: 'חם' }, { id: 'warm', label: 'פושר' }, { id: 'cold', label: 'קר' },
];
export const leadName = (l: Pick<Lead, 'businessName' | 'contactName' | 'phone' | 'email'>) => l.contactName || l.businessName || l.phone || l.email || 'ליד';

export interface BriefQuestion { id: string; label: string; hint?: string; group?: string; long?: boolean }
export interface ProjectKit {
  brief: { token: string; questions: BriefQuestion[]; answers: Record<string, string>; sentAt: string | null; answeredAt: string | null } | null;
  mockups: { siteUrl: string | null; images: { src: string }[]; itemId: string | null; published: boolean } | null;
  review: { token: string; askedAt: string | null; receivedAt: string | null; name: string | null; role: string | null; quote: string | null; consent: boolean; itemId: string | null } | null;
}

export interface RemovedLead { id: string; name: string; phone: string | null; removedAt: string }
export interface Automation { key: string; enabled: boolean; days: number }
export const AUTOMATIONS: { key: string; when: string; then: string; days: string; choices?: number[] }[] = [
  { key: 'brief_followup', when: 'שלחת שאלון אפיון', then: 'תזכורת לבדוק אם מולא', days: 'ימים אחרי' },
  { key: 'brief_answered', when: 'הלקוח מילא את השאלון', then: 'תזכורת לעבור על התשובות', days: 'ימים אחרי' },
  { key: 'agreement_signed', when: 'ההסכם נחתם', then: 'תזכורת לפתוח חיוב מקדמה', days: 'ימים אחרי' },
  { key: 'review_on_done', when: 'הפרויקט הסתיים', then: 'תזכורת לבקש המלצה, עם הודעה מוכנה', days: 'ימים אחרי' },
  { key: 'checkin_after_done', when: 'הפרויקט הסתיים', then: 'תזכורת להתקשר ולשאול איך הולך', days: 'ימים אחרי' },
  { key: 'lead_expire', when: 'פנית לליד והוא לא ענה', then: 'הליד נמחק. 30 יום אפשר להחזיר אותו ממסך הלידים', days: 'ימים אחרי', choices: [14, 30, 45, 60, 90] },
];

// ── Questionnaire templates per kind of project ──
type Q = [group: string, label: string, hint?: string, long?: boolean];
const BASE: Q[] = [
  ['על העסק', 'מה העסק עושה, במשפט אחד?'],
  ['על העסק', 'מי הלקוחות שלך?', 'גיל, אזור, מה הם מחפשים', true],
  ['על העסק', 'למה בוחרים דווקא בך?', 'מה שונה אצלך מהמתחרים', true],
  ['המטרה', 'מה הכי חשוב שיקרה בזכות הפרויקט?', 'למשל: יותר שיחות, יותר מכירות, פחות עבודה ידנית', true],
];
const LOOK: Q[] = [
  ['עיצוב', 'יש לוגו וצבעים קיימים?', 'אפשר לכתוב "אין" ונבנה יחד'],
  ['עיצוב', 'שני או שלושה אתרים שאהבת', 'קישורים, ומה אהבת בהם', true],
  ['עיצוב', 'מה בטוח לא?', 'צבע, סגנון או משהו שראית אצל אחרים'],
];
const END: Q[] = [
  ['לסיום', 'יש תאריך שחשוב לעמוד בו?'],
  ['לסיום', 'עוד משהו שחשוב שנדע?', '', true],
];
const KIND: Record<string, Q[]> = {
  brand: [...LOOK,
    ['תוכן', 'אילו עמודים צריך?', 'בית, אודות, שירותים, גלריה, צור קשר…', true],
    ['תוכן', 'יש טקסטים ותמונות מוכנים?'],
    ['טכני', 'יש דומיין? מה הכתובת?'],
    ['טכני', 'איך לקוחות יוצרים איתך קשר?', 'טלפון, וואטסאפ, טופס, כתובת']],
  shop: [...LOOK,
    ['החנות', 'כמה מוצרים בערך, ובאילו קטגוריות?', '', true],
    ['החנות', 'איך שולחים, לאן ובאיזה מחיר?', 'כולל איסוף עצמי אם יש', true],
    ['החנות', 'איך מקבלים תשלום היום?', 'אשראי, ביט, העברה, ספק סליקה'],
    ['החנות', 'מה מדיניות ההחזרות?', '', true],
    ['טכני', 'יש דומיין? יש חנות קיימת להעביר ממנה?']],
  crm: [
    ['העבודה היום', 'איפה מנהלים היום לקוחות ומשימות?', 'אקסל, וואטסאפ, מחברת, תוכנה אחרת', true],
    ['העבודה היום', 'מה הדרך של לקוח, מהפנייה ועד הסוף?', 'שלב אחרי שלב', true],
    ['העבודה היום', 'מה הכי מבזבז זמן?', '', true],
    ['המערכת', 'מי ישתמש במערכת, ומה כל אחד צריך לראות?', '', true],
    ['המערכת', 'אילו תזכורות או הודעות צריכות לצאת לבד?', '', true],
    ['המערכת', 'למה צריך להתחבר?', 'יומן, וואטסאפ, חשבוניות, סליקה'],
    ['המערכת', 'יש מידע קיים להעביר?', 'קובץ, תוכנה, כמות בערך']],
  landing: [...LOOK,
    ['הדף', 'מה ההצעה של הדף?', 'מה מקבלים ולמה עכשיו', true],
    ['הדף', 'מה הפעולה היחידה שרוצים שיעשו?', 'להשאיר פרטים, להתקשר, לקנות'],
    ['הדף', 'מאיפה יגיעו אליו?', 'פרסום בפייסבוק, גוגל, וואטסאפ']],
  maintenance: [
    ['האתר', 'מה כתובת האתר?'],
    ['האתר', 'מה לא עובד או מפריע היום?', '', true],
    ['האתר', 'אילו עדכונים צריך באופן קבוע?', '', true],
    ['האתר', 'מי מנהל היום את הדומיין והאחסון?']],
  other: [...LOOK, ['הפרויקט', 'מה צריך להיות מוכן בסוף?', '', true]],
};
export function briefTemplate(kind: string): BriefQuestion[] {
  return [...BASE, ...(KIND[kind] ?? KIND.other!), ...END].map(([group, label, hint, long], i) => ({ id: `q${i + 1}`, group, label, hint: hint ?? '', long: !!long }));
}

export const briefMessage = (name: string, url: string) => `היי${name ? ` ${name}` : ''}, כדי שנתחיל נכון הכנתי לך כמה שאלות קצרות על הפרויקט. אפשר לענות מהטלפון:\n${url}`;
export const reviewMessage = (name: string, project: string, url: string) => `היי${name ? ` ${name}` : ''}, היה כיף לעבוד איתך${project ? ` על ${project}` : ''}. אשמח מאוד לכמה מילים על העבודה, זה לוקח דקה:\n${url}\nתודה!`;
/** The public page. The token only says who was asked, so the answer is linked to the client. */
export const reviewUrl = (token: string) => `https://rimov-technologies.com/reviews?t=${token}`;
