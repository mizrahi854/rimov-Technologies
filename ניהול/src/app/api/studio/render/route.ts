import { NextResponse, type NextRequest } from 'next/server';
import { clampBackdrop, clampCrop, composeMockup, composeWith, isHex, laptopImage, phoneImage, type ComposeOptions, type SlotInput } from '@/studio/engine/compose';
import { rawAssets } from '@/studio/engine/templates';
import { findTemplate, loadCustomAssets } from '@/studio/server/custom-templates';
import { framesCapture } from '@/studio/engine/phone';
import { bad, studioUser, unauthorized } from '@/studio/server/auth';
import { capturePath, isId, loadJob, newId } from '@/studio/server/job';
import { getFile, mimeOf, putFile, urlsFor } from '@/studio/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const isBuiltIn = (id: string) => { try { return !!rawAssets(id); } catch { return false; } };

interface Body {
  jobId?: string;
  templateId?: string;
  slots?: { screenId?: string; captureId?: string; crop?: { x?: number; y?: number; zoom?: number } }[];
  scale?: number;
  format?: 'png' | 'webp';
  persist?: boolean;
  background?: string;
  backdrop?: { captureId?: string; x?: number; y?: number; zoom?: number; blur?: number };
}

/**
 * Preview (default): returns a small WebP.
 * persist: renders at full resolution, stores it next to the original screenshots and returns its URL.
 */
export async function POST(req: NextRequest) {
  if (!(await studioUser())) return unauthorized();
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return bad('invalid_body');
  }
  if (!isId(body.jobId)) return bad('invalid_job');
  const tpl = await findTemplate(String(body.templateId));
  if (!tpl) return bad('invalid_template');
  const job = await loadJob(body.jobId);
  if (!job) return bad('invalid_job', 404);

  const slots: SlotInput[] = [];
  for (const s of tpl.screens) {
    const given = (body.slots ?? []).find((x) => x.screenId === s.id);
    if (!given || !isId(given.captureId) || !job.captures.some((c) => c.id === given.captureId)) return bad('missing_slot');
    try {
      let image = await getFile(capturePath(job.id, given.captureId));
      let crop = clampCrop(given.crop);
      const meta = job.captures.find((c) => c.id === given.captureId)!;
      if (s.kind === 'phone' && framesCapture(meta.kind, meta.width, meta.height)) {
        image = await phoneImage(image, crop);
        crop = clampCrop();
      } else if (s.kind === 'laptop') {
        const whole = await laptopImage(image, s.aspect, crop);
        if (whole) { image = whole; crop = clampCrop(); }
      }
      slots.push({ screenId: s.id, image, crop });
    } catch {
      return bad('missing_capture', 404);
    }
  }

  const background = isHex(body.background) ? body.background : undefined;
  let backdrop: ComposeOptions['backdrop'];
  if (tpl.backdrop) {
    const id = body.backdrop?.captureId;
    let image: Buffer | undefined;
    if (isId(id) && job.captures.some((c) => c.id === id)) {
      try { image = await getFile(capturePath(job.id, id)); } catch { return bad('missing_capture', 404); }
    }
    backdrop = { ...clampBackdrop(body.backdrop), image };
  }
  // Built-in templates ship their assets; the ones users made are loaded from storage.
  const build = async (scale: number, format: 'png' | 'webp', quality: number) =>
    'custom' in tpl || !isBuiltIn(tpl.id)
      ? composeWith(tpl, await loadCustomAssets(tpl.id), slots, { scale, format, quality })
      : composeMockup(tpl.id, slots, { scale, format, quality, background, backdrop });

  try {
    if (body.persist) {
      const format = body.format === 'webp' ? 'webp' : 'png';
      const scale = Math.min(tpl.plate ? 2400 / tpl.width : 5, Math.max(1, Number(body.scale) || 3));
      const image = await build(scale, format, 95);
      const path = `jobs/${job.id}/renders/${newId()}.${format}`;
      await putFile(path, image);
      const urls = await urlsFor([path]);
      return NextResponse.json({ url: urls[path], path, bytes: image.length, width: Math.round(tpl.width * scale), height: Math.round(tpl.height * scale), mime: mimeOf(path) });
    }
    // about 1800 px tall: a retina screen shows the editor at that size, and anything smaller is stretched
    const scale = Math.min(3, Math.max(0.8, 1800 / tpl.height));
    const image = await build(scale, 'webp', 90);
    return new NextResponse(new Uint8Array(image), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('[studio] render failed:', e instanceof Error ? e.message : e);
    return bad('render_failed', 500);
  }
}
