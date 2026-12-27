import { describe, expect, it } from 'vitest';
import { cover, FIRST, layout, restore, retype, STORY, toggleWord, words, type Line, suits } from '@/lib/story';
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
    expect(layout({ ...FIRST, template: 'full' }, 1, measure).media).toEqual({ x: 0, y: 0, w: 1080, h: 1920 });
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
  it('keeps an ordinary photo whole and puts a screenshot in the phone', () => {
    expect(suits('phone', 3 / 4, true)).toBe('wide');
    expect(suits('full', 3 / 4, true)).toBe('full');
    expect(suits('wide', 0.46, true)).toBe('phone');
  });
  it('treats clips as before', () => {
    expect(suits('phone', 16 / 9, false)).toBe('wide');
    expect(suits('full', 16 / 9, false)).toBe('wide');
    expect(suits('wide', 9 / 16, false)).toBe('phone');
    expect(suits('full', 9 / 16, false)).toBe('full');
  });
});
