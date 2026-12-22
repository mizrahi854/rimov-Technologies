import 'server-only';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { BASE_PATH } from '@/config/base-path';
import { backendMode } from '@/server/env';
import { supabaseServer } from '@/server/supabase';

/**
 * Mockup Studio files (screenshots and finished mockups).
 * - Supabase: private bucket `mockup-studio`, accessed with the signed-in user's session (RLS).
 * - Local development: .local-db/studio.
 * Layout:  jobs/<job>/job.json · jobs/<job>/captures/<id>.webp · jobs/<job>/overview-<device>.webp
 *          jobs/<job>/renders/<id>.<png|webp>
 *          templates/<id>/meta.json · templates/<id>/base.webp   (templates users made from their own photos)
 */
export const STUDIO_BUCKET = 'mockup-studio';
const LOCAL_DIR = path.join(process.cwd(), '.local-db', 'studio');

const SAFE = /^(jobs\/[0-9a-f-]{36}\/(job\.json|overview-(desktop|mobile)\.webp|captures\/[0-9a-f-]{36}\.webp|renders\/[0-9a-f-]{36}\.(png|webp|jpg))|templates\/[0-9a-f-]{36}\/(meta\.json|base\.webp))$/;
export const isStudioPath = (p: string) => SAFE.test(p);
const assertPath = (p: string) => {
  if (!isStudioPath(p)) throw new Error('bad path');
};

const MIME: Record<string, string> = { json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };
export const mimeOf = (p: string) => MIME[p.split('.').pop() ?? ''] ?? 'application/octet-stream';

// Small per-instance cache: previews re-read the same screenshots many times.
const cache = new Map<string, Buffer>();
function remember(p: string, b: Buffer) {
  if (!/captures\/|templates\//.test(p)) return;
  cache.set(p, b);
  if (cache.size > 24) cache.delete(cache.keys().next().value as string);
}

export async function putFile(p: string, data: Buffer) {
  assertPath(p);
  if (backendMode() === 'local') {
    const f = path.join(LOCAL_DIR, p);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, data);
  } else {
    const sb = await supabaseServer();
    const { error } = await sb.storage.from(STUDIO_BUCKET).upload(p, data, { contentType: mimeOf(p), upsert: true, cacheControl: p.endsWith('.json') ? '0' : '3600' });
    if (error) throw new Error(`storage: ${error.message}`);
  }
  remember(p, data);
}

export async function getFile(p: string): Promise<Buffer> {
  assertPath(p);
  const hit = cache.get(p);
  if (hit) return hit;
  let buf: Buffer;
  if (backendMode() === 'local') {
    buf = await readFile(path.join(LOCAL_DIR, p));
  } else {
    const sb = await supabaseServer();
    if (p.endsWith('.json')) {
      // The job file is rewritten often: bypass any CDN copy so a render right after an upload sees the new capture.
      const signed = await sb.storage.from(STUDIO_BUCKET).createSignedUrl(p, 60);
      if (signed.error || !signed.data) throw new Error('not found');
      const r = await fetch(`${signed.data.signedUrl}&t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) throw new Error('not found');
      buf = Buffer.from(await r.arrayBuffer());
    } else {
      const { data, error } = await sb.storage.from(STUDIO_BUCKET).download(p);
      if (error || !data) throw new Error('not found');
      buf = Buffer.from(await data.arrayBuffer());
    }
  }
  remember(p, buf);
  return buf;
}

export async function getJson<T>(p: string): Promise<T | null> {
  try {
    return JSON.parse((await getFile(p)).toString('utf8')) as T;
  } catch {
    return null;
  }
}

export const putJson = (p: string, v: unknown) => putFile(p, Buffer.from(JSON.stringify(v)));

/** URL the browser can load for a stored file. */
export async function urlsFor(paths: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (!paths.length) return out;
  if (backendMode() === 'local') {
    for (const p of paths) out[p] = `${BASE_PATH}/api/studio/file?p=${encodeURIComponent(p)}`;
    return out;
  }
  const sb = await supabaseServer();
  const { data } = await sb.storage.from(STUDIO_BUCKET).createSignedUrls(paths, 60 * 60 * 6);
  for (const row of data ?? []) if (row.path && row.signedUrl) out[row.path] = row.signedUrl;
  return out;
}

export async function removeJob(jobId: string) {
  if (!/^[0-9a-f-]{36}$/.test(jobId)) return;
  if (backendMode() === 'local') {
    await rm(path.join(LOCAL_DIR, 'jobs', jobId), { recursive: true, force: true });
  } else {
    const sb = await supabaseServer();
    const all: string[] = [];
    for (const sub of ['', 'captures', 'renders']) {
      const { data } = await sb.storage.from(STUDIO_BUCKET).list(`jobs/${jobId}${sub ? `/${sub}` : ''}`, { limit: 1000 });
      for (const f of data ?? []) if (f.id) all.push(`jobs/${jobId}${sub ? `/${sub}` : ''}/${f.name}`);
    }
    if (all.length) await sb.storage.from(STUDIO_BUCKET).remove(all);
  }
  for (const k of [...cache.keys()]) if (k.includes(jobId)) cache.delete(k);
}

/** Job ids, newest first (the job.json holds the details). */
export async function listJobIds(): Promise<{ id: string; at: number }[]> {
  if (backendMode() === 'local') {
    try {
      const names = await readdir(path.join(LOCAL_DIR, 'jobs'));
      const rows = await Promise.all(names.filter((n) => /^[0-9a-f-]{36}$/.test(n)).map(async (n) => ({ id: n, at: (await stat(path.join(LOCAL_DIR, 'jobs', n))).mtimeMs })));
      return rows.sort((a, b) => b.at - a.at).slice(0, 30);
    } catch {
      return [];
    }
  }
  const sb = await supabaseServer();
  const { data } = await sb.storage.from(STUDIO_BUCKET).list('jobs', { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });
  return (data ?? []).filter((f) => /^[0-9a-f-]{36}$/.test(f.name)).map((f) => ({ id: f.name, at: Date.parse(f.created_at ?? '') || 0 })).slice(0, 30);
}

/** Ids of the templates users made from their own photos. */
export async function listTemplateIds(): Promise<string[]> {
  if (backendMode() === 'local') {
    try {
      return (await readdir(path.join(LOCAL_DIR, 'templates'))).filter((n) => /^[0-9a-f-]{36}$/.test(n));
    } catch {
      return [];
    }
  }
  const sb = await supabaseServer();
  const { data } = await sb.storage.from(STUDIO_BUCKET).list('templates', { limit: 200 });
  return (data ?? []).map((f) => f.name).filter((n) => /^[0-9a-f-]{36}$/.test(n));
}

export async function removeTemplate(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  if (backendMode() === 'local') {
    await rm(path.join(LOCAL_DIR, 'templates', id), { recursive: true, force: true });
  } else {
    const sb = await supabaseServer();
    await sb.storage.from(STUDIO_BUCKET).remove([`templates/${id}/meta.json`, `templates/${id}/base.webp`]);
  }
  for (const k of [...cache.keys()]) if (k.includes(id)) cache.delete(k);
}
