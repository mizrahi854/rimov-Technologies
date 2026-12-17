import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

const ROOT = path.resolve(import.meta.dirname, '../..');
const ID = '6718335390845095173';
const URL_OK = `https://www.tiktok.com/@scout2015/video/${ID}`;
let db: PGlite;
let A: LocalAuth;
const anon: LocalAuth = { role: 'anon' };
const rpc = <T>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args);

beforeAll(async () => {
  db = await openLocalDb(undefined, ROOT);
  const u = await db.query<{ id: string }>(`insert into auth.users (email) values ('tt@test.local') returning id`);
  A = { role: 'authenticated', userId: u.rows[0]!.id };
}, 60_000);

describe('TikTok references', () => {
  it('saves a TikTok video once, then reports it as existing', async () => {
    const add = () => rpc<{ status: string; item: { kind: string; url: string } }>(A, 'ref_add_item', {
      p_content_key: `tt_${ID}`, p_kind: 'tiktok', p_url: URL_OK, p_source: 'paste',
    });
    const first = await add();
    expect(first.status).toBe('created');
    expect(first.item).toMatchObject({ kind: 'tiktok', url: URL_OK });
    expect((await add()).status).toBe('exists');
  });

  it('accepts the no-username form and photo posts', async () => {
    await expect(rpc(A, 'ref_add_item', { p_content_key: 'tt_7000000000000000001', p_kind: 'tiktok', p_url: 'https://www.tiktok.com/@/video/7000000000000000001', p_source: 'paste' })).resolves.toBeTruthy();
    await expect(rpc(A, 'ref_add_item', { p_content_key: 'tt_7000000000000000002', p_kind: 'tiktok', p_url: 'https://www.tiktok.com/@a.b/photo/7000000000000000002', p_source: 'paste' })).resolves.toBeTruthy();
  });

  it('rejects mismatched or foreign data', async () => {
    // TikTok key with an Instagram kind, and the reverse
    await expect(rpc(A, 'ref_add_item', { p_content_key: `tt_${ID}9`, p_kind: 'reel', p_url: URL_OK, p_source: 'paste' })).rejects.toThrow();
    await expect(rpc(A, 'ref_add_item', { p_content_key: 'Reel000099', p_kind: 'tiktok', p_url: URL_OK, p_source: 'paste' })).rejects.toThrow();
    // Not a TikTok address
    await expect(rpc(A, 'ref_add_item', { p_content_key: 'tt_7000000000000000003', p_kind: 'tiktok', p_url: 'https://evil.com/@x/video/7000000000000000003', p_source: 'paste' })).rejects.toThrow();
  });

  it('can be saved from the iPhone share extension (token ingest)', async () => {
    const token = `rmv_${randomBytes(32).toString('base64url')}`;
    await rpc(A, 'ref_create_token', { p_token_hash: createHash('sha256').update(token).digest('hex'), p_hint: token.slice(-4) });
    const r = await rpc<{ status: string }>(anon, 'ref_ingest_with_token', {
      p_token: token, p_content_key: 'tt_7000000000000000004', p_kind: 'tiktok', p_url: 'https://www.tiktok.com/@g/video/7000000000000000004',
    });
    expect(r.status).toBe('created');
  });
});
