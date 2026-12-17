'use server';

import { createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { canonicalUrl, extractTitle, type NormalizedLink, type RefKind } from '@/lib/instagram';
import type { ActionResult, Category, ItemList, RefItem, Summary, TokenInfo, View } from '@/lib/types';
import { DbError, getUser, rpc } from '@/server/session';
import { createUploadTarget, isOwnPath, MAX_MEDIA_BYTES, MEDIA_TYPES, mediaUrls, removeMedia } from '@/server/media';
import { NORMALIZE_MESSAGE, normalizeInput } from '@/server/normalize';
import { fingerprintDetailed, fingerprintFor } from '@/server/visual-hash';

const ERR: Record<string, string> = {
  unauthorized: 'פג תוקף ההתחברות. התחבר מחדש',
  not_found: 'הפריט כבר לא קיים',
  exists: 'כבר קיימת קטגוריה בשם הזה',
  invalid: 'הנתונים לא תקינים',
  unavailable: 'השרת לא זמין כרגע. הפעולה טרם נשמרה',
};

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    const code = e instanceof DbError ? e.code : 'unavailable';
    if (!(e instanceof DbError)) console.error('[action] unexpected error');
    return { ok: false, code, error: ERR[code] ?? ERR.unavailable! };
  }
}

/**
 * A write: like run(), and on success marks the phone's cached RIMOV pages as
 * stale, so tabs kept for instant switching never show data from before the change.
 */
async function mutate<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  const r = await run(fn);
  if (r.ok) revalidatePath('/references', 'layout');
  return r;
}

const isUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);
function assertUuid(v: unknown) {
  if (!isUuid(v)) throw new DbError('invalid');
}

/** Adds short-lived viewing URLs to items that carry a file. */
async function withMedia<T extends RefItem>(items: T[]): Promise<T[]> {
  const urls = await mediaUrls(items.map((i) => i.media?.path ?? '').filter(Boolean));
  return items.map((i) => (i.media ? { ...i, media: { ...i.media, url: urls[i.media.path] ?? null } } : i));
}
async function oneWithMedia<T extends RefItem>(item: T): Promise<T> {
  return (await withMedia([item]))[0]!;
}

// ─── Reads ───

export async function listItems(view: View, opts: { categoryId?: string; query?: string; offset?: number; limit?: number } = {}) {
  return run(async () => {
    if (!['pending', 'all', 'category'].includes(view)) throw new DbError('invalid');
    if (view === 'category') assertUuid(opts.categoryId);
    const list = await rpc<ItemList>('ref_list_items', {
      p_view: view,
      p_category: view === 'category' ? opts.categoryId : null,
      p_query: (opts.query ?? '').slice(0, 200) || null,
      p_limit: Math.min(200, Math.max(1, Math.floor(opts.limit ?? 60))),
      p_offset: Math.max(0, Math.floor(opts.offset ?? 0)),
    });
    return { ...list, items: await withMedia(list.items) };
  });
}

export async function listCategories() {
  return run(() => rpc<Category[]>('ref_list_categories'));
}

export async function getSummary() {
  return run(() => rpc<Summary>('ref_summary'));
}

export async function getItem(id: string) {
  return run(async () => {
    assertUuid(id);
    const item = await rpc<RefItem | null>('ref_get_item', { p_item: id });
    if (!item) throw new DbError('not_found');
    return oneWithMedia(item);
  });
}

// ─── Items ───

export async function addLink(input: string, source: 'paste' | 'share_target' = 'paste') {
  const norm = await normalizeInput(String(input ?? ''));
  if (!norm.ok) return { ok: false as const, error: NORMALIZE_MESSAGE[norm.reason], code: norm.reason };
  return mutate(async () => {
    const r = await rpc<{ status: 'created' | 'exists'; match?: 'link' | 'visual'; item: RefItem }>('ref_add_item', {
      p_content_key: norm.link.contentKey,
      p_kind: norm.link.kind,
      p_url: norm.link.url,
      p_source: source === 'share_target' ? 'share_target' : 'paste',
      p_title: extractTitle(String(input ?? '')),
      p_visual_hash: await fingerprintFor(norm.link),
    });
    return { ...r, item: await oneWithMedia(r.item) };
  });
}

export async function updateItem(id: string, title: string, note: string) {
  return mutate(async () => {
    assertUuid(id);
    const item = await rpc<RefItem>('ref_update_item', {
      p_item: id,
      p_title: String(title ?? '').slice(0, 300),
      p_note: String(note ?? '').slice(0, 2000),
    });
    return oneWithMedia(item);
  });
}

export async function deleteItem(id: string) {
  return mutate(async () => {
    assertUuid(id);
    const r = await rpc<{ deleted: boolean; mediaPath: string | null }>('ref_delete_item', { p_item: id });
    await removeMedia([r.mediaPath]);
    return { deleted: r.deleted };
  });
}

// ─── Duplicates ───

/**
 * Fingerprints covers that were never checked (a batch per call, a few at a time
 * so Instagram is not hammered), then returns groups of items that look like the
 * same video. `unchecked` > 0 means the client should call again.
 */
export async function findDuplicates() {
  return run(async () => {
    const todo = await rpc<{ id: string; kind: string; contentKey: string }[]>('ref_items_to_fingerprint', { p_limit: 24 });
    const hashes: { id: string; hash: string | null }[] = [];
    let retry = 0;
    for (let i = 0; i < todo.length; i += 6) {
      const batch = todo.slice(i, i + 6);
      const res = await Promise.all(batch.map((t) => fingerprintDetailed(t.contentKey, 6000)));
      batch.forEach((t, j) => {
        const f = res[j]!;
        if ('hash' in f) hashes.push({ id: t.id, hash: f.hash });
        else if ('gone' in f) hashes.push({ id: t.id, hash: null }); // nothing to compare, don't ask again
        else retry++; // passing failure: stays unchecked for the next scan
      });
    }
    if (hashes.length) await rpc<number>('ref_set_visual_hashes', { p_hashes: hashes });
    const g = await rpc<{ pairs: [string, string][]; items: RefItem[]; unchecked: number }>('ref_duplicate_groups');
    // Stop the client loop when nothing could be checked this round (Instagram slow or blocking).
    if (todo.length > 0 && hashes.length === 0) return { groups: await groupPairs(g), unchecked: 0, incomplete: retry };
    return { groups: await groupPairs(g), unchecked: g.unchecked, incomplete: 0 };
  });
}

/** Union pairs into groups; items arrive oldest first, so each group's first item is the original. */
async function groupPairs(g: { pairs: [string, string][]; items: RefItem[] }) {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    const p = parent.get(x) ?? x;
    if (p === x) return x;
    const r = find(p);
    parent.set(x, r);
    return r;
  };
  for (const [a, b] of g.pairs) parent.set(find(a), find(b));
  const groups = new Map<string, RefItem[]>();
  for (const it of await withMedia(g.items)) {
    const k = find(it.id);
    groups.set(k, [...(groups.get(k) ?? []), it]);
  }
  return [...groups.values()].filter((x) => x.length > 1);
}

// ─── Media ───

/** Where the browser should upload a file. The path is chosen here, inside the user's folder. */
export async function requestUpload(type: string, size: number) {
  return run(async () => {
    const user = await getUser();
    if (!user) throw new DbError('unauthorized');
    if (!MEDIA_TYPES[type] || !Number.isFinite(size) || size <= 0 || size > MAX_MEDIA_BYTES) throw new DbError('invalid');
    try {
      return await createUploadTarget(user.id, type);
    } catch {
      throw new DbError('unavailable');
    }
  });
}

async function ownPath(p: string) {
  const user = await getUser();
  if (!user) throw new DbError('unauthorized');
  if (!isOwnPath(user.id, p)) throw new DbError('invalid');
}

export async function addFileItem(p: string, type: string, size: number, note: string) {
  return mutate(async () => {
    await ownPath(p);
    const r = await rpc<{ status: 'created'; item: RefItem }>('ref_add_file_item', {
      p_path: p, p_type: type, p_size: Math.floor(size), p_title: null, p_note: String(note ?? '').slice(0, 2000) || null,
    });
    return { ...r, item: await oneWithMedia(r.item) };
  });
}

export async function attachMedia(id: string, p: string, type: string, size: number) {
  return mutate(async () => {
    assertUuid(id);
    await ownPath(p);
    const r = await rpc<{ replaced: string | null; item: RefItem }>('ref_attach_media', { p_item: id, p_path: p, p_type: type, p_size: Math.floor(size) });
    if (r.replaced && r.replaced !== p) await removeMedia([r.replaced]);
    return oneWithMedia(r.item);
  });
}

export async function detachMedia(id: string) {
  return mutate(async () => {
    assertUuid(id);
    const r = await rpc<{ removed: string | null; item: RefItem }>('ref_detach_media', { p_item: id });
    await removeMedia([r.removed]);
    return r.item;
  });
}

/** Drop a file that was uploaded but never attached (e.g. the save failed). */
export async function discardUpload(p: string) {
  return run(async () => {
    await ownPath(p);
    await removeMedia([p]);
    return { ok: true };
  });
}

/** Replace the categories of an item. Returns the previous set for undo. */
export async function setItemCategories(id: string, categoryIds: string[]) {
  return mutate(async () => {
    assertUuid(id);
    if (!Array.isArray(categoryIds) || categoryIds.length > 50) throw new DbError('invalid');
    categoryIds.forEach(assertUuid);
    const r = await rpc<{ previous: string[]; item: RefItem }>('ref_set_item_categories', { p_item: id, p_categories: categoryIds });
    return { ...r, item: await oneWithMedia(r.item) };
  });
}

// ─── Import ───

const KINDS = new Set<RefKind>(['post', 'reel', 'video']); // Instagram export only

export async function importLinks(links: NormalizedLink[]) {
  return mutate(async () => {
    if (!Array.isArray(links) || links.length > 5000) throw new DbError('invalid');
    // Re-derive the canonical URL on the server; never trust the client copy.
    const clean = links
      .filter((l) => l && KINDS.has(l.kind) && /^[A-Za-z0-9_-]{5,64}$/.test(l.contentKey))
      .map((l) => ({ contentKey: l.contentKey, kind: l.kind, url: canonicalUrl(l.kind as Exclude<RefKind, 'tiktok'>, l.contentKey) }));
    let added = 0;
    let existing = 0;
    for (let i = 0; i < clean.length; i += 1000) {
      const r = await rpc<{ added: number; existing: number }>('ref_import_items', { p_items: clean.slice(i, i + 1000) });
      added += r.added;
      existing += r.existing;
    }
    return { added, existing, rejected: links.length - clean.length };
  });
}

// ─── Categories ───

function cleanName(name: string) {
  const n = String(name ?? '').replace(/\s+/g, ' ').trim();
  if (!n || n.length > 60) throw new DbError('invalid');
  return n;
}

export async function createCategory(name: string) {
  return mutate(async () => rpc<Category>('ref_create_category', { p_name: cleanName(name) }));
}

export async function renameCategory(id: string, name: string) {
  return mutate(async () => {
    assertUuid(id);
    return rpc<{ id: string; name: string }>('ref_rename_category', { p_category: id, p_name: cleanName(name) });
  });
}

export async function categoryImpact(id: string) {
  return run(async () => {
    assertUuid(id);
    return rpc<{ items: number; returnToPending: number }>('ref_category_impact', { p_category: id });
  });
}

export async function deleteCategory(id: string) {
  return mutate(async () => {
    assertUuid(id);
    return rpc<{ items: number; returnToPending: number; deleted: boolean }>('ref_delete_category', { p_category: id });
  });
}

// ─── Ingest tokens ───

export async function listTokens() {
  return run(() => rpc<TokenInfo[]>('ref_list_tokens'));
}

/** Creates a token and returns the raw value once. Only its SHA-256 is stored. */
export async function createToken(label: string) {
  return run(async () => {
    const token = `rmv_${randomBytes(32).toString('base64url')}`;
    const hash = createHash('sha256').update(token).digest('hex');
    await rpc('ref_create_token', {
      p_token_hash: hash,
      p_hint: token.slice(-4),
      p_label: String(label ?? '').slice(0, 60) || 'Apple Shortcuts',
    });
    return { token };
  });
}

export async function revokeToken(id: string) {
  return run(async () => {
    assertUuid(id);
    return rpc<{ revoked: boolean }>('ref_revoke_token', { p_token: id });
  });
}
