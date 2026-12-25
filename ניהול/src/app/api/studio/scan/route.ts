import { NextResponse, type NextRequest } from 'next/server';
import { parseTarget, UnsafeUrlError } from '@/studio/scanner/ssrf';
import { scanSite, type ScannedSection } from '@/studio/scanner/scan';
import { bad, studioUser, unauthorized } from '@/studio/server/auth';
import { isId, jobDto, loadJob, newId, saveJob, storeCapture, type CaptureMeta, type JobFile } from '@/studio/server/job';
import { putFile } from '@/studio/server/store';
import { overviewPath } from '@/studio/server/job';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Chromium is heavy: at most two scans at a time per server instance.
let active = 0;

function errorCode(e: unknown): string {
  if (e instanceof UnsafeUrlError) return e.reason;
  const m = e instanceof Error ? e.message : '';
  if (m === 'no_content') return 'no_content';
  if (/ERR_NAME_NOT_RESOLVED|ENOTFOUND/.test(m)) return 'unresolvable';
  if (/Timeout|timeout/.test(m)) return 'timeout';
  if (/storage/.test(m)) return 'storage';
  return 'scan_failed';
}

/** Streams progress lines (NDJSON) and finishes with the job. */
export async function POST(req: NextRequest) {
  if (!(await studioUser())) return unauthorized();
  let body: { url?: string; mode?: string; device?: string; jobId?: string; append?: boolean };
  try {
    body = await req.json();
  } catch {
    return bad('invalid_body');
  }
  let target: URL;
  try {
    target = parseTarget(body.url ?? '');
  } catch (e) {
    return bad(errorCode(e));
  }
  const mode: 'auto' | 'manual' = body.mode === 'manual' ? 'manual' : 'auto';
  const device = body.device === 'mobile' ? 'mobile' : 'desktop';
  if (!isId(body.jobId)) return bad('invalid_job');
  const jobId = body.jobId;
  const append = body.append === true;
  if (append) {
    // Adding another page to a session: it must exist and belong to the same site.
    const existing = await loadJob(jobId);
    if (!existing) return bad('invalid_job', 404);
    const strip = (h: string) => h.replace(/^www\./, '');
    if (strip(new URL(existing.url).hostname) !== strip(target.hostname)) return bad('other_site');
  }
  if (active >= 2) return NextResponse.json({ error: 'busy' }, { status: 429 });
  active++;

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      const send = (o: unknown) => {
        try {
          ctrl.enqueue(enc.encode(JSON.stringify(o) + '\n'));
        } catch { /* client went away */ }
      };
      try {
        const result = await scanSite(target.href, { device, overview: mode === 'manual' && !append, progress: (message) => send({ type: 'progress', message }) });
        send({ type: 'progress', message: 'שומר את הצילומים…' });
        const mine: CaptureMeta[] = [];
        const mySections: JobFile['sections'] = [];
        const sc = result.scan;
        const stored = await Promise.all(
          sc.sections.map(async (s: ScannedSection) => {
            const meta: CaptureMeta = {
              id: newId(), device: s.device, label: s.label, y: s.y, width: s.width, height: s.height,
              kind: s.kind, score: s.score, page: result.url, createdAt: Date.now(),
            };
            await storeCapture(jobId, meta, s.image);
            mine.push(meta);
            mySections.push({ id: meta.id, device: s.device, label: s.label, y: s.y, blockHeight: s.blockHeight, kind: s.kind, score: s.score, captureId: meta.id });
            return meta;
          }),
        );
        void stored;
        let overviewInfo: JobFile['overview'][typeof device] | undefined;
        if (sc.overview && !append) {
          await putFile(overviewPath(jobId, device), sc.overview.image);
          overviewInfo = { width: sc.overview.width, height: sc.overview.height, scale: sc.overview.scale, pageHeight: sc.pageHeight };
        }
        // The desktop and mobile scans run in parallel and both write the session file: merge, then re-check.
        let job: JobFile | null = null;
        for (let attempt = 0; attempt < 4; attempt++) {
          job = (await loadJob(jobId)) ?? {
            id: jobId, url: result.url, title: result.title, mode, createdAt: Date.now(),
            captures: [], overview: {}, sections: [], links: [], compositions: [],
          };
          const have = new Set(job.captures.map((c) => c.id));
          if (mine.every((m) => have.has(m.id)) && (!overviewInfo || job.overview[device])) break;
          for (const m of mine) if (!have.has(m.id)) job.captures.push(m);
          const haveSec = new Set(job.sections.map((x) => x.id));
          for (const x of mySections) if (!haveSec.has(x.id)) job.sections.push(x);
          if (overviewInfo) job.overview[device] = overviewInfo;
          if (!job.links.length && result.links.length) job.links = result.links;
          if (result.colors.length && (device === 'desktop' || !job.colors?.length) && !append) job.colors = result.colors;
          await saveJob(job);
          await new Promise((r) => setTimeout(r, 1200));
        }
        send({ type: 'done', job: await jobDto(job!), page: result.url });
      } catch (e) {
        console.error('[studio] scan failed:', e instanceof Error ? e.message : e);
        send({ type: 'error', code: errorCode(e) });
      } finally {
        active--;
        try {
          ctrl.close();
        } catch { /* already closed */ }
      }
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
}
