import { describe, expect, it } from 'vitest';
import { autoPick, mergeGoogle, ownWords, parseGoogleReviews, REVIEWS_DEFAULT, reviewsForSite, withSamples } from '@/lib/site/reviews';

const one = (n: number, star = 'FIVE', comment: string | undefined = `ביקורת ${n}`) => ({ name: `accounts/1/locations/2/reviews/${n}`, reviewer: { displayName: `לקוח ${n}` }, starRating: star, comment, createTime: `2026-0${n}-10T08:00:00Z` });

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
  it('sends the picked ones, in order and up to the number, with the rating of the whole profile', () => {
    const found = parseGoogleReviews([one(1), one(2), one(3, 'ONE', undefined), one(4)]);
    found[2]!.text = '';
    const doc = mergeGoogle({ ...REVIEWS_DEFAULT, show: 2 }, found, '2026-12-25');
    expect(doc.google).toHaveLength(3);
    const item = { id: 'x', type: 'testimonial', data: { name: 'דנה', role: 'מספרה', quote: 'תודה' } };
    const out = reviewsForSite({ ...doc, picked: ['t:x', found[1]!.id, found[0]!.id, 'g:gone'] }, [item]);
    expect(out.list.map((x) => x.name)).toEqual(['דנה', 'לקוח 2']);
    expect(out).toMatchObject({ rating: 4, total: 4 });
    expect(reviewsForSite(doc, [item]).list).toEqual([]);
  });
  it('never grows past what a document can hold, and keeps the picked ones', () => {
    const many = Array.from({ length: 300 }, (_, i) => ({ id: `g:${i}`, name: 'א', stars: 5, text: 'א'.repeat(3000), at: `2026-01-${String((i % 28) + 1).padStart(2, '0')}` }));
    const doc = mergeGoogle({ ...REVIEWS_DEFAULT, picked: ['g:0'] }, many, '2026-12-25');
    expect(new TextEncoder().encode(JSON.stringify(doc)).length).toBeLessThan(330_000);
    expect(doc.picked).toEqual(['g:0']);
    expect(doc.stats?.total).toBe(300);
  });
  it('never sends the made-up reviews to visitors, only to the test link', () => {
    const doc = { ...withSamples(REVIEWS_DEFAULT, true), picked: ['x:1', 't:x', 'x:2'] };
    const item = { id: 'x', type: 'testimonial', data: { name: 'דנה', quote: 'תודה' } };
    const out = reviewsForSite(doc, [item]);
    expect(out.list.map((r) => r.name)).toEqual(['דנה']);
    expect(out).toHaveProperty('demo.length', 3);
    const clean = withSamples(doc, false);
    expect(clean.picked).toEqual(['t:x']);
    expect(reviewsForSite(clean, [item])).not.toHaveProperty('demo');
  });
  it('keeps the choice when the file is loaded again', () => {
    const found = parseGoogleReviews([one(1), one(2)]);
    const doc = mergeGoogle({ ...REVIEWS_DEFAULT, picked: [found[0]!.id, 't:x'] }, found, '2026-12-25');
    expect(mergeGoogle(doc, parseGoogleReviews([one(1), one(2), one(3)]), '2026-12-26').picked).toEqual([found[0]!.id, 't:x']);
    expect(autoPick(found, 1)).toEqual([found[1]!.id]);
  });
});
