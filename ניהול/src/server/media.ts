import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { backendMode } from './env';
import { BASE_PATH } from '@/config/base-path';
import { supabaseServer } from './supabase';

/**
 * Reference media storage.
 * - Supabase: private bucket `ref-media`, RLS by owner folder, short-lived signed URLs.
 * - Local dev: files under .local-db/media, served by /api/media/* with a session check.
 * Files are uploaded straight from the browser (no server body limits) to a path
 * the server chose: {owner_id}/{uuid}.{ext}.
 */
export const BUCKET = 'ref-media';
export const MAX_MEDIA_BYTES = Number(process.env.RIMOV_MAX_MEDIA_MB || 50) * 1024 * 1024;

export const MEDIA_TYPES: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'video/webm': 'webm',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
};

export const LOCAL_MEDIA_DIR = path.join(process.cwd(), '.local-db', 'media');

export function isOwnPath(userId: string, p: string) {
  return new RegExp(`^${userId}/[0-9a-f-]{36}\\.(mp4|mov|m4v|webm|jpg|jpeg|png|webp|heic)$`).test(p);
}

/** A finished story in the owner's folder (see story-library.ts). */
export function isOwnStoryPath(userId: string, p: string) {
  return new RegExp(`^${userId}/stories/\\d{13}-[0-9a-f-]{36}\\.(mp4|mov|m4v|webm|png|jpg|webp|thumb\\.jpg)$`).test(p);
}

export function localFilePath(p: string) {
  const full = path.resolve(LOCAL_MEDIA_DIR, p);
  if (!full.startsWith(LOCAL_MEDIA_DIR + path.sep)) throw new Error('bad path');
  return full;
}

export type UploadTarget =
  | { kind: 'supabase'; path: string; url: string }
  | { kind: 'local'; path: string; url: string };

export async function createUploadTarget(userId: string, type: string): Promise<UploadTarget> {
  const ext = MEDIA_TYPES[type];
  if (!ext) throw new Error('unsupported type');
  const p = `${userId}/${randomUUID()}.${ext}`;
  if (backendMode() === 'local') {
    await mkdir(path.join(LOCAL_MEDIA_DIR, userId), { recursive: true });
    return { kind: 'local', path: p, url: `${BASE_PATH}/api/media/upload?path=${encodeURIComponent(p)}` };
  }
  const sb = await supabaseServer();
  const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(p);
  if (error || !data) throw error ?? new Error('upload url failed');
  return { kind: 'supabase', path: p, url: data.signedUrl };
}

/** Viewing URLs for a batch of paths (valid for an hour). */
export async function mediaUrls(paths: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (!unique.length) return {};
  if (backendMode() === 'local') {
    return Object.fromEntries(unique.map((p) => [p, `${BASE_PATH}/api/media/file/${p}`]));
  }
  const sb = await supabaseServer();
  const { data } = await sb.storage.from(BUCKET).createSignedUrls(unique, 3600);
  const out: Record<string, string> = {};
  for (const row of data ?? []) if (row.path && row.signedUrl) out[row.path] = row.signedUrl;
  return out;
}

export async function removeMedia(paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => !!p);
  if (!list.length) return;
  try {
    if (backendMode() === 'local') {
      await Promise.all(list.map((p) => rm(localFilePath(p), { force: true })));
      return;
    }
    const sb = await supabaseServer();
    await sb.storage.from(BUCKET).remove(list);
  } catch {
    console.error('[media] cleanup failed');
  }
}
