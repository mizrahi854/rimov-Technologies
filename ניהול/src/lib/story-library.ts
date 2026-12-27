/** The stories that were made: their days, and which of them a chosen range shows. */
export interface MadeStory { id: string; at: number; type: 'video' | 'image'; url: string; thumb: string | null }
export interface Range { from: string; to: string }

/** A name like 1798380000000-<uuid>.mp4: the moment it was made is part of it, so a list needs nothing else. */
export const STORY_ID = /^(\d{13})-[0-9a-f-]{36}\.(mp4|mov|m4v|webm|png|jpg|webp)$/;
export const dayOf = (at: number) => new Date(at).toLocaleDateString('en-CA');
export const daysAgo = (n: number, now = Date.now()) => { const d = new Date(now); d.setDate(d.getDate() - n); return dayOf(d.getTime()); };

/** Both ends are included; an empty end is open, and ends chosen the wrong way round still work. */
export function within<T extends { at: number }>(list: T[], { from, to }: Range): T[] {
  const [a, b] = from && to && from > to ? [to, from] : [from, to];
  return list.filter((s) => { const d = dayOf(s.at); return (!a || d >= a) && (!b || d <= b); });
}
export function byDay<T extends { at: number }>(list: T[]): { day: string; items: T[] }[] {
  const out: { day: string; items: T[] }[] = [];
  for (const s of [...list].sort((x, y) => y.at - x.at)) {
    const day = dayOf(s.at), last = out.at(-1);
    if (last?.day === day) last.items.push(s); else out.push({ day, items: [s] });
  }
  return out;
}
export function dayTitle(day: string, now = Date.now()): string {
  if (day === dayOf(now)) return 'היום';
  if (day === daysAgo(1, now)) return 'אתמול';
  const d = new Date(`${day}T12:00`);
  return d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) });
}
