import { BASE_PATH } from '@/config/base-path';
import type { Comp, JobDto, RecentJob, TemplateMeta } from './types';

const API = `${BASE_PATH}/api/studio`;

export class StudioError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new StudioError(body.error ?? (res.status === 401 ? 'unauthorized' : 'scan_failed'));
  }
  return (await res.json()) as T;
}

const post = (path: string, body: unknown, signal?: AbortSignal) =>
  fetch(`${API}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });

export const getTemplates = () => fetch(`${API}/templates`).then((r) => json<{ templates: TemplateMeta[] }>(r)).then((d) => d.templates);
export const getJobs = () => fetch(`${API}/jobs`).then((r) => json<{ jobs: RecentJob[] }>(r)).then((d) => d.jobs);
export const getJob = (id: string) => fetch(`${API}/job?id=${id}`).then((r) => json<{ job: JobDto }>(r)).then((d) => d.job);
export const deleteJob = (id: string) => fetch(`${API}/job?id=${id}`, { method: 'DELETE' }).then((r) => json<{ ok: true }>(r));
export const saveCompositions = (id: string, compositions: Comp[]) =>
  fetch(`${API}/job`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, compositions }) }).then((r) => json<{ ok: true }>(r));

/** Streams one device's scan; resolves when its captures are saved. */
async function scanDevice(url: string, mode: 'auto' | 'manual', device: 'desktop' | 'mobile', jobId: string, append: boolean, onProgress: (m: string) => void, signal?: AbortSignal) {
  const res = await post('scan', { url, mode, device, jobId, append }, signal);
  if (!res.ok || !res.body) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new StudioError(body.error ?? 'scan_failed');
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let ok = false;
  for (;;) {
    const { value, done: end } = await reader.read();
    if (value) buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      const ev = JSON.parse(line) as { type: string; message?: string; code?: string };
      if (ev.type === 'progress' && ev.message) onProgress(ev.message);
      else if (ev.type === 'error') throw new StudioError(ev.code ?? 'scan_failed');
      else if (ev.type === 'done') ok = true;
    }
    if (end) break;
  }
  if (!ok) throw new StudioError('scan_failed');
}

/** Scans desktop and mobile in two parallel server calls, then loads the merged session. */
export async function scan(url: string, mode: 'auto' | 'manual', onProgress: (m: string) => void, appendTo?: string, signal?: AbortSignal): Promise<JobDto> {
  const jobId = appendTo ?? crypto.randomUUID();
  const append = !!appendTo;
  const before = append ? await getJob(jobId).catch(() => null) : null;
  const countOf = (j: JobDto | null, d: 'desktop' | 'mobile') => (j ? j.captures.filter((c) => c.device === d).length : 0);
  const results = await Promise.allSettled([
    scanDevice(url, mode, 'desktop', jobId, append, onProgress, signal),
    scanDevice(url, mode, 'mobile', jobId, append, onProgress, signal),
  ]);
  if (signal?.aborted) throw new StudioError('cancelled');
  // The session file is written by both calls: read it back (a few tries), and judge each device by what was
  // actually saved — a stream that dropped after saving still counts.
  let job: JobDto | null = null;
  for (let i = 0; i < 4; i++) {
    job = await getJob(jobId).catch(() => null);
    const ok = (['desktop', 'mobile'] as const).every((d, k) => results[k]!.status === 'rejected' || countOf(job, d) > countOf(before, d));
    if (job && ok) break;
    await new Promise((r) => setTimeout(r, 1200));
  }
  const saved = (['desktop', 'mobile'] as const).map((d) => countOf(job, d) > countOf(before, d));
  if (!job || !saved[0] || !saved[1]) {
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    throw failed?.reason instanceof StudioError ? failed.reason : new StudioError('scan_failed');
  }
  return job;
}

export const captureRegions = (jobId: string, shots: { device: 'desktop' | 'mobile'; y: number; height?: number; label?: string }[], url?: string) =>
  post('capture', { jobId, shots, url }).then((r) => json<{ job: JobDto; added: number }>(r));

/** Shrinks big screenshots in the browser so they fit the 4MB request limit (the server re-encodes anyway). */
async function fitForUpload(file: File): Promise<File> {
  if (file.size <= 3_000_000) return file;
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { throw new StudioError('bad_image'); }
  const maxW = 2600, maxH = 6000;
  for (const [scale, q] of [[1, 0.9], [0.8, 0.85], [0.6, 0.8], [0.45, 0.75]] as const) {
    const k = Math.min(1, maxW / bmp.width, maxH / bmp.height) * scale;
    const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    cv.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
    const blob: Blob | null = await new Promise((res) => cv.toBlob(res, 'image/webp', q));
    if (blob && blob.size <= 3_500_000) { bmp.close(); return new File([blob], file.name.replace(/\.[a-z0-9]+$/i, '') + '.webp', { type: 'image/webp' }); }
  }
  bmp.close();
  throw new StudioError('too_large');
}

export async function uploadCapture(jobId: string, device: 'desktop' | 'mobile', rawFile: File, backdrop = false) {
  const file = await fitForUpload(rawFile);
  const fd = new FormData();
  fd.set('jobId', jobId);
  fd.set('device', device);
  fd.set('file', file);
  if (backdrop) fd.set('kind', 'backdrop');
  return fetch(`${API}/upload`, { method: 'POST', body: fd }).then((r) => json<{ job: JobDto; captureId: string }>(r));
}

const payload = (jobId: string, c: Comp) => ({
  jobId,
  templateId: c.templateId,
  slots: Object.entries(c.slots).map(([screenId, s]) => ({ screenId, captureId: s.captureId, crop: s.crop })),
  background: c.background,
  backdrop: c.backdrop,
});

export async function renderPreview(jobId: string, c: Comp, signal?: AbortSignal): Promise<Blob> {
  const res = await post('render', payload(jobId, c), signal);
  if (!res.ok) throw new StudioError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'render_failed');
  return res.blob();
}

export async function renderFinal(jobId: string, c: Comp, scale: number, format: 'png' | 'webp') {
  const res = await post('render', { ...payload(jobId, c), persist: true, scale, format });
  return json<{ url: string; path: string; bytes: number; width: number; height: number }>(res);
}

/** Shrinks a photo in the browser (long side 3200px, WebP) so it fits the request limit. */
async function fitPhoto(file: File): Promise<File> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file); } catch { throw new StudioError('bad_image'); }
  for (const [side, q] of [[3200, 0.92], [2800, 0.86], [2400, 0.8], [1800, 0.75]] as const) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(bmp.width * k));
    cv.height = Math.max(1, Math.round(bmp.height * k));
    cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height);
    const blob: Blob | null = await new Promise((res) => cv.toBlob(res, 'image/webp', q));
    if (blob && blob.size <= 3_800_000) { bmp.close(); return new File([blob], 'template.webp', { type: 'image/webp' }); }
  }
  bmp.close();
  throw new StudioError('too_large');
}

/** Saves a template made from the user's own photo; `quad` = the screen's four corners as 0..1 fractions (TL, TR, BR, BL). */
export async function createCustomTemplate(photo: File, name: string, kind: 'phone' | 'laptop', quad: number[][]) {
  const fd = new FormData();
  fd.set('file', await fitPhoto(photo));
  fd.set('name', name);
  fd.set('kind', kind);
  fd.set('quad', JSON.stringify(quad));
  return fetch(`${API}/custom-template`, { method: 'POST', body: fd }).then((r) => json<{ template: TemplateMeta }>(r)).then((d) => d.template);
}
export const deleteCustomTemplate = (id: string) => fetch(`${API}/custom-template?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).then((r) => json<{ ok: true }>(r));

/** v goes up when a built-in template gets a new picture: browsers keep the old one for a day */
export const templatePreviewUrl = (id: string) => `${API}/template-preview?v=5&id=${encodeURIComponent(id)}`;

/** What the browser needs to put a video into a mockup: the frame without its screens, and each screen's mask and corners. */
export interface Layers {
  width: number;
  height: number;
  base: string;
  sample?: string;
  screens: { id: string; kind: 'laptop' | 'phone'; quad: [number, number][]; aspect: number; matte: string }[];
}
export const getLayers = (templateId: string, background?: string) =>
  fetch(`${API}/layers?template=${encodeURIComponent(templateId)}${background ? `&background=${encodeURIComponent(background)}` : ''}`).then((r) => json<Layers>(r));
