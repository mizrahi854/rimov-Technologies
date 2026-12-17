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

type Item = { id: string; contentKey: string; note: string | null; categories: { id: string; name: string }[] };
type List = { total: number; items: Item[] };
type Cat = { id: string; name: string; count: number };

const rpc = <T>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args);
const add = (auth: LocalAuth, code: string, kind = 'reel') =>
  rpc<{ status: string; item: Item }>(auth, 'ref_add_item', {
    p_content_key: code, p_kind: kind, p_url: `https://www.instagram.com/${kind === 'post' ? 'p' : 'reel'}/${code}/`, p_source: 'paste',
  });
const pending = (auth: LocalAuth) => rpc<List>(auth, 'ref_list_items', { p_view: 'pending' });

async function newToken(auth: LocalAuth) {
  const token = `rmv_${randomBytes(32).toString('base64url')}`;
  const hash = createHash('sha256').update(token).digest('hex');
  const { id } = await rpc<{ id: string }>(auth, 'ref_create_token', { p_token_hash: hash, p_hint: token.slice(-4) });
  return { token, id };
}
const ingest = (token: string, code: string) =>
  rpc<{ status: string }>(anon, 'ref_ingest_with_token', {
    p_token: token, p_content_key: code, p_kind: 'reel', p_url: `https://www.instagram.com/reel/${code}/`,
  });

beforeAll(async () => {
  db = await openLocalDb(undefined, ROOT);
  const ua = await db.query<{ id: string }>(`insert into auth.users (email) values ('a@test.local') returning id`);
  const ub = await db.query<{ id: string }>(`insert into auth.users (email) values ('b@test.local') returning id`);
  A = { role: 'authenticated', userId: ua.rows[0]!.id };
  B = { role: 'authenticated', userId: ub.rows[0]!.id };
});

describe('items', () => {
  it('saves once per content id; a second save returns exists and keeps note + categories', async () => {
    const first = await add(A, 'Reel000001');
    expect(first.status).toBe('created');
    const cat = await rpc<Cat>(A, 'ref_create_category', { p_name: 'אוכל' });
    await rpc(A, 'ref_set_item_categories', { p_item: first.item.id, p_categories: [cat.id] });
    await rpc(A, 'ref_update_item', { p_item: first.item.id, p_title: null, p_note: 'לנסות בשבת' });

    const again = await add(A, 'Reel000001', 'post');
    expect(again.status).toBe('exists');
    expect(again.item.id).toBe(first.item.id);
    expect(again.item.note).toBe('לנסות בשבת');
    expect(again.item.categories.map((c) => c.name)).toEqual(['אוכל']);
  });

  it('rejects malformed rows at the database level', async () => {
    await expect(rpc(A, 'ref_add_item', { p_content_key: 'Reel000002', p_kind: 'reel', p_url: 'https://evil.com/x', p_source: 'paste' })).rejects.toThrow();
    await expect(rpc(A, 'ref_add_item', { p_content_key: 'x', p_kind: 'reel', p_url: 'https://www.instagram.com/reel/x/', p_source: 'paste' })).rejects.toThrow();
  });

  it('derives pending from missing links; removing the last link returns the item to pending', async () => {
    const it1 = await add(A, 'Reel000003');
    const c1 = await rpc<Cat>(A, 'ref_create_category', { p_name: 'רפרנסים למערכות' });
    const c2 = await rpc<Cat>(A, 'ref_create_category', { p_name: 'שיפורים לקלוד' });
    expect((await pending(A)).items.some((i) => i.id === it1.item.id)).toBe(true);

    const r = await rpc<{ previous: string[] }>(A, 'ref_set_item_categories', { p_item: it1.item.id, p_categories: [c1.id, c2.id] });
    expect(r.previous).toEqual([]);
    expect((await pending(A)).items.some((i) => i.id === it1.item.id)).toBe(false);

    await rpc(A, 'ref_set_item_categories', { p_item: it1.item.id, p_categories: [c2.id] });
    expect((await pending(A)).items.some((i) => i.id === it1.item.id)).toBe(false);

    // Undo = restore the previous set (empty) → back in pending
    await rpc(A, 'ref_set_item_categories', { p_item: it1.item.id, p_categories: [] });
    expect((await pending(A)).items.some((i) => i.id === it1.item.id)).toBe(true);
  });

  it('search matches link, title and note', async () => {
    const it1 = await add(A, 'SearchMe01');
    await rpc(A, 'ref_update_item', { p_item: it1.item.id, p_title: 'פסטה ברוטב', p_note: 'הערה סודית' });
    for (const q of ['SearchMe01', 'פסטה', 'סודית', 'instagram.com/reel/SearchMe']) {
      const r = await rpc<List>(A, 'ref_list_items', { p_view: 'all', p_query: q });
      expect(r.items.map((i) => i.id)).toContain(it1.item.id);
    }
  });
});

describe('categories', () => {
  it('orders by last use and rejects duplicate names (case/space-insensitive)', async () => {
    const x = await rpc<Cat>(A, 'ref_create_category', { p_name: 'האתר של יוסקה' });
    await expect(rpc(A, 'ref_create_category', { p_name: '  האתר של יוסקה ' })).rejects.toThrow(/exists/);
    const item = await add(A, 'Order00001');
    await rpc(A, 'ref_set_item_categories', { p_item: item.item.id, p_categories: [x.id] });
    const cats = await rpc<Cat[]>(A, 'ref_list_categories');
    expect(cats[0]?.id).toBe(x.id);
  });

  it('delete shows impact and only returns items that lost their last category', async () => {
    const keep = await rpc<Cat>(A, 'ref_create_category', { p_name: 'נשאר' });
    const gone = await rpc<Cat>(A, 'ref_create_category', { p_name: 'נמחק' });
    const onlyGone = await add(A, 'DelOnly001');
    const both = await add(A, 'DelBoth001');
    await rpc(A, 'ref_set_item_categories', { p_item: onlyGone.item.id, p_categories: [gone.id] });
    await rpc(A, 'ref_set_item_categories', { p_item: both.item.id, p_categories: [gone.id, keep.id] });

    const impact = await rpc<{ items: number; returnToPending: number }>(A, 'ref_category_impact', { p_category: gone.id });
    expect(impact).toEqual({ items: 2, returnToPending: 1 });

    const res = await rpc<{ deleted: boolean; returnToPending: number }>(A, 'ref_delete_category', { p_category: gone.id });
    expect(res.deleted).toBe(true);
    const p = (await pending(A)).items.map((i) => i.id);
    expect(p).toContain(onlyGone.item.id);
    expect(p).not.toContain(both.item.id);
  });
});

describe('isolation between users (RLS)', () => {
  it('B cannot see, link, rename or delete A rows', async () => {
    const aItem = await add(A, 'Private001');
    const aCat = await rpc<Cat>(A, 'ref_create_category', { p_name: 'פרטי של A' });

    expect((await rpc<List>(B, 'ref_list_items', { p_view: 'all' })).total).toBe(0);
    expect(await rpc<Cat[]>(B, 'ref_list_categories')).toEqual([]);
    expect(await rpc(B, 'ref_get_item', { p_item: aItem.item.id })).toBeNull();
    await expect(rpc(B, 'ref_set_item_categories', { p_item: aItem.item.id, p_categories: [] })).rejects.toThrow(/not found/);
    await expect(rpc(B, 'ref_rename_category', { p_category: aCat.id, p_name: 'x' })).rejects.toThrow(/not found/);
    await expect(rpc(B, 'ref_delete_category', { p_category: aCat.id })).rejects.toThrow(/not found/);
    await expect(rpc(B, 'ref_delete_item', { p_item: aItem.item.id })).rejects.toThrow(/not found/);
  });

  it('cannot link own item to another user category, even with direct table access', async () => {
    const aCat = await rpc<Cat>(A, 'ref_create_category', { p_name: 'קטגוריה של A' });
    const bItem = await add(B, 'BItem00001');
    await expect(rpc(B, 'ref_set_item_categories', { p_item: bItem.item.id, p_categories: [aCat.id] })).rejects.toThrow(/category not found/);

    // Bypass the function and write the link table directly as B.
    await expect(
      db.transaction(async (tx) => {
        await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: (B as { userId: string }).userId })]);
        await tx.exec('set local role authenticated');
        await tx.query('insert into public.ref_item_categories (item_id, category_id) values ($1, $2)', [bItem.item.id, aCat.id]);
      }),
    ).rejects.toThrow();
  });

  it('B can store the same Reel as A independently', async () => {
    expect((await add(B, 'Reel000001')).status).toBe('created');
  });

  it('anon has no table access and no app functions', async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.exec('set local role anon');
        await tx.query('select * from public.ref_items');
      }),
    ).rejects.toThrow(/permission denied/);
    await expect(rpc(anon, 'ref_list_items', { p_view: 'all' })).rejects.toThrow(/permission denied/);
    await expect(rpc(anon, 'ref_set_item_categories', { p_item: '00000000-0000-0000-0000-000000000000', p_categories: [] })).rejects.toThrow(/permission denied/);
    await expect(rpc(anon, 'ref_delete_category', { p_category: '00000000-0000-0000-0000-000000000000' })).rejects.toThrow(/permission denied/);
  });
});

describe('ingest tokens', () => {
  it('a valid token adds to the owner pending queue; same Reel again is "exists"', async () => {
    const { token } = await newToken(A);
    expect((await ingest(token, 'Shortcut01')).status).toBe('created');
    expect((await ingest(token, 'Shortcut01')).status).toBe('exists');
    expect((await pending(A)).items.filter((i) => i.contentKey === 'Shortcut01')).toHaveLength(1);
    expect((await pending(B)).items.some((i) => i.contentKey === 'Shortcut01')).toBe(false);
  });

  it('stores only a hash and never exposes it', async () => {
    const { token } = await newToken(A);
    const rows = await db.query<{ token_hash: string }>('select token_hash from public.ref_ingest_tokens');
    expect(rows.rows.some((r) => r.token_hash === token)).toBe(false);
    const listed = await rpc<Record<string, unknown>[]>(A, 'ref_list_tokens');
    expect(JSON.stringify(listed)).not.toContain('token_hash');
  });

  it('revoked and unknown tokens are rejected', async () => {
    const { token, id } = await newToken(A);
    await rpc(A, 'ref_revoke_token', { p_token: id });
    expect((await ingest(token, 'Revoked001')).status).toBe('unauthorized');
    expect((await ingest(`rmv_${'x'.repeat(40)}`, 'Revoked001')).status).toBe('unauthorized');
    await expect(rpc(B, 'ref_revoke_token', { p_token: id })).rejects.toThrow(/not found/);
  });

  it('rate limits per token', async () => {
    const { token } = await newToken(A);
    const statuses: string[] = [];
    for (let i = 0; i < 32; i++) statuses.push((await ingest(token, `Rate${String(i).padStart(6, '0')}`)).status);
    expect(statuses.filter((s) => s === 'created')).toHaveLength(30);
    expect(statuses.at(-1)).toBe('rate_limited');
  });

  it('rejects malformed content even with a valid token', async () => {
    const { token } = await newToken(A);
    await expect(
      rpc(anon, 'ref_ingest_with_token', { p_token: token, p_content_key: 'Bad0000001', p_kind: 'reel', p_url: 'https://evil.com/' }),
    ).rejects.toThrow();
  });
});

describe('import', () => {
  it('re-import never duplicates and never un-sorts', async () => {
    const payload = [
      { contentKey: 'Import0001', kind: 'post', url: 'https://www.instagram.com/p/Import0001/' },
      { contentKey: 'Import0002', kind: 'reel', url: 'https://www.instagram.com/reel/Import0002/' },
      { contentKey: 'Import0002', kind: 'reel', url: 'https://www.instagram.com/reel/Import0002/' },
    ];
    expect(await rpc(A, 'ref_import_items', { p_items: payload })).toEqual({ added: 2, existing: 0 });

    const sorted = (await rpc<List>(A, 'ref_list_items', { p_view: 'all', p_query: 'Import0001' })).items[0]!;
    const cat = await rpc<Cat>(A, 'ref_create_category', { p_name: 'יובא' });
    await rpc(A, 'ref_set_item_categories', { p_item: sorted.id, p_categories: [cat.id] });

    expect(await rpc(A, 'ref_import_items', { p_items: payload })).toEqual({ added: 0, existing: 2 });
    expect((await pending(A)).items.some((i) => i.contentKey === 'Import0001')).toBe(false);
    expect((await rpc<List>(A, 'ref_list_items', { p_view: 'all', p_query: 'Import000' })).total).toBe(2);
  });
});
