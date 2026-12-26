import type { Prospect } from '@/lib/crm/outreach';
import type { Lead } from '@/lib/site/types';

/** A price quote for a lead. The draft is written from what is known; the price, the time and the payment terms are only ever typed by the owner. */

export type QuoteKind = 'site' | 'shop' | 'system' | 'landing';
/** One of the site's plans (ניהול האתר → מסלולים), copied into the quote so a later edit of the site does not change it. */
export type PackType = 'site' | 'system';
export const PACK_TYPES: { id: PackType; label: string }[] = [{ id: 'site', label: 'אתר' }, { id: 'system', label: 'מערכת' }];
export const PACK_KEYS = ['flex', 'project', 'partner', 'growth'] as const;
export interface PlanSource { key: string; name: string; model: string; site: string[]; system: string[] }
export interface QuotePack { key: string; type: PackType; name: string; model: string; items: string[]; price: number | null; monthly: boolean }
export const GIFT = 'סרטון תדמית לעסק';
export const packId = (p: Pick<QuotePack, 'key' | 'type'>) => `${p.type}:${p.key}`;
export const packTitle = (p: Pick<QuotePack, 'name' | 'type'>) => `RIMOV ${p.name} · ${p.type === 'site' ? 'אתר' : 'מערכת'}`;
export const newPack = (p: PlanSource, type: PackType): QuotePack =>
  ({ key: p.key, type, name: p.name, model: p.model, items: [...p[type]], price: null, monthly: p.key === 'flex' || p.key === 'partner' });

/** Two plans offered as alternatives: the customer takes one of them, so nothing is added up. */
export const isChoice = (d: Pick<QuoteData, 'choice' | 'packs'>) => !!d.choice && d.packs?.length === 2;
export const TRACKS = ['מסלול א׳', 'מסלול ב׳'];

/** What the customer pays: once, and every month. With plans in the quote the one-time price is their sum. */
export function totals(d: Pick<QuoteData, 'price' | 'monthly' | 'packs' | 'choice'>) {
  if (isChoice(d)) return { once: null, monthly: null };
  const sum = (monthly: boolean) => (d.packs ?? []).filter((p) => p.monthly === monthly).reduce((n, p) => n + (p.price ?? 0), 0);
  return { once: (d.packs?.length ? sum(false) : d.price ?? 0) || null, monthly: sum(true) + (d.monthly ?? 0) || null };
}

export interface QuoteData {
  packs?: QuotePack[]; gift?: boolean;
  /** With two plans: offer them as a choice; `pick` = the recommended one. */
  choice?: boolean; pick?: string;
  kind: QuoteKind; title: string; to: string; intro: string; items: string[];
  /** Agorot. */
  price: number | null; monthly: number | null;
  time: string; payment: string; note: string; validDays: number;
}
export interface Quote { token: string; data: QuoteData; updatedAt: string; publishedAt: string | null; sentAt: string | null; firstSeenAt: string | null; lastSeenAt: string | null }
export interface QuoteSource { lead: Lead; prospect: Prospect | null; quote: Quote | null }

export const QUOTE_KINDS: { id: QuoteKind; label: string; title: string; intro: string; items: string[] }[] = [
  { id: 'site', label: 'אתר', title: 'אתר חדש', intro: 'אתר שמראה מה אתם עושים, נראה טוב בכל מסך ומקל על לקוחות לפנות אליכם.',
    items: ['אפיון ומבנה העמודים', 'עיצוב בהתאמה אישית לעסק', 'פיתוח והתאמה מלאה לטלפון', 'טופס פנייה וכפתור וואטסאפ', 'הגדרות בסיס לגוגל', 'בדיקות והעלאה לאוויר'] },
  { id: 'shop', label: 'חנות אונליין', title: 'חנות אונליין', intro: 'חנות שמציגה את המוצרים בצורה מסודרת ומאפשרת ללקוחות למצוא, לבחור ולהזמין לבד.',
    items: ['אפיון החנות והקטגוריות', 'עיצוב בהתאמה אישית לעסק', 'קטלוג מוצרים עם חיפוש וסינון', 'עגלת קניות והזמנה', 'ניהול מוצרים והזמנות', 'התאמה מלאה לטלפון', 'בדיקות והעלאה לאוויר'] },
  { id: 'system', label: 'מערכת ניהול', title: 'מערכת ניהול לעסק', intro: 'מערכת אחת שמרכזת את הלקוחות, הפניות והעבודה, כדי שתראו מה נכנס ומה מחכה לטיפול.',
    items: ['מיפוי תהליכי העבודה ואפיון', 'עיצוב המסכים', 'ניהול לקוחות ופניות', 'משימות ותזכורות', 'התאמה מלאה לטלפון', 'הדרכה והעלאה לאוויר'] },
  { id: 'landing', label: 'דף נחיתה', title: 'דף נחיתה', intro: 'עמוד אחד ממוקד, שמסביר מה אתם מציעים ומביא את מי שמתעניין לפנות.',
    items: ['אפיון המסר והמבנה', 'כתיבת הטקסטים', 'עיצוב ופיתוח', 'טופס פנייה וכפתור וואטסאפ', 'התאמה מלאה לטלפון', 'העלאה לאוויר'] },
];
const kindOf = (id: QuoteKind) => QUOTE_KINDS.find((k) => k.id === id) ?? QUOTE_KINDS[0]!;

export function guessKind(words: string): QuoteKind {
  if (/חנות|קטלוג|אי ?קומרס|למכור (באתר|אונליין)|e-?commerce/i.test(words)) return 'shop';
  if (/דף נחיתה|עמוד נחיתה/.test(words)) return 'landing';
  if (/מערכת|\bcrm\b|אוטומצי|ניהול לקוחות/i.test(words)) return 'system';
  return 'site';
}

/** Internal notes are used only to choose the kind; they never enter the text the customer reads. */
export function draftQuote({ lead: l, prospect: p }: Pick<QuoteSource, 'lead' | 'prospect'>): QuoteData {
  const k = kindOf(guessKind([l.message, l.sourceDetail, ...(l.needs ?? []), p?.reply, p?.issue].filter(Boolean).join(' ')));
  return { kind: k.id, title: k.title, to: l.businessName || l.contactName || '', intro: k.intro, items: [...k.items], price: null, monthly: null, time: '', payment: '', note: '', validDays: 30 };
}
/** Another kind: its own text replaces the text of the previous kind, but nothing the owner wrote. */
/** Adds or removes one plan. The first one replaces the prepared list of the kind (its own lists say what is included) and brings the gift. */
export function togglePack(d: QuoteData, p: PlanSource, type: PackType): QuoteData {
  const id = packId({ key: p.key, type }), packs = d.packs ?? [], k = kindOf(d.kind);
  if (packs.some((x) => packId(x) === id)) {
    const left = packs.filter((x) => packId(x) !== id);
    return left.length ? { ...d, packs: left } : { ...d, packs: undefined, items: d.items.length ? d.items : [...k.items] };
  }
  const first = !packs.length;
  return { ...d, packs: [...packs, newPack(p, type)], items: first && d.items.join('\n') === k.items.join('\n') ? [] : d.items, gift: first ? true : d.gift };
}

export function switchKind(d: QuoteData, id: QuoteKind): QuoteData {
  const [a, b] = [kindOf(d.kind), kindOf(id)];
  return { ...d, kind: id, title: d.title === a.title ? b.title : d.title, intro: d.intro === a.intro ? b.intro : d.intro,
    items: d.items.join('\n') === a.items.join('\n') ? [...b.items] : d.items };
}

export function cleanQuote(d: QuoteData): QuoteData {
  const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const n = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= 1e11 ? v : null);
  const days = Number(d.validDays);
  const packs = (Array.isArray(d.packs) ? d.packs : []).filter((p) => p && PACK_KEYS.includes(p.key as never) && PACK_TYPES.some((t) => t.id === p.type)).slice(0, 8)
    .map((p) => ({ key: p.key, type: p.type, name: s(p.name, 40), model: s(p.model, 60), items: (Array.isArray(p.items) ? p.items : []).map((x) => s(x, 200)).filter(Boolean).slice(0, 40), price: n(p.price), monthly: p.monthly === true }));
  const choice = d.choice === true && packs.length === 2;
  return { ...(choice ? { choice: true, ...(packs.some((p) => packId(p) === d.pick) ? { pick: d.pick } : {}) } : {}), ...(packs.length ? { packs } : {}), ...(d.gift === true ? { gift: true } : {}), kind: kindOf(d.kind).id, title: s(d.title, 120), to: s(d.to, 120), intro: s(d.intro, 1500), items: (Array.isArray(d.items) ? d.items : []).map((x) => s(x, 200)).filter(Boolean).slice(0, 40),
    price: choice ? null : packs.length ? totals({ price: null, monthly: null, packs }).once : n(d.price), monthly: n(d.monthly), time: s(d.time, 200), payment: s(d.payment, 400), note: s(d.note, 1500), validDays: Number.isInteger(days) && days >= 1 && days <= 365 ? days : 30 };
}

export const quoteMessage = (d: QuoteData, url: string) => `היי, מה המצב?\n\nהכנתי לכם הצעת מחיר ל${d.title}:\n${url}\n\nתסתכלו בנחת, ואם יש שאלה או משהו לשנות אני כאן.`;
