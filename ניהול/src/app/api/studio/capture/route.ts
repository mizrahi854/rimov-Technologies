import { NextResponse, type NextRequest } from 'next/server';
import { captureShots, type ShotRequest } from '@/studio/scanner/scan';
import { parseTarget, UnsafeUrlError } from '@/studio/scanner/ssrf';
import { bad, studioUser, unauthorized } from '@/studio/server/auth';
import { isId, jobDto, loadJob, newId, saveJob, storeCapture, type CaptureMeta } from '@/studio/server/job';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

let active = 0;

/** Captures specific areas of the page: custom regions or an inner page of the same site. */
export async function POST(req: NextRequest) {
  if (!(await studioUser())) return unauthorized();
  let body: { jobId?: string; url?: string; shots?: ShotRequest[] };
  try {
    body = await req.json();
  } catch {
    return bad('invalid_body');
  }
  if (!isId(body.jobId)) return bad('invalid_job');
  const job = await loadJob(body.jobId);
  if (!job) return bad('invalid_job', 404);
  const shots = (Array.isArray(body.shots) ? body.shots : []).slice(0, 8).filter(
    (s) => (s.device === 'desktop' || s.device === 'mobile') && Number.isFinite(s.y) && s.y >= 0 && s.y < 60000,
  ).map((s) => ({ device: s.device, y: Math.round(s.y), height: s.height && Number.isFinite(s.height) ? Math.min(6000, Math.max(200, Math.round(s.height))) : undefined, label: String(s.label ?? '').slice(0, 60) }));
  if (!shots.length) return bad('no_shots');

  let target: URL;
  try {
    target = parseTarget(body.url || job.url);
  } catch (e) {
    return bad(e instanceof UnsafeUrlError ? e.reason : 'invalid_url');
  }
  const strip = (h: string) => h.replace(/^www\./, '');
  if (strip(new URL(job.url).hostname) !== strip(target.hostname)) return bad('other_site');
  if (active >= 2) return NextResponse.json({ error: 'busy' }, { status: 429 });
  active++;
  try {
    const results = await captureShots(target.href, shots);
    for (const r of results) {
      const meta: CaptureMeta = {
        id: newId(), device: r.device, label: r.label || 'אזור שנבחר', y: r.y, width: r.width, height: r.height,
        kind: 'custom', score: 0, page: target.href, createdAt: Date.now(),
      };
      await storeCapture(job.id, meta, r.image);
      job.captures.push(meta);
    }
    await saveJob(job);
    return NextResponse.json({ job: await jobDto(job), added: results.length });
  } catch (e) {
    console.error('[studio] capture failed:', e instanceof Error ? e.message : e);
    return bad('scan_failed', 500);
  } finally {
    active--;
  }
}
