/**
 * Story maker: the words on boxes, and where everything sits on a 1080×1920 story.
 * Measuring text is passed in, so the same layout serves the preview, the saved film and the tests.
 */
export const STORY = { w: 1080, h: 1920, side: 60, seconds: 60 } as const;
/** Several photos in one story: how long each one stays, and how long the change takes. */
export const SLIDE = { seconds: 3, fade: 0.5, max: 10 } as const;
export const ORANGE = '#FF4D00';
export type Tone = 'white' | 'black' | 'orange';
export const TONES: Record<Tone, { bg: string; ink: string; label: string }> = {
  white: { bg: '#ffffff', ink: '#000000', label: 'לבן' },
  black: { bg: '#000000', ink: '#ffffff', label: 'שחור' },
  orange: { bg: ORANGE, ink: '#ffffff', label: 'כתום' },
};
export type Template = 'phone' | 'wide' | 'full';
export type Place = 'top' | 'bottom';
/** `mark` = the characters written in orange, as [from, to) pairs. */
/** `move` = how far the line was dragged from its usual place, sideways and down. */
export interface Line { id: string; place: Place; text: string; tone: Tone; mark: [number, number][]; move?: [number, number] }
/** Where the owner put the picture: moved from its usual place, and its size against the usual one. */
export interface View { x: number; y: number; zoom: number }
export const VIEW: View = { x: 0, y: 0, zoom: 1 };
export const ZOOM = { min: 0.4, max: 2.5 } as const;

export interface Story {
  template: Template;
  lines: Line[];
  /** text size, 1 = as in the first story */
  size: number;
  /** how far each block was dragged from its usual place */
  shift: Record<Place, number>;
  backdrop: 'video' | 'black';
  sound: boolean;
  enter: boolean;
  /** belongs to the chosen picture, so it is not kept with the draft */
  view?: View;
}

export const FIRST: Story = {
  template: 'phone',
  size: 1, shift: { top: 0, bottom: 0 }, backdrop: 'video', sound: true, enter: true,
  lines: [
    { id: 'a', place: 'top', text: 'ככה נראית מערכת שבנויה סביב העסק', tone: 'white', mark: [] },
    { id: 'b', place: 'top', text: 'לקוחות, עסקאות, כספים ואוטומציות', tone: 'black', mark: [[23, 32]] },
    { id: 'c', place: 'top', text: 'הכל במקום אחד', tone: 'orange', mark: [] },
    { id: 'd', place: 'bottom', text: 'רוצים להבין מה אפשר לבנות לעסק שלכם?', tone: 'white', mark: [] },
    { id: 'e', place: 'bottom', text: 'שלחו לנו הודעה', tone: 'white', mark: [] },
  ],
};

export interface Word { text: string; from: number; to: number; on: boolean }
export function words(l: Pick<Line, 'text' | 'mark'>): Word[] {
  return [...l.text.matchAll(/\S+/g)].map((m) => {
    const from = m.index, to = from + m[0].length;
    return { text: m[0], from, to, on: l.mark.some(([a, b]) => a < to && b > from) };
  });
}
export function toggleWord(l: Line, w: Word): Line {
  const rest = l.mark.filter(([a, b]) => !(a < w.to && b > w.from));
  return { ...l, mark: w.on ? rest : [...rest, [w.from, w.to] as [number, number]].sort((x, y) => x[0] - y[0]) };
}
/** Typing keeps the orange words that were not touched: what is before the change stays, what is after it moves along. */
export function retype(l: Line, text: string): Line {
  let head = 0;
  while (head < text.length && head < l.text.length && text[head] === l.text[head]) head++;
  let tail = 0;
  while (tail < text.length - head && tail < l.text.length - head && text[text.length - 1 - tail] === l.text[l.text.length - 1 - tail]) tail++;
  const end = l.text.length - tail, by = text.length - l.text.length;
  const mark = l.mark.flatMap(([a, b]): [number, number][] => {
    const from = a >= end ? a + by : Math.min(a, head), to = b >= end ? b + by : Math.min(b, head);
    return to > from ? [[from, to]] : [];
  });
  return { ...l, text, mark };
}

export type Measure = (text: string, size: number) => number;
export interface Box { line: string; place: Place; text: string; tone: Tone; mark: [number, number][]; size: number; pad: number; x: number; y: number; w: number; h: number; r: number }
export interface Rect { x: number; y: number; w: number; h: number }
export interface Layout { boxes: Box[]; media: Rect; blocks: Partial<Record<Place, Rect>>; /** every line where it finally stands */ lines: { id: string; rect: Rect }[] }

const TEXT = 47, PAD = 28, ABOVE = 19, BELOW = 21, GAP = 8;
const EDGE = 16;
const TOP = 196, BOTTOM = 1690, NEAR = 40;

/** A line that is a little too long shrinks; a line that is much too long goes over two boxes. */
function rows(l: Line, target: number, measure: Measure) {
  const room = (s: number) => STORY.w - STORY.side * 2 - (PAD * 2 * s) / TEXT;
  const one = measure(l.text, target);
  if (one <= room(target)) return [{ from: 0, to: l.text.length, size: target }];
  const fit = Math.floor((target * (STORY.w - STORY.side * 2)) / (one + (PAD * 2 * target) / TEXT));
  if (fit >= target * 0.8) return [{ from: 0, to: l.text.length, size: fit }];
  const out: { from: number; to: number; size: number }[] = [];
  for (const w of words(l)) {
    const last = out.at(-1);
    if (last && measure(l.text.slice(last.from, w.to), target) <= room(target)) last.to = w.to;
    else out.push({ from: w.from, to: w.to, size: target });
  }
  // one endless word: shrink it rather than let it leave the frame
  for (const r of out) { const n = measure(l.text.slice(r.from, r.to), target); if (n > room(target)) r.size = Math.max(12, Math.floor((target * (STORY.w - STORY.side * 2)) / (n + (PAD * 2 * target) / TEXT))); }
  return out;
}

export function layout(s: Story, ratio: number, measure: Measure): Layout {
  // a wide clip is short: the words sit close to it and the whole group is centred
  const tall = { top: 0, bottom: 0 };
  let near: Record<Place, number> | null = null;
  const block = (place: Place) => {
    const boxes: Box[] = [];
    let y = 0;
    for (const l of s.lines) {
      if (l.place !== place || !l.text.trim()) continue;
      for (const r of rows(l, Math.round(TEXT * s.size), measure)) {
        const k = r.size / TEXT, text = l.text.slice(r.from, r.to);
        const w = measure(text, r.size) + PAD * 2 * k, h = r.size + (ABOVE + BELOW) * k;
        const mark = l.mark.flatMap(([a, b]): [number, number][] => { const x = Math.max(a, r.from) - r.from, z = Math.min(b, r.to) - r.from; return z > x ? [[x, z]] : []; });
        boxes.push({ line: l.id, place, text, tone: l.tone, mark, size: r.size, pad: ABOVE * k, x: (STORY.w - w) / 2, y, w, h, r: 14 });
        y += h + GAP;
      }
    }
    const height = Math.max(0, y - GAP);
    tall[place] = height;
    const home = near ? near[place] : place === 'top' ? TOP : BOTTOM - height;
    const at = Math.min(STORY.h - height - 20, Math.max(20, home + s.shift[place]));
    boxes.forEach((b) => { b.y += at; });
    const x = Math.min(...boxes.map((b) => b.x));
    return { boxes, rect: boxes.length ? { x, y: at, w: STORY.w - x * 2, h: height } : undefined };
  };
  let top = block('top'), bottom = block('bottom');
  if (s.template === 'wide') {
    const clip = Math.min((STORY.w - 40) / ratio, BOTTOM - TOP - tall.top - tall.bottom - NEAR * 2), all = tall.top + tall.bottom + clip + NEAR * 2;
    const start = (STORY.h - all) / 2;
    near = { top: start, bottom: start + all - tall.bottom };
    top = block('top'); bottom = block('bottom');
  }
  const from = top.rect ? top.rect.y + top.rect.h + 18 : TOP, to = bottom.rect ? bottom.rect.y - 18 : BOTTOM;
  const room = Math.max(200, to - from);
  let media = filled(ratio);
  if (s.template !== 'full') {
    const shape = s.template === 'phone' ? PHONE.w / PHONE.h : ratio;
    const w = Math.min(STORY.w - (s.template === 'phone' ? 240 : 40), room * shape), h = w / shape;
    media = { x: (STORY.w - w) / 2, y: from + (room - h) / 2, w, h };
  }
  media = placed(media, s.view);
  // lines that were dragged leave their block, but never the frame
  const boxes = [...top.boxes, ...bottom.boxes], lines: Layout['lines'] = [];
  for (const l of s.lines) {
    const own = boxes.filter((b) => b.line === l.id);
    if (!own.length) continue;
    const x = Math.min(...own.map((b) => b.x)), y = own[0]!.y, w = STORY.w - x * 2, h = own.at(-1)!.y + own.at(-1)!.h - y;
    const [mx, my] = l.move ?? [0, 0];
    const dx = Math.min(STORY.w - EDGE - w, Math.max(EDGE, x + mx)) - x, dy = Math.min(STORY.h - EDGE - h, Math.max(EDGE, y + my)) - y;
    if (l.move) own.forEach((b) => { b.x += dx; b.y += dy; });
    lines.push({ id: l.id, rect: l.move ? { x: x + dx, y: y + dy, w, h } : { x, y, w, h } });
  }
  return { boxes, lines, media, blocks: { ...(top.rect ? { top: top.rect } : {}), ...(bottom.rect ? { bottom: bottom.rect } : {}) } };
}

/** The smallest shape that fills the whole story, centred. */
export function filled(ratio: number): Rect {
  const h = Math.max(STORY.h, STORY.w / ratio), w = h * ratio;
  return { x: (STORY.w - w) / 2, y: (STORY.h - h) / 2, w, h };
}
/** The picture after it was moved and resized. A good part of it always stays in sight, so it cannot be lost. */
export function placed(r: Rect, v: View = VIEW): Rect {
  const w = r.w * v.zoom, h = r.h * v.zoom, seen = 240;
  const keep = (at: number, size: number, all: number) => Math.min(all - Math.min(seen, size), Math.max(Math.min(seen, size) - size, at));
  return { x: keep(r.x + (r.w - w) / 2 + v.x, w, STORY.w), y: keep(r.y + (r.h - h) / 2 + v.y, h, STORY.h), w, h };
}

/** The phone picture and the screen in it (assets/phone.webp). */
export const PHONE = { w: 512, h: 1030, screen: { x: 22, y: 20, w: 470, h: 991 } } as const;

/** The template a new clip or photo opens in; a choice that already suits it is kept. */
export function suits(now: Template, ratio: number, photo: boolean): Template {
  // a photo fills the whole screen; the owner can still choose another template
  if (photo) return 'full';
  if (ratio > 1) return 'wide';
  return now === 'wide' && ratio !== 1 ? 'phone' : now;
}

/** What to take from a picture so that it covers a shape. */
export function cover(sw: number, sh: number, w: number, h: number): Rect {
  const k = Math.min(sw / w, sh / h);
  return { x: (sw - w * k) / 2, y: (sh - h * k) / 2, w: w * k, h: h * k };
}

/** Reads back what was kept on the device; anything unexpected falls back to the first story. */
export function restore(raw: string | null): Story {
  try {
    const s = JSON.parse(raw ?? '') as Story;
    const ok = ['phone', 'wide', 'full'].includes(s.template) && Array.isArray(s.lines) && s.lines.length <= 12
      && s.lines.every((l) => typeof l.id === 'string' && typeof l.text === 'string' && l.tone in TONES && (l.place === 'top' || l.place === 'bottom') && Array.isArray(l.mark) && l.mark.every((m) => Array.isArray(m) && m.length === 2) && (l.move === undefined || (Array.isArray(l.move) && l.move.length === 2 && l.move.every((v) => Number.isFinite(v)))));
    if (!ok) return FIRST;
    const n = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
    return { template: s.template, lines: s.lines, size: n(s.size, 0.7, 1.4, 1), shift: { top: n(s.shift?.top, -1920, 1920, 0), bottom: n(s.shift?.bottom, -1920, 1920, 0) }, backdrop: s.backdrop === 'black' ? 'black' : 'video', sound: s.sound !== false, enter: s.enter !== false };
  } catch { return FIRST; }
}
