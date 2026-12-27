import { describe, expect, it } from 'vitest';
import { cover, FIRST, layout, restore, retype, STORY, toggleWord, words, type Line, suits, filled, placed } from '@/lib/story';
import { labelColour } from '@/lib/mp4-colour';

const measure = (t: string, s: number) => t.length * s * 0.5;
const line = (text: string, mark: [number, number][] = []): Line => ({ id: 'x', place: 'top', text, tone: 'black', mark });

describe('story', () => {
  it('starts with the orange word of the first story', () => {
    const l = FIRST.lines[1]!;
    expect(l.text.slice(...l.mark[0]!)).toBe('אוטומציות');
  });
  it('colours a word and takes the colour back', () => {
    const l = line('אחד שתיים שלוש');
    const on = toggleWord(l, words(l)[1]!);
    expect(on.text.slice(...on.mark[0]!)).toBe('שתיים');
    expect(toggleWord(on, words(on)[1]!).mark).toEqual([]);
  });
  it('keeps the coloured word while the rest is retyped', () => {
    const l = line('אחד שתיים שלוש', [[4, 9]]);
    for (const t of ['ועוד אחד שתיים שלוש', 'אחד שתיים וארבע', 'שתיים שלוש']) { const r = retype(l, t); expect(r.text.slice(...r.mark[0]!)).toBe('שתיים'); }
    expect(retype(l, '').mark).toEqual([]);
  });
  it('keeps every box inside the frame, whatever the length', () => {
    for (const t of ['קצר', 'שורה ארוכה קצת יותר מדי בשביל המסך', 'מילה '.repeat(30).trim(), 'א'.repeat(120)]) {
      const l = layout({ ...FIRST, lines: [line(t)] }, 9 / 16, measure);
      expect(l.boxes.map((b) => b.text).join(' ')).toBe(t);
      for (const b of l.boxes) { expect(b.x).toBeGreaterThanOrEqual(STORY.side - 1); expect(b.x + b.w).toBeLessThanOrEqual(STORY.w - STORY.side + 1); }
    }
  });
  it('puts the video between the two blocks, and fills the frame in the full template', () => {
    for (const template of ['phone', 'wide'] as const) {
      const l = layout({ ...FIRST, template }, 16 / 9, measure);
      expect(l.media.y).toBeGreaterThan(l.blocks.top!.y + l.blocks.top!.h);
      expect(l.media.y + l.media.h).toBeLessThan(l.blocks.bottom!.y);
    }
    expect(layout({ ...FIRST, template: 'full' }, 9 / 16, measure).media).toEqual({ x: 0, y: 0, w: 1080, h: 1920 });
  });
  it('leaves empty lines out and survives no text at all', () => {
    const l = layout({ ...FIRST, lines: [line('  ')] }, 1, measure);
    expect(l.boxes).toEqual([]);
    expect(l.media.w).toBeGreaterThan(0);
  });
  it('covers without stretching', () => {
    const c = cover(1920, 1080, 1080, 1920);
    expect(c.w / c.h).toBeCloseTo(1080 / 1920);
    expect(c.h).toBe(1080);
  });
  it('ignores a broken draft', () => {
    for (const x of [null, '', '{}', '{"template":"phone","lines":[{}]}']) expect(restore(x)).toBe(FIRST);
    expect(restore(JSON.stringify(FIRST))).toEqual(FIRST);
  });
});

describe('colour label', () => {
  const film = (label: number[]) => {
    const text = (t: string) => [...t].map((c) => c.charCodeAt(0));
    const moov = [0, 0, 0, 27, ...text('moov'), 0, 0, 0, 19, ...text('colrnclx'), ...label];
    return new Uint8Array([0, 0, 0, 8, ...text('ftyp'), ...moov, 0, 0, 0, 23, ...text('mdatcolrnclx'), 0, 1, 0, 13, 0, 1, 128]).buffer;
  };
  const wrong = [0, 1, 0, 13, 0, 1, 128], right = [0, 1, 0, 1, 0, 1, 0];
  it('puts right the full-range label Safari writes, and nothing outside the index', () => {
    expect(new Uint8Array(labelColour(film(wrong)))).toEqual(new Uint8Array(film(right)));
  });
  it('leaves a correct label alone', () => {
    const other = [0, 9, 0, 16, 0, 9, 0];
    expect(new Uint8Array(labelColour(film(other)))).toEqual(new Uint8Array(film(other)));
    expect(labelColour(new ArrayBuffer(3)).byteLength).toBe(3);
  });
});

describe('template for a new picture', () => {
  it('opens every photo on the whole screen', () => {
    for (const r of [3 / 4, 0.46, 16 / 9]) expect(suits('phone', r, true)).toBe('full');
  });
  it('treats clips as before', () => {
    expect(suits('phone', 16 / 9, false)).toBe('wide');
    expect(suits('full', 16 / 9, false)).toBe('wide');
    expect(suits('wide', 9 / 16, false)).toBe('phone');
    expect(suits('full', 9 / 16, false)).toBe('full');
  });
});

describe('dragged lines', () => {
  const moved = (move?: [number, number]) => layout({ ...FIRST, template: 'full', lines: FIRST.lines.map((l) => (l.id === 'c' ? { ...l, move } : l)) }, 1, measure);
  it('moves one line anywhere and leaves the others', () => {
    const a = moved(), b = moved([120, 500]);
    const c = a.lines.find((l) => l.id === 'c')!.rect, d = b.lines.find((l) => l.id === 'c')!.rect;
    expect([d.x - c.x, d.y - c.y]).toEqual([120, 500]);
    expect(b.boxes.filter((x) => x.line !== 'c')).toEqual(a.boxes.filter((x) => x.line !== 'c'));
  });
  it('never leaves the frame', () => {
    const r = moved([9999, -9999]).lines.find((l) => l.id === 'c')!.rect;
    expect(r.x + r.w).toBeLessThanOrEqual(STORY.w);
    expect(r.y).toBeGreaterThanOrEqual(0);
  });
  it('is kept with the draft', () => {
    const s = { ...FIRST, lines: FIRST.lines.map((l) => ({ ...l, move: [5, 6] as [number, number] })) };
    expect(restore(JSON.stringify(s)).lines[0]!.move).toEqual([5, 6]);
    expect(restore(JSON.stringify({ ...s, lines: [{ ...s.lines[0], move: ['x', 1] }] }))).toEqual(FIRST);
  });
});

describe('moved picture', () => {
  it('fills the story until it is moved', () => {
    for (const r of [0.4, 9 / 16, 1, 16 / 9]) { const p = filled(r); expect(p.w).toBeGreaterThanOrEqual(1080 - 0.01); expect(p.h).toBeGreaterThanOrEqual(1920 - 0.01); expect(p.w / p.h).toBeCloseTo(r); expect(placed(p)).toEqual(p); }
  });
  it('goes down by what it was dragged and shrinks around its middle', () => {
    expect(placed(filled(9 / 16), { x: 0, y: 300, zoom: 1 })).toMatchObject({ x: 0, y: 300 });
    expect(placed(filled(9 / 16), { x: 0, y: 0, zoom: 0.5 })).toEqual({ x: 270, y: 480, w: 540, h: 960 });
  });
  it('always stays partly in sight', () => {
    for (const d of [-9999, 9999]) { const p = placed(filled(1), { x: d, y: d, zoom: 1 }); expect(p.x + p.w).toBeGreaterThanOrEqual(240); expect(p.x).toBeLessThanOrEqual(840); expect(p.y).toBeLessThanOrEqual(1680); }
  });
  it('is not kept with the draft', () => { expect(restore(JSON.stringify({ ...FIRST, view: { x: 1, y: 2, zoom: 2 } }))).toEqual(FIRST); });
});
