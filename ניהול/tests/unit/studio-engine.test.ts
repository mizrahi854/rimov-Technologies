import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { composeMockup, cropWindow, clampCrop, laptopImage } from '@/studio/engine/compose';
import { laptopFit } from '@/studio/engine/laptop';
import { applyHomography, homographyFromPoints } from '@/studio/engine/homography';
import { TEMPLATES } from '@/studio/engine/templates';

describe('homography', () => {
  it('maps the four source corners onto the four destination corners', () => {
    const src = [[0, 0], [100, 0], [100, 50], [0, 50]] as const;
    const dst = [[10, 5], [210, 30], [190, 160], [20, 120]] as const;
    const H = homographyFromPoints(src, dst);
    src.forEach((p, i) => {
      const [x, y] = applyHomography(H, p[0], p[1]);
      expect(x).toBeCloseTo(dst[i]![0], 6);
      expect(y).toBeCloseTo(dst[i]![1], 6);
    });
  });
});

describe('crop window', () => {
  it('keeps the screen aspect ratio and stays inside the image', () => {
    const w = cropWindow(1440, 3000, 1.6, clampCrop({ x: 2, y: 5, zoom: 1 }));
    expect(w.width / w.height).toBeCloseTo(1.6, 1);
    expect(w.top + w.height).toBeLessThanOrEqual(3000);
    const z = cropWindow(1440, 900, 1.6, { x: 0.5, y: 0.5, zoom: 2 });
    expect(z.width).toBe(720);
  });
});

describe('a picture wider than a laptop screen', () => {
  it('is shown whole, and fills the screen when zoomed in', () => {
    expect(laptopFit(1440, 900, 1.6, clampCrop())).toBeNull();
    const f = laptopFit(1920, 1080, 1.6, clampCrop())!;
    expect([f.x, f.y, f.w, f.h]).toEqual([0, 0, 1, 1]);
    expect(f.height).toBeCloseTo(0.9);
    expect(f.before).toBeCloseTo(0.045);
    expect(laptopFit(1920, 1080, 1.6, { x: 0.5, y: 0, zoom: 2 })!.height).toBe(1);
  });
  it('keeps both of its edges, in the shape of the screen', async () => {
    const bar = (background: string) => ({ create: { width: 40, height: 1000, channels: 3 as const, background } });
    const wide = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#fff' } }).composite([{ input: bar('#ff0000'), left: 0, top: 0 }, { input: bar('#0000ff'), left: 1960, top: 0 }]).png().toBuffer();
    const { data, info } = await sharp((await laptopImage(wide, 1.6))!).raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([2000, 1250]);
    const at = (x: number) => [...data.subarray((625 * 2000 + x) * 3, (625 * 2000 + x) * 3 + 3)];
    expect([at(20), at(1980)]).toEqual([[255, 0, 0], [0, 0, 255]]);
  });
});

describe('composeMockup', () => {
  // Four coloured quadrants: the colour at each screen corner must come from the matching image corner.
  async function quadrants(w: number, h: number) {
    return sharp({ create: { width: w, height: h, channels: 3, background: '#000' } })
      .composite([
        { input: { create: { width: w / 2, height: h / 2, channels: 3, background: '#ff0000' } }, left: 0, top: 0 },
        { input: { create: { width: w / 2, height: h / 2, channels: 3, background: '#0000ff' } }, left: w / 2, top: 0 },
        { input: { create: { width: w / 2, height: h / 2, channels: 3, background: '#ffffff' } }, left: w / 2, top: h / 2 },
        { input: { create: { width: w / 2, height: h / 2, channels: 3, background: '#ffff00' } }, left: 0, top: h / 2 },
      ])
      .png()
      .toBuffer();
  }

  it('puts the screenshot on the perspective screen of every template, with no green left over', async () => {
    for (const t of TEMPLATES) {
      const slots = await Promise.all(
        t.screens.map(async (s) => ({ screenId: s.id, image: await quadrants(s.kind === 'laptop' ? 1600 : 468, s.kind === 'laptop' ? 1000 : 1012) })),
      );
      const png = await composeMockup(t.id, slots, { scale: 2 });
      const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
      expect(info.width).toBe(t.width * 2);
      // no pure keying green anywhere
      let green = 0;
      for (let i = 0; i < data.length; i += 3) { const [r = 0, g = 0, b = 0] = [data[i], data[i + 1], data[i + 2]]; if (g > 150 && g - Math.max(r, b) > 100) green++; }
      expect(green).toBe(0);
      // just inside each quad corner the colour is the image's corner colour
      const first = t.screens[0]!;
      const px = (x: number, y: number) => {
        const o = (Math.round(y) * info.width + Math.round(x)) * 3;
        return [data[o], data[o + 1], data[o + 2]];
      };
      const tl = first.quad[0];
      const cx = first.quad.reduce((a, p) => a + p[0], 0) / 4;
      const cy = first.quad.reduce((a, p) => a + p[1], 0) / 4;
      const inward = (p: readonly [number, number]) => [(p[0] + (cx - p[0]) * 0.12) * 2, (p[1] + (cy - p[1]) * 0.12) * 2] as const;
      const c = px(...inward(tl));
      expect(c[0]).toBeGreaterThan(200); // red quadrant: top-left of the screenshot
      expect(c[1]).toBeLessThan(60);
      expect(c[2]).toBeLessThan(60);
    }
  }, 120000);

  it('puts a cut-out frame on the chosen colour, or on the colour of the site', async () => {
    const red = await sharp({ create: { width: 390, height: 844, channels: 3, background: '#d02020' } }).png().toBuffer();
    const corner = async (background?: string) => {
      const png = await composeMockup('hand-tall', [{ screenId: 'phone', image: red }], { scale: 0.5, background });
      return [...(await sharp(png).extract({ left: 380, top: 250, width: 1, height: 1 }).removeAlpha().raw().toBuffer())];
    };
    const [r, g, b] = await corner('#2040c0');
    expect(b!).toBeGreaterThan(r! + 60);
    expect(g!).toBeLessThan(b!);
    const auto = await corner();
    expect(auto[0]!).toBeGreaterThan(auto[2]! + 60);
  }, 60000);

  it('has the three studio frames, on grey or on the colour of the site', async () => {
    const blue = await sharp({ create: { width: 800, height: 1000, channels: 3, background: '#2050e0' } }).png().toBuffer();
    for (const [id, screenId] of [['studio-laptop', 'laptop'], ['studio-tilt', 'laptop'], ['studio-hand', 'phone']] as const) {
      const top = async (background?: string) => {
        const png = await composeMockup(id, [{ screenId, image: blue }], { scale: 0.5, background });
        return [...(await sharp(png).extract({ left: 6, top: 6, width: 1, height: 1 }).removeAlpha().raw().toBuffer())] as number[];
      };
      const grey = await top('#c9cacd');
      expect(Math.max(...grey) - Math.min(...grey)).toBeLessThan(12);
      const site = await top();
      expect(site[2]!).toBeGreaterThan(site[0]! + 15);
    }
  }, 60000);
});
