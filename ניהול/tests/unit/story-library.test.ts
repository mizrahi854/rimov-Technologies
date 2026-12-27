import { describe, expect, it } from 'vitest';
import { byDay, dayTitle, STORY_ID, within } from '@/lib/story-library';

const at = (d: string) => new Date(d).getTime();
const list = [at('2026-12-27T00:05'), at('2026-12-27T23:55'), at('2026-12-20T12:00'), at('2026-11-01T09:00')].map((x) => ({ at: x }));
describe('story library', () => {
  it('shows a range with both of its days whole', () => {
    expect(within(list, { from: '2026-12-27', to: '2026-12-27' })).toHaveLength(2);
    expect(within(list, { from: '2026-12-20', to: '' })).toHaveLength(3);
    expect(within(list, { from: '', to: '2026-12-20' })).toHaveLength(2);
    expect(within(list, { from: '', to: '' })).toHaveLength(4);
  });
  it('accepts dates chosen the wrong way round', () => { expect(within(list, { from: '2026-12-27', to: '2026-12-20' })).toHaveLength(3); });
  it('groups by day, newest first', () => {
    const d = byDay(list);
    expect(d.map((x) => x.day)).toEqual(['2026-12-27', '2026-12-20', '2026-11-01']);
    expect(d[0]!.items[0]!.at).toBe(at('2026-12-27T23:55'));
  });
  it('names today and yesterday', () => {
    const now = at('2026-12-27T10:00');
    expect(dayTitle('2026-12-27', now)).toBe('היום'); expect(dayTitle('2026-12-26', now)).toBe('אתמול'); expect(dayTitle('2026-12-20', now)).toContain('20');
  });
  it('takes only names it made itself', () => {
    const u = '0b0e8a0c-1111-4222-8333-444455556666';
    expect(STORY_ID.test(`1798380000000-${u}.mp4`)).toBe(true);
    for (const x of [`1798380000000-${u}.thumb.jpg`, `../${u}.mp4`, `1798380000000-${u}.mp4/x`]) expect(STORY_ID.test(x)).toBe(false);
  });
});
