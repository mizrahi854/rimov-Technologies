import { NextResponse, type NextRequest } from 'next/server';
import { clampBackdrop, clampCrop, isHex } from '@/studio/engine/compose';
import { findTemplate } from '@/studio/server/custom-templates';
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
  const list = (Array.isArray(body.compositions) ? body.compositions : []).slice(0, 40);
  // templates the user made live in storage, so they are looked up too (their mockups used to be dropped here)
  const valid = new Set<string>();
  for (const id of new Set(list.map((c) => String(c?.templateId)))) if (await findTemplate(id)) valid.add(id);
  job.compositions = list.flatMap((c) => {
    if (!isId(c.id) || !valid.has(String(c.templateId))) return [];
    const slots: SavedComposition['slots'] = {};
    for (const [k, v] of Object.entries(c.slots ?? {})) if (known.has(v?.captureId)) slots[k.slice(0, 20)] = { captureId: v.captureId, crop: clampCrop(v.crop) };
    return [{ id: c.id, templateId: c.templateId, slots, selected: !!c.selected, ...(c.selected && Number.isInteger(c.pick) && c.pick! > 0 && c.pick! < 1000 ? { pick: c.pick } : {}), ...(isHex(c.background) ? { background: c.background } : {}),
      ...(c.backdrop ? { backdrop: { ...clampBackdrop(c.backdrop), ...(c.backdrop.captureId && known.has(c.backdrop.captureId) ? { captureId: c.backdrop.captureId } : {}) } } : {}) }];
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
