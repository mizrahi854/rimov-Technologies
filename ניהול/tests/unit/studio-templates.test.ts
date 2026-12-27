import { describe, expect, it } from 'vitest';
import { autoCompositions, newComp, pickTemplate } from '@/app/site/studio/_lib/compose-plan';
import type { Capture, JobDto, TemplateMeta } from '@/app/site/studio/_lib/types';

const cap = (id: string, device: 'desktop' | 'mobile'): Capture => ({ id, device, label: id, y: 0, width: 390, height: 844, kind: 'section', score: 1, page: '', createdAt: 0, src: '' });
const job = { captures: [cap('m1', 'mobile'), cap('m2', 'mobile'), cap('m3', 'mobile'), cap('own', 'mobile'), cap('d1', 'desktop')], sections: [], compositions: [] } as unknown as JobDto;
const tpl = (id: string, kind: 'phone' | 'laptop' = 'phone'): TemplateMeta => ({ id, name: id, width: 1, height: 1, screens: [{ id: 's', kind }] });
const [white, blue, stone, mac] = [tpl('white'), tpl('blue'), tpl('stone'), tpl('mac', 'laptop')];
const templates = [white, blue, stone, mac];
const shot = (c: { slots: Record<string, { captureId: string }> }) => c.slots.s!.captureId;

describe('choosing a template in the mockup editor', () => {
  it('a replaced picture stays in its own mockup only', () => {
    let comps = autoCompositions(job, templates);
    const before = comps.map(shot);
    comps = comps.map((c, i) => (i === 0 ? { ...c, slots: { s: { ...c.slots.s!, captureId: 'own' } } } : c));
    const r = pickTemplate({ job, comps, templates, current: comps[0]!, target: blue, draft: null });
    expect(r.editing).toBe(comps[1]!.id);
    expect(r.comps.map(shot)).toEqual(['own', ...before.slice(1)]);
  });

  it('a template without a mockup gets a new one with another picture, and only looking leaves nothing behind', () => {
    const a = newComp(white, { s: { captureId: 'own', crop: { x: 0, y: 0, zoom: 1 } } });
    const one = pickTemplate({ job, comps: [a], templates, current: a, target: blue, draft: null });
    expect(one.comps).toHaveLength(2);
    expect(shot(one.comps[1]!)).not.toBe('own');
    const two = pickTemplate({ job, comps: one.comps, templates, current: one.comps[1]!, target: stone, draft: one.draft });
    expect(two.comps.map((c) => c.templateId)).toEqual(['white', 'stone']);
    const back = pickTemplate({ job, comps: two.comps, templates, current: two.comps[1]!, target: white, draft: two.draft });
    expect(back.comps).toEqual([a]);
    expect(back.editing).toBe(a.id);
  });

  it('a mockup that was just added chooses its template, even one that is already in the gallery', () => {
    const comps = autoCompositions(job, templates);
    const added = newComp(mac, { s: { captureId: 'd1', crop: { x: 0, y: 0, zoom: 1 } } });
    const r = pickTemplate({ job, comps: [...comps, added], templates, current: added, target: white, draft: { id: added.id, kind: 'new' } });
    expect(r.editing).toBe(added.id);
    expect(r.comps.filter((c) => c.templateId === 'white')).toHaveLength(2);
  });
});
