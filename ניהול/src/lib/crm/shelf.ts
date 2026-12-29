import type { ShelfItem } from './types';

export type ShelfArea = ShelfItem['area'];
/** The categories offered from the start. A new name typed in the form simply becomes another one. */
export const SHELF: Record<ShelfArea, string[]> = {
  asset: ['דומיינים', 'מנויים ושירותים', 'חשבונות ורשתות', 'מותג', 'סקילים', 'ציוד', 'אחר'],
  doc: ['עסק ורשויות', 'חוזים', 'טקסטים', 'קישורים', 'תמונות ועיצוב', 'אחר'],
};

/** Every category in its fixed order, then the owner's own ones by name. */
export function categoriesOf(area: ShelfArea, items: Pick<ShelfItem, 'category'>[]): string[] {
  const own = [...new Set(items.map((x) => x.category))].filter((c) => !SHELF[area].includes(c)).sort((a, b) => a.localeCompare(b, 'he'));
  return [...SHELF[area], ...own];
}

export function searchShelf<T extends Pick<ShelfItem, 'title' | 'category' | 'note' | 'url' | 'file'>>(items: T[], q: string): T[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((x) => { const all = [x.title, x.category, x.note, x.url, x.file?.name].join(' ').toLowerCase(); return words.every((w) => all.includes(w)); });
}

/** `rimov.co.il` → `https://rimov.co.il`; anything that is not a web address → null. */
export function webAddress(input: string): string | null {
  const s = input.trim();
  const full = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try { const u = new URL(full); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !/\s/.test(s) ? full : null; } catch { return null; }
}

export const daysTo = (day: string, today: string) => Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000);
