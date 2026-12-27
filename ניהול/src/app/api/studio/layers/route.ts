import { NextResponse, type NextRequest } from 'next/server';
import sharp from 'sharp';
import { SAMPLE_BACKDROP } from '@/studio/assets/white.generated';
import { isHex } from '@/studio/engine/compose';
import { plateSvg } from '@/studio/engine/plate';
import { getTemplate, rawAssets } from '@/studio/engine/templates';
import { findTemplate, loadCustomAssets } from '@/studio/server/custom-templates';
import { bad, studioUser, unauthorized } from '@/studio/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const url = (mime: string, b: Buffer | string) => `data:${mime};base64,${typeof b === 'string' ? b : b.toString('base64')}`;
const even = (n: number) => Math.round(n / 2) * 2;

/** The parts of a template, at video size. The browser lays the videos into them and records. */
export async function GET(req: NextRequest) {
  if (!(await studioUser())) return unauthorized();
  const tpl = await findTemplate(req.nextUrl.searchParams.get('template') ?? '');
  if (!tpl) return bad('invalid_template', 404);
  try {
    const assets = getTemplate(tpl.id) ? rawAssets(tpl.id) : await loadCustomAssets(tpl.id);
    const width = tpl.backdrop ? 1080 : even(Math.min(1440, tpl.width * 2));
    const height = even((width * tpl.height) / tpl.width);
    let base = await sharp(assets.base).resize(width, height, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
    if (tpl.plate) {
      const color = req.nextUrl.searchParams.get('background');
      base = await sharp(Buffer.from(plateSvg(width, height, isHex(color) ? color : '#c9cacd', tpl.plate))).composite([{ input: base }]).png().toBuffer();
    }
    const screens = await Promise.all(tpl.screens.map(async (s, i) => ({
      id: s.id, kind: s.kind, aspect: s.aspect,
      quad: s.quad.map(([x, y]) => [(x * width) / tpl.width, (y * height) / tpl.height]),
      matte: url('image/png', await sharp(assets.mattes[i]).extractChannel(0).resize(width, height, { fit: 'fill', kernel: 'cubic' }).png().toBuffer()),
    })));
    return NextResponse.json({
      width, height, screens,
      base: url('image/webp', await sharp(base).webp({ quality: 93, alphaQuality: 100 }).toBuffer()),
      ...(tpl.backdrop ? { sample: url('image/webp', SAMPLE_BACKDROP) } : {}),
    });
  } catch (e) {
    console.error('[studio] layers failed:', e instanceof Error ? e.message : e);
    return bad('render_failed', 500);
  }
}
