import { NextResponse, type NextRequest } from 'next/server';
import sharp from 'sharp';
import { bad, studioUser, unauthorized } from '@/studio/server/auth';
import { createCustomTemplate } from '@/studio/server/custom-templates';
import { removeTemplate } from '@/studio/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** "Template from my photo": the photo plus the four corners of the screen the user marked on it. */
export async function POST(req: NextRequest) {
  if (!(await studioUser())) return unauthorized();
  const form = await req.formData().catch(() => null);
  if (!form) return bad('invalid_body');
  const file = form.get('file');
  const kind = form.get('kind') === 'laptop' ? 'laptop' : 'phone';
  const name = String(form.get('name') ?? '');
  if (!(file instanceof File)) return bad('invalid_body');
  if (file.size > 4_200_000) return bad('too_large', 413);
  let quadNorm: number[][];
  try {
    quadNorm = JSON.parse(String(form.get('quad') ?? '[]'));
    if (!Array.isArray(quadNorm) || quadNorm.length !== 4 || quadNorm.some((p) => !Array.isArray(p) || p.length !== 2)) throw new Error();
  } catch {
    return bad('bad_quad');
  }
  try {
    const image = Buffer.from(await file.arrayBuffer());
    const m = await sharp(image, { limitInputPixels: 80_000_000 }).metadata();
    if (!m.width || !m.height || !['jpeg', 'png', 'webp', 'avif', 'heif'].includes(m.format ?? '')) return bad('bad_image', 415);
    const t = await createCustomTemplate({ name, kind, image, quadNorm });
    return NextResponse.json({ template: { id: t.id, name: t.name, width: t.width, height: t.height, custom: true, screens: t.screens.map((s) => ({ id: s.id, kind: s.kind })) } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    if (msg === 'bad_quad') return bad('bad_quad');
    if (msg.startsWith('storage')) return bad('storage', 500);
    console.error('[studio] template failed:', msg);
    return bad('bad_image', 415);
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await studioUser())) return unauthorized();
  const id = req.nextUrl.searchParams.get('id') ?? '';
  if (!/^[0-9a-f-]{36}$/.test(id)) return bad('invalid_template');
  await removeTemplate(id);
  return NextResponse.json({ ok: true });
}
