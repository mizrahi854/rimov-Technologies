import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { siteWrites } from '@/lib/site/writes';

describe('site writes over a fixed address', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('sends the call and hands back the answer', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ ok: true, data: { id: 'x' } })));
    vi.stubGlobal('fetch', fetch);
    expect(await siteWrites.publishItem('x', true)).toEqual({ ok: true, data: { id: 'x' } });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/app/api/admin/site-write');
    expect(JSON.parse(String(init.body))).toEqual({ op: 'publishItem', args: ['x', true] });
  });
  it('answers with a Hebrew error instead of throwing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    expect(await siteWrites.getItem('x')).toMatchObject({ ok: false, error: expect.stringMatching(/[א-ת]/) });
  });
  it('a send never goes through a server action that could reload the page in the middle', () => {
    for (const f of ['src/app/site/studio/_components/ToProject.tsx', 'src/app/site/_components/media.tsx']) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/import \{[^}]*(saveItem|publishItem|getItem|registerMedia|requestSiteUpload)[^}]*\} from '[./]*actions'/);
    }
  });
});
