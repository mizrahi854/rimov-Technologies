import type { UploadTarget } from '@/server/media';
import { storyUpload } from './actions';

export const KEEP_MAX = 50 * 1024 * 1024;

const put = (t: UploadTarget, body: Blob, type: string) => fetch(t.url, { method: 'PUT', body, headers: { 'content-type': type, ...(t.kind === 'supabase' ? { 'x-upsert': 'false' } : {}) } })
  .then((r) => { if (!r.ok) throw new Error(`upload ${r.status}`); });

/** The small picture shown in the library. */
export function thumbOf(from: CanvasImageSource, w: number, h: number): Promise<Blob | null> {
  const c = document.createElement('canvas');
  c.width = 360; c.height = 640;
  const g = c.getContext('2d', { alpha: false })!, k = Math.max(c.width / w, c.height / h);
  g.imageSmoothingQuality = 'high';
  g.drawImage(from, (c.width - w * k) / 2, (c.height - h * k) / 2, w * k, h * k);
  return new Promise((ok) => { c.toBlob(ok, 'image/jpeg', 0.82); });
}

/** A picture of a file from the device: the photo itself, or a moment from the film after the words came in. */
export async function thumbOfFile(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith('image/')) { const i = new Image(); i.src = url; await i.decode(); return await thumbOf(i, i.naturalWidth, i.naturalHeight); }
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    const on = (e: string) => new Promise<void>((ok, no) => { v.addEventListener(e, () => ok(), { once: true }); v.addEventListener('error', () => no(new Error('video')), { once: true }); setTimeout(() => no(new Error('slow')), 8000); });
    const ready = on('loadeddata');
    void v.play().then(() => v.pause()).catch(() => {});
    await ready;
    const seeked = on('seeked');
    v.currentTime = Math.min(1.5, (v.duration || 2) / 2);
    await seeked;
    return await thumbOf(v, v.videoWidth, v.videoHeight);
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}

/** Puts a story in the library. The film goes up first, so a picture never stands there alone. */
export async function keepStory(file: File, thumb: Blob | null, at: number) {
  const t = await storyUpload(file.type, file.size, at);
  if (!t.ok) throw new Error('upload');
  await put(t.data.file, file, file.type);
  if (thumb) await put(t.data.thumb, thumb, 'image/jpeg').catch(() => {});
}

/** A phone or tablet with a share sheet that takes the file; a computer simply downloads it. */
export function canShare(f: File) {
  return matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [f] });
}
/** The iPhone app from 1.2 on puts a downloaded picture or film straight into Photos and says so itself. A web page cannot do that. */
export const savesToPhotos = () => /RIMOVApp\/(1\.[2-9]|[2-9])/.test(navigator.userAgent);
/** What to press in the phone's own window. */
export const saveHint = (type: string) => `בחלון שנפתח גוללים מעט למטה ובוחרים ״${type.startsWith('image/') ? 'שמירת התמונה' : 'שמירת הסרטון'}״. הסטורי נכנס לתמונות.`;
export function download(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
}
