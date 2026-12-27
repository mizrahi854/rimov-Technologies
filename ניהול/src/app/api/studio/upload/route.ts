import { NextResponse, type NextRequest } from 'next/server';
import sharp from 'sharp';
import { bad, studioUser, unauthorized } from '@/studio/server/auth';
import { isId, jobDto, loadJob, newId, saveJob, storeCapture, type CaptureMeta } from '@/studio/server/job';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Adds the user's own screenshot (replacing a screen) as a reusable capture. */
export async function POST(req: NextRequest) {
  if (!(await studioUser())) return unauthorized();
  const form = await req.formData().catch(() => null);
  if (!form) return bad('invalid_body');
  const jobId = form.get('jobId');
  const device = form.get('device') === 'mobile' ? 'mobile' : 'desktop';
  const file = form.get('file');
  if (!isId(jobId) || !(file instanceof File)) return bad('invalid_body');
  if (file.size > 4_000_000) return bad('too_large', 413);
  const job = await loadJob(jobId);
  if (!job) return bad('invalid_job', 404);
  try {
    const input = Buffer.from(await file.arrayBuffer());
    const meta0 = await sharp(input, { limitInputPixels: 80_000_000 }).metadata();
    if (!meta0.width || !meta0.height || !['jpeg', 'png', 'webp', 'gif', 'avif', 'heif'].includes(meta0.format ?? '')) return bad('bad_image', 415);
    const out = await sharp(input, { limitInputPixels: 80_000_000 })
      .rotate()
      .resize({ width: 4000, height: 8000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 94, nearLossless: true })
      .toBuffer({ resolveWithObject: true });
    const meta: CaptureMeta = {
      id: newId(), device, label: file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 50) || 'צילום שהועלה', y: 0,
      width: out.info.width, height: out.info.height, kind: form.get('kind') === 'backdrop' ? 'backdrop' : 'upload', score: 0, page: 'upload', createdAt: Date.now(),
    };
    await storeCapture(job.id, meta, out.data);
    job.captures.push(meta);
    await saveJob(job);
    return NextResponse.json({ job: await jobDto(job), captureId: meta.id });
  } catch {
    return bad('bad_image', 415);
  }
}
