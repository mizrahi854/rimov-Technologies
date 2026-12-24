import { NextResponse, type NextRequest } from 'next/server';
import { clampCrop, isHex } from '@/studio/engine/compose';
import { getTemplate } from '@/studio/engine/templates';
import { bad, studioUser, unauthorized } from '@/studio/server/auth';
import { isId, jobDto, loadJob, saveJob, type SavedComposition } from '@/studio/server/job';
import { removeJob } from '@/studio/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!(await studioUser())) return unauthorized();
  const id = req.nextUrl.searchParams.get('id');
  if (!isId(id)) return bad('invalid_job');
  const job = await loadJob(id);
  if (!job) return bad('not_found', 404);
  return NextResponse.json({ job: await jobDto(job) });
}

/** Saves the compositions (which template shows which screenshot, and the crops). */
export async function PUT(req: NextRequest) {
  if (!(await studioUser())) return unauthorized();
  let body: { id?: string; compositions?: SavedComposition[] };
  try {
    body = await req.json();
  } catch {
    return bad('invalid_body');
  }
  if (!isId(body.id)) return bad('invalid_job');
  const job = await loadJob(body.id);
  if (!job) return bad('not_found', 404);
  const known = new Set(job.captures.map((c) => c.id));
  job.compositions = (Array.isArray(body.compositions) ? body.compositions : []).slice(0, 40).flatMap((c) => {
    if (!isId(c.id) || !getTemplate(String(c.templateId))) return [];
    const slots: SavedComposition['slots'] = {};
    for (const [k, v] of Object.entries(c.slots ?? {})) if (known.has(v?.captureId)) slots[k.slice(0, 20)] = { captureId: v.captureId, crop: clampCrop(v.crop) };
    return [{ id: c.id, templateId: c.templateId, slots, selected: !!c.selected, ...(isHex(c.background) ? { background: c.background } : {}) }];
  });
  await saveJob(job);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  if (!(await studioUser())) return unauthorized();
  const id = req.nextUrl.searchParams.get('id');
  if (!isId(id)) return bad('invalid_job');
  await removeJob(id);
  return NextResponse.json({ ok: true });
}
