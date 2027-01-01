/**
 * Reviews on the public site. They are kept in crm_site_reviews and managed in /crm/reviews; this file reads the business's own
 * Google file (Takeout) and shapes what the site receives (api/site/work, api/site/reviews). Words, names and stars are never edited.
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
  [k: string]: unknown;
}
export const REVIEWS_KEY = 'live:reviews';
export const REVIEWS_DEFAULT: ReviewsDoc = { title: 'המלצות', show: 6, picked: [], google: [], stats: null };
export const MAX_SHOW = 30;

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

export const monthOf = (at: string) => (/^\d{4}-\d{2}-\d{2}$/.test(at) ? new Date(`${at}T12:00:00Z`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');

export type ReviewSource = 'google' | 'b144' | 'direct' | 'other';
export interface PublicReview { id: string; source: ReviewSource; sourceLabel: string | null; name: string; business: string | null; stars: number | null; text: string; day: string; photo: string | null }
export interface PublicReviews { show: number; b144Url: string; links?: { label: string; url: string }[]; google: { rating: number; total: number } | null; rating: number | null; total: number; rated: number; reviews: PublicReview[] }

/** What the reviews section of the public site receives: published reviews only, as they were written, each with its true source. */
export function reviewsForSite(d: PublicReviews | null) {
  const list = (d?.reviews ?? []).slice(0, Math.min(MAX_SHOW, Math.max(1, d?.show ?? 6))).map((r) => ({
    name: r.name, stars: r.stars ?? 0, text: r.text, when: r.source === 'direct' && r.business ? r.business : monthOf(r.day), from: r.source === 'google' ? 'google' as const : 'client' as const, source: r.source, sourceLabel: r.sourceLabel ?? '',
  }));
  const g = d?.google;
  return { list, ...(list.length && g && Number(g.total) > 0 ? { rating: Number(g.rating), total: Number(g.total) } : {}) };
}
