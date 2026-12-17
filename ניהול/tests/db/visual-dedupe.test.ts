import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

const ROOT = path.resolve(import.meta.dirname, '../..');
let db: PGlite;
let A: LocalAuth;
let B: LocalAuth;
const anon: LocalAuth = { role: 'anon' };
const rpc = <T>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args);
const reel = (key: string, hash: string | null, auth = A) =>
  rpc<{ status: string; match?: string; item: { id: string } }>(auth, 'ref_add_item', {
    p_content_key: key, p_kind: 'reel', p_url: `https://www.instagram.com/reel/${key}/`, p_source: 'paste', p_visual_hash: hash,
  });

// Same cover ⇒ equal hash; one bit off ⇒ still the same video; 13 bits off ⇒ a different video.
const H = '-3448946283062831702';
const H_1BIT = (BigInt(H) ^ 1n).toString();
const H_FAR = (BigInt(H) ^ 0b1111111111111n).toString();

beforeAll(async () => {
  db = await openLocalDb(undefined, ROOT);
  const u = await db.query<{ id: string }>(`insert into auth.users (email) values ('a@dup.local'), ('b@dup.local') returning id`);
  A = { role: 'authenticated', userId: u.rows[0]!.id };
  B = { role: 'authenticated', userId: u.rows[1]!.id };
}, 60_000);

describe('same video under another link', () => {
  it('does not add a repost whose cover matches a saved item', async () => {
    const first = await reel('DupOrig001', H);
    expect(first.status).toBe('created');
    const again = await reel('DupRepost01', H_1BIT);
    expect(again).toMatchObject({ status: 'exists', match: 'visual' });
    expect(again.item.id).toBe(first.item.id);
    expect((await reel('DupOrig001', null)).match).toBe('link');
  });

  it('adds a different video, and never matches another user', async () => {
    expect((await reel('DupOther001', H_FAR)).status).toBe('created');
    expect((await reel('DupOrigB001', H, B)).status).toBe('created');
  });

  it('works without a fingerprint (TikTok, or Instagram unreachable)', async () => {
    expect((await reel('DupNoHash01', null)).status).toBe('created');
  });

  it('blocks the repost from the iPhone share too', async () => {
    const token = `rmv_${randomBytes(32).toString('base64url')}`;
    await rpc(A, 'ref_create_token', { p_token_hash: createHash('sha256').update(token).digest('hex'), p_hint: token.slice(-4) });
    const r = await rpc<{ status: string; match: string }>(anon, 'ref_ingest_with_token', {
      p_token: token, p_content_key: 'DupShare001', p_kind: 'reel', p_url: 'https://www.instagram.com/reel/DupShare001/', p_visual_hash: H,
    });
    expect(r).toMatchObject({ status: 'exists', match: 'visual' });
  });

  it('finds existing duplicates and lets old items be fingerprinted', async () => {
    // Two items saved before fingerprints existed.
    await db.query(`insert into ref_items (owner_id, content_key, kind, canonical_url, source) values
      ($1, 'OldDup0001', 'reel', 'https://www.instagram.com/reel/OldDup0001/', 'paste'),
      ($1, 'OldDup0002', 'reel', 'https://www.instagram.com/reel/OldDup0002/', 'paste')`, [(A as { userId: string }).userId]);
    const todo = await rpc<{ id: string; contentKey: string }[]>(A, 'ref_items_to_fingerprint', { p_limit: 50 });
    expect(todo.map((t) => t.contentKey)).toEqual(expect.arrayContaining(['OldDup0001', 'OldDup0002']));
    const near = (BigInt(H_FAR) ^ 2n).toString();
    await rpc(A, 'ref_set_visual_hashes', { p_hashes: todo.map((t) => ({ id: t.id, hash: t.contentKey === 'OldDup0001' ? near : t.contentKey === 'OldDup0002' ? H_FAR : null })) });
    const g = await rpc<{ pairs: [string, string][]; items: { id: string }[]; unchecked: number }>(A, 'ref_duplicate_groups');
    expect(g.unchecked).toBe(0);
    expect(g.pairs).toHaveLength(3); // DupOther001, OldDup0001 and OldDup0002 are all one video
    expect(g.items).toHaveLength(3);
    // B sees none of A's items.
    const gb = await rpc<{ pairs: unknown[] }>(B, 'ref_duplicate_groups');
    expect(gb.pairs).toHaveLength(0);
  });
});
