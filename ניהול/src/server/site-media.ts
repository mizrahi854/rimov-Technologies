import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { BASE_PATH } from '@/config/base-path';
import { backendMode, supabaseConfig } from './env';
import { supabaseServer } from './supabase';

/**
 * Files used by the public site (images, videos).
 * - Supabase: public bucket `site-media` (anyone can view; only editors upload/delete).
 * - Local dev: .local-db/site-media, served by /api/site/media/*.
 */
export const SITE_BUCKET = 'site-media';
export const SITE_MAX_BYTES = 200 * 1024 * 1024;

export const SITE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

export const LOCAL_SITE_DIR = path.join(process.cwd(), '.local-db', 'site-media');

export function isSitePath(p: string) {
  return /^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif|svg|mp4|webm|mov)$/.test(p);
}

export function localSiteFile(p: string) {
  if (!isSitePath(p)) throw new Error('bad path');
  return path.join(LOCAL_SITE_DIR, p);
}

/** Public URL of a site file (works for anyone, including the public site). */
export function siteMediaUrl(p: string) {
  if (!p) return '';
  if (backendMode() === 'local') return `${BASE_PATH}/api/site/media/${p}`;
  const cfg = supabaseConfig();
  return cfg ? `${cfg.url}/storage/v1/object/public/${SITE_BUCKET}/${p}` : '';
}

export async function createSiteUpload(type: string) {
  const ext = SITE_TYPES[type];
  if (!ext) throw new Error('unsupported type');
  const p = `${randomUUID()}.${ext}`;
  if (backendMode() === 'local') {
    await mkdir(LOCAL_SITE_DIR, { recursive: true });
    return { kind: 'local' as const, path: p, url: `${BASE_PATH}/api/site/media/upload?path=${encodeURIComponent(p)}` };
  }
  const sb = await supabaseServer();
  const { data, error } = await sb.storage.from(SITE_BUCKET).createSignedUploadUrl(p);
  if (error || !data) throw error ?? new Error('upload url failed');
  return { kind: 'supabase' as const, path: p, url: data.signedUrl };
}

export async function removeSiteFile(p: string) {
  if (!isSitePath(p)) return;
  try {
    if (backendMode() === 'local') {
      await rm(localSiteFile(p), { force: true });
      return;
    }
    const sb = await supabaseServer();
    await sb.storage.from(SITE_BUCKET).remove([p]);
  } catch {
    console.error('[site-media] cleanup failed');
  }
}
