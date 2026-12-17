import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

const ROOT = path.resolve(import.meta.dirname, '../..');
let db: PGlite;
let A: LocalAuth & { userId: string };
let B: LocalAuth & { userId: string };

type Item = { id: string; kind: string; url: string | null; media: { path: string; type: string; size: number } | null };
const rpc = <T>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args);
const uuid = () => crypto.randomUUID();
const pathFor = (u: { userId: string }, ext = 'mp4') => `${u.userId}/${uuid()}.${ext}`;

beforeAll(async () => {
  db = await openLocalDb(undefined, ROOT);
  const a = await db.query<{ id: string }>(`insert into auth.users (email) values ('ma@test.local') returning id`);
  const b = await db.query<{ id: string }>(`insert into auth.users (email) values ('mb@test.local') returning id`);
  A = { role: 'authenticated', userId: a.rows[0]!.id };
  B = { role: 'authenticated', userId: b.rows[0]!.id };
});

describe('media', () => {
  it('creates a file-only item that is pending and searchable by description', async () => {
    const r = await rpc<{ item: Item }>(A, 'ref_add_file_item', { p_path: pathFor(A), p_type: 'video/mp4', p_size: 1000, p_title: null, p_note: 'דשבורד זכוכית' });
    expect(r.item.kind).toBe('file');
    expect(r.item.url).toBeNull();
    expect(r.item.media?.type).toBe('video/mp4');
    const pending = await rpc<{ items: Item[] }>(A, 'ref_list_items', { p_view: 'pending' });
    expect(pending.items.map((i) => i.id)).toContain(r.item.id);
    const found = await rpc<{ items: Item[] }>(A, 'ref_list_items', { p_view: 'all', p_query: 'זכוכית' });
    expect(found.items.map((i) => i.id)).toContain(r.item.id);
  });

  it('attaches a file to a linked item, replaces it, and detaches it', async () => {
    const add = await rpc<{ item: Item }>(A, 'ref_add_item', { p_content_key: 'MediaReel01', p_kind: 'reel', p_url: 'https://www.instagram.com/reel/MediaReel01/', p_source: 'paste' });
    const p1 = pathFor(A);
    const first = await rpc<{ replaced: string | null; item: Item }>(A, 'ref_attach_media', { p_item: add.item.id, p_path: p1, p_type: 'video/mp4', p_size: 10 });
    expect(first.replaced).toBeNull();
    expect(first.item.media?.path).toBe(p1);
    const p2 = pathFor(A, 'mov');
    const second = await rpc<{ replaced: string | null }>(A, 'ref_attach_media', { p_item: add.item.id, p_path: p2, p_type: 'video/quicktime', p_size: 20 });
    expect(second.replaced).toBe(p1);
    const det = await rpc<{ removed: string; item: Item }>(A, 'ref_detach_media', { p_item: add.item.id });
    expect(det.removed).toBe(p2);
    expect(det.item.media).toBeNull();
    expect(det.item.url).toBe('https://www.instagram.com/reel/MediaReel01/');
  });

  it('refuses to detach the only content of a file-only item', async () => {
    const r = await rpc<{ item: Item }>(A, 'ref_add_file_item', { p_path: pathFor(A), p_type: 'video/mp4', p_size: 5 });
    await expect(rpc(A, 'ref_detach_media', { p_item: r.item.id })).rejects.toThrow();
  });

  it('delete returns the file path for storage cleanup', async () => {
    const p = pathFor(A);
    const r = await rpc<{ item: Item }>(A, 'ref_add_file_item', { p_path: p, p_type: 'video/mp4', p_size: 5 });
    expect(await rpc(A, 'ref_delete_item', { p_item: r.item.id })).toEqual({ deleted: true, mediaPath: p });
  });

  it('a file path must live in the owner folder', async () => {
    await expect(rpc(A, 'ref_add_file_item', { p_path: pathFor(B), p_type: 'video/mp4', p_size: 5 })).rejects.toThrow();
    await expect(rpc(A, 'ref_add_file_item', { p_path: `${A.userId}/../x.mp4`, p_type: 'video/mp4', p_size: 5 })).rejects.toThrow();
    await expect(rpc(A, 'ref_add_file_item', { p_path: pathFor(A, 'exe'), p_type: 'video/mp4', p_size: 5 })).rejects.toThrow();
  });

  it('another user cannot attach to or detach from my item', async () => {
    const r = await rpc<{ item: Item }>(A, 'ref_add_file_item', { p_path: pathFor(A), p_type: 'video/mp4', p_size: 5 });
    await expect(rpc(B, 'ref_attach_media', { p_item: r.item.id, p_path: pathFor(B), p_type: 'video/mp4', p_size: 5 })).rejects.toThrow(/not found/);
    await expect(rpc(B, 'ref_delete_item', { p_item: r.item.id })).rejects.toThrow(/not found/);
  });

  it('anon cannot call media functions', async () => {
    await expect(rpc({ role: 'anon' }, 'ref_add_file_item', { p_path: pathFor(A), p_type: 'video/mp4', p_size: 5 })).rejects.toThrow(/permission denied/);
  });
});
