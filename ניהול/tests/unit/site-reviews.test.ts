import { describe, expect, it } from 'vitest';
import { ownWords, parseGoogleReviews, reviewsForSite, type PublicReview } from '@/lib/site/reviews';

const one = (n: number, star = 'FIVE', comment: string | undefined = `ביקורת ${n}`) => ({ name: `accounts/1/locations/2/reviews/${n}`, reviewer: { displayName: `לקוח ${n}` }, starRating: star, comment, createTime: `2026-0${n}-10T08:00:00Z` });
const row = (id: string, over: Partial<PublicReview> = {}): PublicReview => ({ id, source: 'google', sourceLabel: null, name: `לקוח ${id}`, business: null, stars: 5, text: 'מעולה', day: '2026-01-10', photo: null, ...over });

describe('reviews on the site', () => {
  it('reads the Google file, wherever the list is inside it', () => {
    const r = parseGoogleReviews({ a: [{ reviews: [one(1), one(2, 'FOUR')] }], other: { rating: 5 } });
    expect(r.map((x) => [x.name, x.stars, x.at])).toEqual([['לקוח 1', 5, '2026-01-10'], ['לקוח 2', 4, '2026-02-10']]);
    expect(parseGoogleReviews({ hello: 'world' })).toEqual([]);
  });
  it('keeps only what the person wrote', () => {
    expect(ownWords('(Translated by Google) Great\n\n(Original)\nמעולה')).toBe('מעולה');
    expect(ownWords('מעולה\n\n(Translated by Google)\nGreat')).toBe('מעולה');
  });
  it('sends published reviews up to the chosen number, each with its true source', () => {
    const d = { show: 2, b144Url: '', google: { rating: 4.5, total: 2 }, rating: 4.7, total: 3, rated: 3, reviews: [row('1'), row('2', { source: 'b144' }), row('3')] };
    const out = reviewsForSite(d);
    expect(out.list.map((x) => [x.from, x.source])).toEqual([['google', 'google'], ['client', 'b144']]);
    expect(out).toMatchObject({ rating: 4.5, total: 2 });
  });
  it('shows nothing, and no rating, when nothing is published', () => {
    expect(reviewsForSite(null)).toEqual({ list: [] });
  });
});
