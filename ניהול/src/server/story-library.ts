import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { BASE_PATH } from '@/config/base-path';
import { STORY_ID, type MadeStory } from '@/lib/story-library';
import { backendMode } from './env';
import { BUCKET, localFilePath, MEDIA_TYPES, mediaUrls, removeMedia, type UploadTarget } from './media';
import { supabaseServer } from './supabase';

/**
 * Finished stories, in the owner's own folder of the private media bucket (its rules already let only the owner in):
 * {owner_id}/stories/{made at}-{uuid}.mp4|png, with a small picture beside it, {same name}.thumb.jpg.
 */
const folder = (user: string) => `${user}/stories`;
const thumbOf = (id: string) => `${id.replace(/\.[a-z0-9]+$/, '')}.thumb.jpg`;

async function target(p: string): Promise<UploadTarget> {
  if (backendMode() === 'local') {
    await mkdir(path.dirname(localFilePath(p)), { recursive: true });
    return { kind: 'local', path: p, url: `${BASE_PATH}/api/media/upload?path=${encodeURIComponent(p)}` };
  }
  const sb = await supabaseServer();
  const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(p);
  if (error || !data) throw error ?? new Error('upload url failed');
  return { kind: 'supabase', path: p, url: data.signedUrl };
}

export async function storyTargets(user: string, type: string, at: number) {
  const id = `${at}-${randomUUID()}.${MEDIA_TYPES[type]}`;
  if (!STORY_ID.test(id)) throw new Error('bad story');
  const [file, thumb] = await Promise.all([target(`${folder(user)}/${id}`), target(`${folder(user)}/${thumbOf(id)}`)]);
  return { id, file, thumb };
}

export async function listStories(user: string): Promise<MadeStory[]> {
  const names: string[] = [];
  if (backendMode() === 'local') names.push(...await readdir(localFilePath(folder(user))).catch(() => []));
  else {
    const sb = await supabaseServer();
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await sb.storage.from(BUCKET).list(folder(user), { limit: 1000, offset, sortBy: { column: 'name', order: 'desc' } });
      if (error) throw error;
      names.push(...data.map((f) => f.name));
      if (data.length < 1000) break;
    }
  }
  const all = new Set(names), ids = names.filter((n) => STORY_ID.test(n));
  const paths = ids.flatMap((id) => [id, ...(all.has(thumbOf(id)) ? [thumbOf(id)] : [])]).map((n) => `${folder(user)}/${n}`);
  const urls = await mediaUrls(paths);
  return ids.flatMap((id): MadeStory[] => {
    const url = urls[`${folder(user)}/${id}`];
    return url ? [{ id, at: Number(id.slice(0, 13)), type: /\.(mp4|mov|m4v|webm)$/.test(id) ? 'video' : 'image', url, thumb: urls[`${folder(user)}/${thumbOf(id)}`] ?? null }] : [];
  }).sort((a, b) => b.at - a.at);
}

export const removeStory = (user: string, id: string) => removeMedia([`${folder(user)}/${id}`, `${folder(user)}/${thumbOf(id)}`]);
