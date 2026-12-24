import { type NextRequest } from 'next/server';
import sharp from 'sharp';
import { composeMockup, composeWith } from '@/studio/engine/compose';
import { getTemplate } from '@/studio/engine/templates';
import { findTemplate, loadCustomAssets } from '@/studio/server/custom-templates';
import { bad, studioUser, unauthorized } from '@/studio/server/auth';

export const runtime = 'nodejs';

/** Template thumbnail: the device frames with a neutral RIMOV placeholder screen. */
function placeholder(w: number, h: number) {
  const bars = Array.from({ length: 5 }, (_, i) => `<rect x="${w * 0.1}" y="${h * (0.42 + i * 0.09)}" width="${w * (0.8 - (i % 3) * 0.18)}" height="${h * 0.025}" rx="${h * 0.0125}" fill="#ffffff" opacity="${0.16 - i * 0.02}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b1b1e"/><stop offset="1" stop-color="#0c0c0d"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><rect x="${w * 0.1}" y="${h * 0.14}" width="${w * 0.1}" height="${h * 0.012}" fill="#ff4d00"/><rect x="${w * 0.1}" y="${h * 0.2}" width="${w * 0.62}" height="${h * 0.06}" rx="${h * 0.01}" fill="#ffffff" opacity="0.9"/><rect x="${w * 0.1}" y="${h * 0.29}" width="${w * 0.42}" height="${h * 0.06}" rx="${h * 0.01}" fill="#ffffff" opacity="0.9"/>${bars}</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

export async function GET(req: NextRequest) {
  if (!(await studioUser())) return unauthorized();
  const id = req.nextUrl.searchParams.get('id') ?? '';
  const t = await findTemplate(id);
  if (!t) return bad('invalid_template', 404);
  const slots = await Promise.all(t.screens.map(async (s) => ({ screenId: s.id, image: await placeholder(s.kind === 'laptop' ? 1600 : 468, s.kind === 'laptop' ? 1000 : 1012) })));
  const img = getTemplate(t.id)
    ? await composeMockup(t.id, slots, { scale: t.width > 780 ? 0.5 : 1.2, format: 'webp', quality: 82, background: t.plate === 'studio' || t.plate === 'blinds' ? '#c9cacd' : t.plate === 'flat' ? '#ff5a1f' : '#f5b83d' })
    : await composeWith(t, await loadCustomAssets(t.id), slots, { scale: 1.2, format: 'webp', quality: 82 });
  return new Response(new Uint8Array(img), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': getTemplate(t.id) ? 'private, max-age=86400' : 'private, max-age=300' } });
}
