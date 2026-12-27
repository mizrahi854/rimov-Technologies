import { describe, expect, it } from 'vitest';
import { placeAll, placePictures, roomFor, sameSite } from '@/app/site/studio/_lib/to-project';

const pics = (n: number) => Array.from({ length: n }, (_, i) => ({ src: `old${i}`, caption: `c${i}` }));

describe('mockups into a project', () => {
  it('adds to the gallery and keeps what is there, captions included', () => {
    const d = placePictures({ title: 'x', gallery: pics(2) }, 'gallery', ['a']);
    expect(d).toEqual({ title: 'x', gallery: [...pics(2), { src: 'a', caption: '' }] });
  });
  it('never passes 20 in the gallery', () => {
    expect(roomFor({ gallery: pics(19) }, 'gallery', 3)).toBe(1);
    expect((placePictures({ gallery: pics(19) }, 'gallery', ['a', 'b']).gallery as unknown[]).length).toBe(20);
    const full = { gallery: pics(20) };
    expect(placePictures(full, 'gallery', ['a'])).toBe(full);
  });
  it('puts new card pictures first, three at most', () => {
    expect(placePictures({ shots: [{ src: 'o1' }, { src: 'o2' }] }, 'shots', ['a', 'b']).shots).toEqual([{ src: 'a' }, { src: 'b' }, { src: 'o1' }]);
  });
  it('replaces the cover with the first picture only', () => {
    expect(placePictures({ cover: 'o', gallery: pics(1) }, 'cover', ['a', 'b'])).toEqual({ cover: 'a', gallery: pics(1) });
  });
  it('puts every picture in the gallery and only the first three on the card, and does not repeat on a second try', () => {
    const paths = ['a', 'b', 'c', 'd', 'e'];
    const d = placeAll({ gallery: pics(1), shots: pics(3) }, ['gallery', 'shots', 'cover'], paths);
    expect((d.gallery as { src: string }[]).map((p) => p.src)).toEqual(['old0', ...paths]);
    expect(d.shots).toEqual([{ src: 'a' }, { src: 'b' }, { src: 'c' }]);
    expect(d.cover).toBe('a');
    expect(placeAll(d, ['gallery', 'shots', 'cover'], paths)).toEqual(d);
  });
  it('recognises the same site', () => {
    expect(sameSite('rentus.co.il', 'https://www.rentus.co.il/he')).toBe(true);
    expect(sameSite('', '')).toBe(false);
  });
});
