/** שיווק: who to write to on WhatsApp, and what. The system opens the chat with the text; the owner is the one who sends. */

import type { ClientStatus, ProjectStatus } from '@/lib/crm/types';
import type { LeadStatus } from '@/lib/site/types';

export type ProspectStatus = 'ready' | 'sent' | 'replied' | 'no';
export type ProspectKind = 'business' | 'partner';
export interface Prospect {
  id: string; name: string; phone: string; kind: ProspectKind; category: string | null; city: string | null; website: string | null;
  issue: string | null; note: string | null; message: string; status: ProspectStatus; reply: string | null;
  sentAt: string | null; repliedAt: string | null; leadId: string | null; createdAt: string;
  /** The same person in the CRM. */
  leadStatus: LeadStatus | null; clientId: string | null;
}
export type ProspectInput = Partial<Pick<Prospect, 'name' | 'phone' | 'kind' | 'category' | 'city' | 'website' | 'issue' | 'note' | 'message' | 'reply'>>;

export const PROSPECT_STATUS: { status: ProspectStatus; label: string }[] = [
  { status: 'ready', label: 'מוכנים לשליחה' }, { status: 'replied', label: 'ענו' }, { status: 'sent', label: 'מחכים לתשובה' }, { status: 'no', label: 'לא רלוונטי' },
];

export type SortKey = 'new' | 'name' | 'city' | 'category' | 'sent';
export const SORTS: { id: SortKey; label: string }[] = [
  { id: 'new', label: 'נוספו לאחרונה' }, { id: 'sent', label: 'נשלחו לאחרונה' }, { id: 'name', label: 'שם העסק' }, { id: 'category', label: 'תחום' }, { id: 'city', label: 'עיר' },
];

export interface Filters { status: ProspectStatus | 'all'; kind: ProspectKind | 'all'; category: string; city: string; q: string; sort: SortKey }
export const NO_FILTERS: Filters = { status: 'ready', kind: 'all', category: '', city: '', q: '', sort: 'new' };

const digits = (s: string) => s.replace(/\D/g, '').replace(/^972/, '0');
export function pick(list: Prospect[], f: Filters): Prospect[] {
  const q = f.q.trim().toLowerCase();
  const qd = digits(q);
  const text = (a: string | null, b: string | null) => (a && b ? a.localeCompare(b, 'he') : a ? -1 : b ? 1 : 0);
  const time = (a: string | null, b: string | null) => (b ? Date.parse(b) : 0) - (a ? Date.parse(a) : 0);
  return list
    .filter((p) => (f.status === 'all' || p.status === f.status) && (f.kind === 'all' || p.kind === f.kind)
      && (!f.category || p.category === f.category) && (!f.city || p.city === f.city)
      && (!q || [p.name, p.city, p.category, p.issue, p.note, p.message].some((x) => x?.toLowerCase().includes(q)) || (qd.length > 2 && digits(p.phone).includes(qd))))
    .sort((a, b) => (f.sort === 'new' ? time(a.createdAt, b.createdAt) : f.sort === 'sent' ? time(a.sentAt, b.sentAt)
      : text(a[f.sort], b[f.sort])) || a.name.localeCompare(b.name, 'he'));
}

/** wa.me opens the app on a phone; on a computer the web address goes straight to the chat. */
export function chatLink(phone: string, message: string, desktop: boolean): string | null {
  const d = phone.replace(/\D/g, '');
  const n = d.startsWith('00') ? d.slice(2) : d.startsWith('0') ? `972${d.slice(1)}` : d;
  if (n.length < 8) return null;
  const text = message.trim() ? encodeURIComponent(message.trim()) : '';
  return desktop ? `https://web.whatsapp.com/send?phone=${n}${text ? `&text=${text}` : ''}` : `https://wa.me/${n}${text ? `?text=${text}` : ''}`;
}

type Draft = Pick<Prospect, 'name' | 'kind' | 'issue'> & { category?: string | null };

/** What each kind of business is offered: the experience, what gets built, what it leads to, what the system manages, what grows. */
export const OFFERS = {
  shop: ['חוויית הקנייה', 'קטלוג דיגיטלי שמשדר איכות', 'להזמנה', 'למוצרים, מלאי, הזמנות, לקוחות ומבצעים', 'המכירות'],
  food: ['חוויית ההזמנה', 'תפריט דיגיטלי שעושה תיאבון', 'להזמנה', 'להזמנות, תפריט, לקוחות ומבצעים', 'ההזמנות'],
  stay: ['חוויית ההזמנה של האורחים', 'אתר שמעביר את האווירה של המקום', 'להזמנה', 'להזמנות, תפוסה, אורחים ומבצעים', 'ההזמנות'],
  fun: ['חוויית ההזמנה', 'אתר שמעביר את החוויה עוד לפני שמגיעים', 'להזמנה', 'להזמנות, יומן, לקוחות ומבצעים', 'ההזמנות'],
  care: ['החוויה של הלקוחות', 'אתר שמשדר מקצועיות ואווירה טובה', 'לקביעת תור', 'לתורים, לקוחות, תשלומים ומבצעים', 'מספר הפניות'],
  work: ['הנוכחות הדיגיטלית', 'אתר שמציג את העבודות ומשדר אמינות', 'לקבלת הצעת מחיר', 'לפניות, הצעות מחיר, יומן עבודות ולקוחות', 'כמות העבודות'],
  pro: ['הנוכחות הדיגיטלית', 'אתר שמשדר אמון ומקצועיות', 'לקביעת פגישה', 'לפניות, לקוחות, משימות ומסמכים', 'מספר הפניות'],
  teach: ['החוויה של התלמידים', 'אתר שמשדר ביטחון ומקצועיות', 'לתיאום שיעור', 'לתלמידים, שיעורים, תשלומים ופניות', 'מספר התלמידים'],
} as const;
export type Offer = keyof typeof OFFERS;

const CATEGORY: [RegExp, Offer][] = [
  [/חנות|אופניים|סלולר|כלי |רהיט|מזרו|משקאות|מתנות|פרחים|משתלה|חומרי|חיות|ספרים|גלריה|אמנות|מזון$/, 'shop'],
  [/מסעדה|קפה|קייטרינג|קונדיטוריה|עוגות|מעדנייה|מזון|אירוח חלבי|יקב/, 'food'],
  [/אירוח|מלון|צימר/, 'stay'],
  [/אטרקציות|בריחה|סוסים|מתנפחים|תקליטן|צילום|בלונים|סדנאות|קטיף/, 'fun'],
  [/מורה|נהיגה/, 'teach'],
  [/עורך|רואה|רואי|יועץ|ייעוץ/, 'pro'],
  [/איפור|טיפול|קליניקה|קוסמטיקה|עיסוי|רפלקס|פילאטיס|יוגה|כושר|ריקוד|פלדנ|שיניים|כלבים|קעקוע|קרמיקה/, 'care'],
];
export const offerFor = (category?: string | null): Offer => CATEGORY.find(([re]) => re.test(category ?? ''))?.[1] ?? 'work';

const HI = 'היי מה המצב, אני ינאי מ־RIMOV Technologies.';
const SIGN = 'ינאי | RIMOV Technologies\n0505120820\nhttps://rimov-technologies.com';

/** The owner's own message: what he sees in them, what he would build, the system behind it, one open question. */
export function letter(offer: Offer, o: { opening?: 'site' | 'seen'; strength?: string; heads?: string } = {}) {
  const [experience, build, action, manage, grow] = OFFERS[offer];
  const opening = o.opening === 'seen' ? 'נתקלתי בכם ברשת ואני רואה בעסק שלכם פוטנציאל ענק.' : 'נתקלתי באתר שלכם ואני רואה בו פוטנציאל ענק.';
  return [
    HI,
    `${opening} ${o.strength ? `${o.strength}, ` : ''}הייתי רוצה לקחת את ${experience} שלכם צעד קדימה.${o.heads ? `\nורק שתדעו: ${o.heads}.` : ''}`,
    `ליצור ${build}, עם אנימציות מדויקות, ממשק נוח, עקרונות UI/UX והנעה ברורה ${action} דרך וואטסאפ.`,
    `בנוסף, מערכת ניהול מקיפה ${manage}, לצד אנליטיקה ואוטומציות שיסייעו לכם להגדיל את ${grow} והחשיפה.`,
    'מעניין אתכם לדבר על האפשרות לקחת את המותג לכיוון הזה?',
    SIGN,
  ].join('\n\n');
}

export const DRAFTS: { id: string; label: string; make: (p: Draft) => string }[] = [
  { id: 'site', label: 'האתר לא עובד', make: (p) => letter(offerFor(p.category), { opening: 'seen', heads: `ניסיתי להיכנס לאתר של ${p.name} והוא לא עובד` }) },
  { id: 'has', label: 'יש אתר', make: (p) => letter(offerFor(p.category)) },
  { id: 'none', label: 'אין אתר', make: (p) => letter(offerFor(p.category), { opening: 'seen', heads: 'חיפשתי אתר שלכם ולא מצאתי' }) },
  { id: 'partner', label: 'שיתוף פעולה', make: () => `${HI}\n\nנתקלתי במה שאתם עושים ואני רואה בחיבור בינינו פוטנציאל ענק. אני בונה אתרים, קטלוגים דיגיטליים ומערכות ניהול לעסקים, וזה משתלב בדיוק עם העבודה שלכם.\n\nכשלקוח שלכם צריך אתר או מערכת, אשמח להיות מי שאתם מפנים אליו, ולהפנות אליכם בחזרה.\n\nמעניין אתכם לדבר על שיתוף פעולה כזה?\n\n${SIGN}` },
  { id: 'again', label: 'תזכורת', make: () => 'היי, זה ינאי מ־RIMOV Technologies.\n\nכתבתי לכם לפני כמה ימים ורציתי לבדוק אם מעניין אתכם לקחת את המותג צעד קדימה. אם לא, הכול טוב, פשוט תגידו לי.' },
];

export const isToday = (iso: string | null, now = new Date()) => {
  const day = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(d);
  return !!iso && day(new Date(iso)) === day(now);
};

/** What came of the messages: how many went out, answered, became leads and clients. */
export function results(list: Prospect[], now: Date) {
  const sent = list.filter((p) => p.sentAt);
  const replied = sent.filter((p) => p.repliedAt);
  const groups = new Map<string, { name: string; sent: number; replied: number }>();
  for (const p of sent) {
    const name = p.category ?? 'בלי תחום';
    const g = groups.get(name) ?? { name, sent: 0, replied: 0 };
    g.sent += 1;
    if (p.repliedAt) g.replied += 1;
    groups.set(name, g);
  }
  return {
    steps: [
      { label: 'קיבלו הודעה', n: sent.length }, { label: 'ענו', n: replied.length },
      { label: 'בשיחות או קיבלו הצעה', n: sent.filter((p) => p.clientId || (p.leadStatus && !['new', 'contacted', 'irrelevant'].includes(p.leadStatus))).length }, { label: 'לקוחות', n: sent.filter((p) => p.clientId || p.leadStatus === 'won').length },
    ],
    groups: [...groups.values()].sort((a, b) => b.replied - a.replied || b.sent - a.sent || a.name.localeCompare(b.name, 'he')),
    waiting: list.filter((p) => p.status === 'sent' && p.sentAt && now.getTime() - Date.parse(p.sentAt) > 3 * 864e5).sort((a, b) => Date.parse(a.sentAt!) - Date.parse(b.sentAt!)),
  };
}

/** What the system knows about one phone number. */
export interface PhoneInfo {
  prospect: Prospect | null;
  leads: { id: string; name: string | null; business: string | null; status: LeadStatus; message: string | null; lastNote: string | null; createdAt: string }[];
  clients: { id: string; name: string; status: ClientStatus; projects: { id: string; title: string; status: ProjectStatus; dueOn: string | null }[]; sites: { id: string; name: string; url: string }[] }[];
}
/** `works: null` = could not be checked. */
export interface SitePeek { url: string; works: boolean | null; title: string; description: string; problem: string }

export const localPhone = (raw: string) => raw.replace(/\D/g, '').replace(/^00/, '').replace(/^972/, '0');
/** A whole Israeli number, so the search can start by itself. */
export const fullPhone = (raw: string) => /^0(5\d|7\d)\d{7}$|^0[23489]\d{7}$/.test(localPhone(raw));
