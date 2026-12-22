import { describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';

vi.mock('server-only', () => ({}));
vi.mock('@/server/supabase', () => ({ supabaseServer: async () => ({}) }));
vi.mock('@/server/env', () => ({ backendMode: () => 'local' }));

import { composeWith } from '@/studio/engine/compose';
import { matteSvg } from '@/studio/server/custom-templates';

describe('template from a user photo', () => {
  it('replaces the marked screen and leaves the rest of the photo untouched', async () => {
    const W = 400, H = 500;
    // a "photo": grey wall with a black phone whose screen is a white rectangle
    const base = await sharp({ create: { width: W, height: H, channels: 3, background: '#808080' } })
      .composite([
        { input: await sharp({ create: { width: 200, height: 360, channels: 3, background: '#000' } }).png().toBuffer(), left: 100, top: 70 },
        { input: await sharp({ create: { width: 180, height: 330, channels: 3, background: '#fff' } }).png().toBuffer(), left: 110, top: 85 },
      ])
      .png().toBuffer();
    const quad: [number, number][] = [[110, 85], [290, 85], [290, 415], [110, 415]];
    const matte = await sharp(Buffer.from(matteSvg(W, H, quad, 12))).png().toBuffer();
    const tpl = { id: 'c', name: 'c', width: W, height: H, screens: [{ id: 'screen', kind: 'phone' as const, quad: quad as never, aspect: 390 / 844 }] };
    const red = await sharp({ create: { width: 390, height: 844, channels: 3, background: '#ff0000' } }).png().toBuffer();
    const out = await composeWith(tpl, { base, mattes: [matte] }, [{ screenId: 'screen', image: red }], { scale: 1, format: 'png' });
    const { data, info } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
    const px = (x: number, y: number) => [0, 1, 2].map((c) => data[(y * info.width + x) * info.channels + c]!);
    expect(px(200, 250)).toEqual([255, 0, 0]);   // screen centre is now the screenshot
    expect(px(20, 20)).toEqual([128, 128, 128]); // the wall is untouched
    expect(px(104, 250)[0]).toBeLessThan(10);    // the phone body is untouched
  });
});
