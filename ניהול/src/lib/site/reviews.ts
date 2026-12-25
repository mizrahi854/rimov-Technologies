/**
 * Reviews on the public site. The owner loads the business's own Google reviews from the file Google gives to the owner
 * of the profile (Takeout), adds reviews clients left here, and picks which ones the site shows and how many.
 * Words, names and stars are never edited here. The site gets only the picked ones (api/site/work → אתר/data/live-copy.ts).
 */
export interface Review { id: string; name: string; stars: number; text: string; at: string }
export interface ReviewsDoc {
  /** how many of the picked reviews the site shows */
  show: number;
  /** picked ids in the order they appear; a client's review is `t:<item id>` */
  picked: string[];
  google: Review[];
  /** the whole profile, including stars without words; null until a file was loaded */
  stats: { rating: number; total: number; at: string } | null;
  /** the made-up reviews are in the list, to try the whole way to the site */
  samples?: boolean;
  [k: string]: unknown;
}
export const REVIEWS_KEY = 'live:reviews';
export const REVIEWS_DEFAULT: ReviewsDoc = { title: 'המלצות', show: 6, picked: [], google: [], stats: null };
export const MAX_SHOW = 30;
/** Made-up people and businesses, for trying the screen and the site. Visitors never get them: only the test link shows them, with a notice. */
export const SAMPLES: Review[] = [
  { id: 'x:1', name: 'נועה ארבל, סטודיו קו נקי', stars: 5, text: 'הגעתי אחרי שני אתרים שלא החזיקו שנה. פה התחילו בכלל בשאלות על העסק, לא על צבעים. אחרי שהאתר עלה לקוחות פשוט מגיעים לשיחה כשהם כבר מבינים מה אני עושה. הבדל של שמיים וארץ.', at: '2026-12-03' },
  { id: 'x:2', name: 'איתי רוזן, רוזן מיזוג', stars: 5, text: 'היינו עם אקסל, פתקים ושלוש קבוצות וואטסאפ. היום כל קריאה נכנסת למערכת אחת ואני רואה בטלפון מי הטכנאי ומה הסטטוס. לקח לצוות יומיים להתרגל.', at: '2026-11-04' },
  { id: 'x:3', name: 'מאיה לביא, לביא אירועים', stars: 5, text: 'עונים. זה אולי נשמע קטן, אבל מי שעבד עם ספקים יודע. ביקשתי תיקון בערב ובבוקר הוא כבר חיכה לי. והאתר? כולם שואלים מי בנה.', at: '2026-10-05' },
  { id: 'x:4', name: 'דניאל שקד, שקד ושות׳', stars: 4, text: 'תהליך מסודר עם לוח זמנים ברור. האפיון לקח קצת יותר ממה שחשבתי, ובדיעבד זה מה שחסך לנו סיבובי תיקונים. ממליץ.', at: '2026-09-06' },
  { id: 'x:5', name: 'שירה גל, מאפיית גרעין', stars: 5, text: 'ההזמנות לשישי היו סיוט של טלפונים. עכשיו הלקוחות מזמינים לבד, ואני מגיעה בבוקר לרשימה מוכנה.', at: '2026-08-07' },
  { id: 'x:6', name: 'עומר דגן, דגן נגרות', stars: 5, text: 'לא מבין כלום במחשבים והסבירו לי הכול בגובה העיניים. יצא אתר שאני גאה לשלוח ללקוחות.', at: '2026-07-08' },
];
export const TEST_LINK = 'https://rimov-technologies.com/?reviews=demo#reviews';
export const isSample = (id: string) => id.startsWith('x:');
/** Puts the samples in the list, or takes them and every mark on them away. */
export const withSamples = (d: ReviewsDoc, on: boolean): ReviewsDoc => ({ ...d, samples: on, picked: d.picked.filter((id) => !isSample(id)) });
/** a saved document holds up to 400,000 bytes (site_doc_save); picked reviews are kept first, then the newest */
const MAX_BYTES = 300_000;

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const WORDS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };
const starsOf = (v: unknown) => { const n = typeof v === 'number' ? v : WORDS[str(v).toUpperCase()] ?? Number(str(v)); return n >= 1 && n <= 5 ? Math.round(n) : 0; };

/** Google appends its own translation to some reviews: only what the person wrote stays. */
export function ownWords(t: string) {
  const orig = t.match(/\(Original\)\s*([\s\S]+)$/);
  return (orig ? orig[1]! : t.replace(/\s*\(Translated by Google\)[\s\S]*$/, '')).trim();
}
function hash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Finds the reviews wherever they are inside one of Google's JSON files. */
export function parseGoogleReviews(json: unknown): Review[] {
  const out = new Map<string, Review>();
  const walk = (v: unknown, depth: number) => {
    if (depth > 6 || !v || typeof v !== 'object') return;
    if (Array.isArray(v)) return v.forEach((x) => walk(x, depth + 1));
    const o = v as Record<string, unknown>;
    const stars = starsOf(o.starRating ?? o.rating);
    if (stars && (o.reviewer || o.comment !== undefined || o.createTime)) {
      const name = str(rec(o.reviewer).displayName) || 'משתמש Google';
      const at = str(o.createTime) || str(o.updateTime);
      const id = `g:${hash(str(o.name) || str(o.reviewId) || name + at)}`;
      out.set(id, { id, name: name.slice(0, 80), stars, text: ownWords(str(o.comment)).slice(0, 4000), at: at.slice(0, 10) });
      return;
    }
    Object.values(o).forEach((x) => walk(x, depth + 1));
  };
  walk(json, 0);
  return [...out.values()];
}

/** Loads a file on top of what is there: new reviews are added, known ones are refreshed, the choice stays. */
export function mergeGoogle(doc: ReviewsDoc, found: Review[], today: string): ReviewsDoc {
  const rating = found.reduce((a, r) => a + r.stars, 0) / Math.max(1, found.length);
  const size = new TextEncoder();
  let left = MAX_BYTES;
  const google = found.filter((r) => r.text)
    .sort((a, b) => Number(doc.picked.includes(b.id)) - Number(doc.picked.includes(a.id)) || b.at.localeCompare(a.at))
    .filter((r) => (left -= size.encode(JSON.stringify(r)).length + 2) > 0)
    .sort((a, b) => b.at.localeCompare(a.at));
  const known = new Set(google.map((r) => r.id));
  return { ...doc, google, picked: doc.picked.filter((id) => !id.startsWith('g:') || known.has(id)), stats: { rating: Math.round(rating * 10) / 10, total: found.length, at: today } };
}

/** "Choose for me": the newest reviews that say something, not too short to mean anything and not too long to read. */
export function autoPick(all: Review[], n: number): string[] {
  const best = (r: Review) => r.stars * 10 + (r.text.length >= 50 && r.text.length <= 320 ? 5 : 0);
  return [...all].filter((r) => r.text).sort((a, b) => best(b) - best(a) || b.at.localeCompare(a.at)).slice(0, n).map((r) => r.id);
}

export const monthOf = (at: string) => (/^\d{4}-\d{2}-\d{2}$/.test(at) ? new Date(`${at}T12:00:00Z`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');

type SiteReview = { name: string; stars: number; text: string; when: string; from: 'google' | 'client' };
type Item = { id: string; type: string; data: Record<string, unknown> | null };
/** What the public site receives: the picked reviews only, as they were written. */
export function reviewsForSite(raw: unknown, items: Item[]) {
  const d = rec(raw);
  const picked = Array.isArray(d.picked) ? d.picked.filter((x): x is string => typeof x === 'string') : [];
  const google = new Map([...(d.samples === true ? SAMPLES : []), ...(Array.isArray(d.google) ? (d.google as Review[]) : [])].map((r) => [r.id, r]));
  const max = Math.min(MAX_SHOW, Math.max(1, Number(d.show) || 6));
  const of = (ids: string[]) => ids.flatMap((id): SiteReview[] => {
    const g = google.get(id);
    if (g) return [{ name: g.name, stars: g.stars, text: g.text, when: monthOf(g.at), from: 'google' }];
    const t = items.find((i) => i.type === 'testimonial' && `t:${i.id}` === id)?.data;
    return t && str(t.quote) && str(t.name) ? [{ name: str(t.name), stars: 0, text: str(t.quote), when: str(t.role), from: 'client' }] : [];
  }).slice(0, max);
  const list = of(picked.filter((id) => !isSample(id)));
  const demo = d.samples === true && picked.some(isSample) ? of(picked) : [];
  const s = rec(d.stats);
  return { list, ...(demo.length ? { demo } : {}), ...(list.length && Number(s.total) > 0 ? { rating: Number(s.rating), total: Number(s.total) } : {}) };
}
