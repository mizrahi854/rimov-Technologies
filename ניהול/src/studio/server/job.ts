import 'server-only';
import { randomUUID } from 'node:crypto';
import type { DeviceName } from '../scanner/browser';
import type { Backdrop, Crop } from '../engine/compose';
import { getJson, putFile, putJson, urlsFor } from './store';

export interface CaptureMeta {
  id: string;
  device: DeviceName;
  label: string;
  y: number;
  width: number;
  height: number;
  kind: 'hero' | 'section' | 'footer' | 'custom' | 'upload' | 'backdrop';
  score: number;
  /** Page the screenshot came from. */
  page: string;
  createdAt: number;
}

export interface SavedComposition {
  id: string;
  templateId: string;
  slots: Record<string, { captureId: string; crop: Crop }>;
  selected: boolean;
  /** its place among the chosen ones (1 = chosen first) */
  pick?: number;
  /** plate colour for cut-out templates; missing = taken from the site */
  background?: string;
  /** backdrop templates: the uploaded picture (a capture of kind 'backdrop') and how it sits */
  backdrop?: Partial<Backdrop> & { captureId?: string };
}

export interface JobFile {
  id: string;
  url: string;
  title: string;
  mode: 'auto' | 'manual';
  createdAt: number;
  captures: CaptureMeta[];
  overview: Partial<Record<DeviceName, { width: number; height: number; scale: number; pageHeight: number }>>;
  sections: { id: string; device: DeviceName; label: string; y: number; blockHeight: number; kind: string; score: number; captureId: string }[];
  links: { href: string; label: string }[];
  /** the site's own colours, the main one first (sessions from before 2026-12-25 have none) */
  colors?: string[];
  compositions: SavedComposition[];
}

export const jobPath = (id: string) => `jobs/${id}/job.json`;
export const capturePath = (job: string, id: string) => `jobs/${job}/captures/${id}.webp`;
export const overviewPath = (job: string, d: DeviceName) => `jobs/${job}/overview-${d}.webp`;
export const isId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s);

export const newId = () => randomUUID();

export const loadJob = (id: string) => getJson<JobFile>(jobPath(id));
export const saveJob = (job: JobFile) => putJson(jobPath(job.id), job);

/** Job plus browser-loadable URLs for every screenshot and overview. */
export async function jobDto(job: JobFile) {
  const paths = [
    ...job.captures.map((c) => capturePath(job.id, c.id)),
    ...(Object.keys(job.overview) as DeviceName[]).map((d) => overviewPath(job.id, d)),
  ];
  const urls = await urlsFor(paths);
  return {
    ...job,
    captures: job.captures.map((c) => ({ ...c, src: urls[capturePath(job.id, c.id)] ?? '' })),
    overviewUrls: Object.fromEntries((Object.keys(job.overview) as DeviceName[]).map((d) => [d, urls[overviewPath(job.id, d)] ?? ''])),
  };
}

export async function storeCapture(jobId: string, meta: CaptureMeta, image: Buffer) {
  await putFile(capturePath(jobId, meta.id), image);
}
