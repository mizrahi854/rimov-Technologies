'use server';

import { STORY_ID, type MadeStory } from '@/lib/story-library';
import { requireInternal } from '@/server/guard';
import { MAX_MEDIA_BYTES, MEDIA_TYPES } from '@/server/media';
import { listStories, removeStory, storyTargets } from '@/server/story-library';

type Got<T> = { ok: true; data: T } | { ok: false };
const attempt = async <T,>(fn: () => Promise<T>): Promise<Got<T>> => {
  try { return { ok: true, data: await fn() }; } catch (e) { console.error('[stories]', e instanceof Error ? e.message : 'failed'); return { ok: false }; }
};

export async function madeStories(): Promise<Got<MadeStory[]>> {
  const user = await requireInternal('/marketing/story');
  return attempt(() => listStories(user.id));
}
/** Where the browser puts a finished story and its small picture. `at` = when it was made. */
export async function storyUpload(type: string, size: number, at: number) {
  const user = await requireInternal('/marketing/story');
  return attempt(() => {
    if (!MEDIA_TYPES[type] || !(size > 0) || size > MAX_MEDIA_BYTES || !Number.isInteger(at) || at < 1.5e12 || at > Date.now() + 864e5) throw new Error('invalid');
    return storyTargets(user.id, type, at);
  });
}
export async function deleteStory(id: string) {
  const user = await requireInternal('/marketing/story');
  return attempt(async () => {
    if (!STORY_ID.test(id)) throw new Error('invalid');
    await removeStory(user.id, id);
    if ((await listStories(user.id)).some((s) => s.id === id)) throw new Error('still there');
  });
}
