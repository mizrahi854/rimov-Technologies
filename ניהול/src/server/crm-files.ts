import 'server-only';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { BASE_PATH } from '@/config/base-path';
import { backendMode } from './env';
import { supabaseServer } from './supabase';

/**
 * Private CRM files.
 * - Supabase: private bucket `crm-files`. Upload goes straight from the browser to a signed upload
 *   URL for a key the database reserved (Storage RLS allows the owner to write only pending keys).
 *   Downloads always pass through /api/crm/files/[id], which re-checks access in SQL, then streams
 *   the object with the caller's own session (Storage RLS checks again).
 * - Local dev: .local-db/crm-files.
 */
export const CRM_BUCKET = 'crm-files';
export const CRM_MAX_BYTES = 15 * 1024 * 1024;
export const CRM_TYPES: Record<string, string> = {
  'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic',
  'text/plain': 'txt', 'text/csv': 'csv', 'application/zip': 'zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'video/mp4': 'mp4', 'video/quicktime': 'mov',
  'font/ttf': 'ttf', 'font/otf': 'otf', 'font/woff': 'woff', 'font/woff2': 'woff2',
};
const LOCAL_DIR = path.join(process.cwd(), '.local-db', 'crm-files');
const KEY = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/;

export function localCrmFile(key: string) {
  if (!KEY.test(key)) throw new Error('bad key');
  const full = path.resolve(LOCAL_DIR, key);
  if (!full.startsWith(LOCAL_DIR + path.sep)) throw new Error('bad key');
  return full;
}

export async function uploadTarget(key: string) {
  if (backendMode() === 'local') {
    await mkdir(path.dirname(localCrmFile(key)), { recursive: true });
    return { kind: 'local' as const, url: `${BASE_PATH}/api/crm/files/upload?key=${encodeURIComponent(key)}` };
  }
  const sb = await supabaseServer();
  const { data, error } = await sb.storage.from(CRM_BUCKET).createSignedUploadUrl(key);
  if (error || !data) throw error ?? new Error('upload url failed');
  return { kind: 'supabase' as const, url: data.signedUrl };
}

/** Size and sha256 of what actually landed in storage (never trust the browser's numbers). */
export async function inspectUploaded(key: string): Promise<{ bytes: number; sha256: string } | null> {
  try {
    if (backendMode() === 'local') {
      const file = localCrmFile(key);
      const s = await stat(file);
      if (s.size <= 0 || s.size > CRM_MAX_BYTES) return null;
      return { bytes: s.size, sha256: createHash('sha256').update(await readFile(file)).digest('hex') };
    }
    const sb = await supabaseServer();
    const { data, error } = await sb.storage.from(CRM_BUCKET).download(key);
    if (error || !data) return null;
    const buf = Buffer.from(await data.arrayBuffer());
    if (buf.length <= 0 || buf.length > CRM_MAX_BYTES) return null;
    return { bytes: buf.length, sha256: createHash('sha256').update(buf).digest('hex') };
  } catch {
    return null;
  }
}

/** Streams a private object for download. Access was checked by crm_file_access just before. */
export async function openObject(key: string): Promise<ReadableStream | null> {
  try {
    if (backendMode() === 'local') {
      const file = localCrmFile(key);
      await stat(file);
      return Readable.toWeb(createReadStream(file)) as ReadableStream;
    }
    const sb = await supabaseServer();
    const { data, error } = await sb.storage.from(CRM_BUCKET).download(key);
    if (error || !data) return null;
    return data.stream();
  } catch {
    return null;
  }
}

export function contentDisposition(name: string, inline: boolean) {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '');
  return `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
