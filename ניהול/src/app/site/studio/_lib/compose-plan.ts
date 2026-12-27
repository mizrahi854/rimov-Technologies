import { DEFAULT_CROP, GREY, deviceOf, type Capture, type Comp, type DeviceKind, type JobDto, type Section, type TemplateMeta } from './types';

const rid = () => crypto.randomUUID();

/** Captures of a device, best first — the hero always leads. */
export function rankedCaptures(job: JobDto, device: 'desktop' | 'mobile'): Capture[] {
  const sec = new Map<string, Section>(job.sections.map((s) => [s.captureId, s]));
  return job.captures
    .filter((c) => c.device === device && c.kind !== 'backdrop')
    .sort((a, b) => {
      if (a.kind === 'hero' && b.kind !== 'hero') return -1;
      if (b.kind === 'hero' && a.kind !== 'hero') return 1;
      return (sec.get(b.id)?.score ?? b.score) - (sec.get(a.id)?.score ?? a.score);
    });
}

/** Picks screenshots for a template's screens, preferring ones not used elsewhere yet. */
export function fillSlots(job: JobDto, tpl: TemplateMeta, existing: Comp['slots'] = {}, used: Set<string> = new Set()): Comp['slots'] {
  const slots: Comp['slots'] = {};
  const taken = new Set<string>();
  for (const s of tpl.screens) {
    const keep = existing[s.id];
    if (keep && job.captures.some((c) => c.id === keep.captureId)) {
      slots[s.id] = keep;
      taken.add(keep.captureId);
      continue;
    }
    const list = rankedCaptures(job, deviceOf(s.kind as DeviceKind));
    if (!list.length) continue;
    const pick = list.find((c) => !used.has(c.id) && !taken.has(c.id)) ?? list.find((c) => !taken.has(c.id)) ?? list[0]!;
    slots[s.id] = { captureId: pick.id, crop: { ...DEFAULT_CROP } };
    taken.add(pick.id);
  }
  return slots;
}

/** Automatic mode: one composition per template, every one with different screenshots. */
export function autoCompositions(job: JobDto, templates: TemplateMeta[]): Comp[] {
  const used = new Set<string>();
  const out: Comp[] = [];
  for (const tpl of templates) {
    if (tpl.retired) continue;
    const slots = fillSlots(job, tpl, {}, used);
    if (Object.keys(slots).length !== tpl.screens.length) continue;
    Object.values(slots).forEach((s) => used.add(s.captureId));
    out.push({ id: rid(), templateId: tpl.id, slots, selected: false, ...(tpl.grey ? { background: GREY } : {}) });
  }
  return out;
}

/** Switching template keeps what is already on screen, in order, per device kind. */
export function switchTemplate(job: JobDto, from: TemplateMeta, to: TemplateMeta, slots: Comp['slots']): Comp['slots'] {
  const byKind: Record<string, Comp['slots'][string][]> = {};
  for (const s of from.screens) {
    const v = slots[s.id];
    if (v) (byKind[s.kind] ??= []).push(v);
  }
  const next: Comp['slots'] = {};
  for (const s of to.screens) {
    const v = byKind[s.kind]?.shift();
    if (v) next[s.id] = v;
  }
  return fillSlots(job, to, next);
}

export const newComp = (tpl: TemplateMeta, slots: Comp['slots']): Comp => ({ id: rid(), templateId: tpl.id, slots, selected: false, ...(tpl.grey ? { background: GREY } : {}) });

/** Moving to another template: the picture's colour stays, and a frame that gets a backdrop for the first time starts on grey. */
export const withTemplate = (job: JobDto, comp: Comp, from: TemplateMeta, to: TemplateMeta): Comp => ({
  ...comp, templateId: to.id, slots: switchTemplate(job, from, to, comp.slots), ...(to.grey && !from.plate && !comp.background ? { background: GREY } : {}),
});

/** A mockup nobody changed yet: 'new' was asked for ("הדמיה חדשה"), 'look' was opened only by clicking a template. */
export type Draft = { id: string; kind: 'new' | 'look' };

/**
 * Clicking a template while a mockup is open. Every template has its own mockup with its own picture, so this opens
 * that mockup (or makes one) and never carries the open mockup's picture over to it. The one exception is a mockup
 * that was just added and is still untouched: there the click chooses its template.
 */
export function pickTemplate({ job, comps, templates, current, target, draft }: {
  job: JobDto; comps: Comp[]; templates: TemplateMeta[]; current: Comp; target: TemplateMeta; draft: Draft | null;
}): { comps: Comp[]; editing: string; draft: Draft | null } {
  if (target.id === current.templateId) return { comps, editing: current.id, draft };
  const own = draft?.id === current.id ? draft : null;
  const from = templates.find((t) => t.id === current.templateId);
  if (own?.kind === 'new' && from) {
    return { comps: comps.map((c) => (c.id === current.id ? withTemplate(job, c, from, target) : c)), editing: current.id, draft: own };
  }
  // one that was only looked at leaves nothing behind
  const rest = own ? comps.filter((c) => c.id !== current.id) : comps;
  const there = rest.find((c) => c.templateId === target.id);
  if (there) return { comps: rest, editing: there.id, draft: null };
  const made = newComp(target, fillSlots(job, target, {}, new Set(rest.flatMap((c) => Object.values(c.slots).map((s) => s.captureId)))));
  return { comps: [...rest, made], editing: made.id, draft: { id: made.id, kind: 'look' } };
}
