import type { Data } from '@/lib/site/content';

/** Where a picture can go inside a portfolio project (the fields of lib/site/content.ts). */
export type Place = 'gallery' | 'shots' | 'cards' | 'cover';

export const PLACES: { id: Place; label: string; hint: string; max: number }[] = [
  { id: 'gallery', label: 'גלריה בדף הפרויקט', hint: 'כל התמונות, אחרי הקיימות', max: 20 },
  { id: 'shots', label: 'הכרטיס בדף הבית', hint: '3 הראשונות שבחרת', max: 3 },
  { id: 'cards', label: 'שלוש התמונות בראש דף הפרויקט', hint: '3 הראשונות שבחרת', max: 3 },
  { id: 'cover', label: 'תמונת קאבר', hint: 'הראשונה שבחרת מחליפה את הקאבר', max: 1 },
];

type Pic = { src: string; caption?: string };
export const picsAt = (d: Data, place: Place): Pic[] => {
  if (place === 'cover') return d.cover ? [{ src: String(d.cover) }] : [];
  const v = d[place];
  return Array.isArray(v) ? (v as Pic[]).filter((p) => p && p.src) : [];
};

/** How many of `count` new pictures a place can take. */
export function roomFor(d: Data, place: Place, count: number) {
  const max = PLACES.find((p) => p.id === place)!.max;
  return Math.min(count, place === 'gallery' ? Math.max(0, max - picsAt(d, place).length) : max);
}

/** The project with the new pictures in place. The gallery only grows; the short lists take the new ones first. */
export function placePictures(d: Data, place: Place, paths: string[]): Data {
  const fresh = paths.slice(0, roomFor(d, place, paths.length));
  if (!fresh.length) return d;
  if (place === 'cover') return { ...d, cover: fresh[0] };
  if (place === 'gallery') return { ...d, gallery: [...picsAt(d, place), ...fresh.map((src) => ({ src, caption: '' }))] };
  return { ...d, [place]: [...fresh.map((src) => ({ src })), ...picsAt(d, place)].slice(0, 3) };
}

/** The same pictures into several places at once: each takes from the first on, as many as it has room for. A place that already holds its share is left as it is. */
export function placeAll(d: Data, places: Place[], paths: string[]): Data {
  return places.reduce((cur, place) => {
    const there = picsAt(cur, place).map((p) => p.src);
    const share = paths.slice(0, PLACES.find((p) => p.id === place)!.max);
    return share.every((p) => there.includes(p)) ? cur : placePictures(cur, place, paths.filter((p) => place !== 'gallery' || !there.includes(p)));
  }, d);
}

const host = (u: unknown) => {
  const s = String(u ?? '').trim();
  try { return s ? new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`).hostname.replace(/^www\./, '').toLowerCase() : ''; } catch { return ''; }
};
export const sameSite = (a: unknown, b: unknown) => !!host(a) && host(a) === host(b);
