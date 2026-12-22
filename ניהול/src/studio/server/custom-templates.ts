import 'server-only';
import sharp from 'sharp';
import type { TemplateAssets } from '../engine/compose';
import { getTemplate, SCREEN_ASPECT, type DeviceKind, type StudioTemplate } from '../engine/templates';
import type { Pt } from '../engine/homography';
import { getFile, getJson, listTemplateIds, putFile, putJson } from './store';
import { newId } from './job';

/** Templates users make from their own photo: the photo is the frame, four clicked corners are the screen. */
interface Meta {
  id: string;
  name: string;
  kind: DeviceKind;
  width: number;
  height: number;
  quad: [Pt, Pt, Pt, Pt];
  createdAt: number;
}

export type CustomTemplate = StudioTemplate & { custom: true };

const toTemplate = (m: Meta): CustomTemplate => ({
  id: m.id,
  name: m.name,
  width: m.width,
  height: m.height,
  custom: true,
  screens: [{ id: 'screen', kind: m.kind, quad: m.quad, aspect: SCREEN_ASPECT[m.kind] }],
});

const metaPath = (id: string) => `templates/${id}/meta.json`;
const basePath = (id: string) => `templates/${id}/base.webp`;

export async function listCustomTemplates(): Promise<CustomTemplate[]> {
  const ids = await listTemplateIds();
  const metas = await Promise.all(ids.map((id) => getJson<Meta>(metaPath(id))));
  return metas.filter((m): m is Meta => !!m).sort((a, b) => a.createdAt - b.createdAt).map(toTemplate);
}

/** Looks a template up by id: built in, or one the user made. */
export async function findTemplate(id: string): Promise<StudioTemplate | undefined> {
  const builtIn = getTemplate(id);
  if (builtIn) return builtIn;
  if (!/^[0-9a-f-]{36}$/.test(id)) return undefined;
  const m = await getJson<Meta>(metaPath(id));
  return m ? toTemplate(m) : undefined;
}

/** The matte is the screen's own shape: a quad with rounded corners (phones have them), white on black. */
export function matteSvg(w: number, h: number, quad: Pt[], radius: number) {
  const n = quad.length;
  const pt = (a: Pt, b: Pt, d: number): Pt => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = Math.min(0.5, d / L);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  let d = '';
  for (let i = 0; i < n; i++) {
    const prev = quad[(i + n - 1) % n]!;
    const cur = quad[i]!;
    const next = quad[(i + 1) % n]!;
    const a = pt(cur, prev, radius);
    const b = pt(cur, next, radius);
    d += `${i === 0 ? 'M' : 'L'}${a[0].toFixed(2)},${a[1].toFixed(2)} Q${cur[0].toFixed(2)},${cur[1].toFixed(2)} ${b[0].toFixed(2)},${b[1].toFixed(2)} `;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#000"/><path d="${d}Z" fill="#fff" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
}

export async function loadCustomAssets(id: string): Promise<TemplateAssets> {
  const tpl = await findTemplate(id);
  if (!tpl) throw new Error('unknown template');
  const screen = tpl.screens[0]!;
  const edge = Math.min(Math.hypot(screen.quad[1][0] - screen.quad[0][0], screen.quad[1][1] - screen.quad[0][1]), Math.hypot(screen.quad[3][0] - screen.quad[0][0], screen.quad[3][1] - screen.quad[0][1]));
  const radius = screen.kind === 'phone' ? edge * 0.13 : edge * 0.012;
  const matte = await sharp(Buffer.from(matteSvg(tpl.width, tpl.height, screen.quad, radius))).png().toBuffer();
  return { base: await getFile(basePath(id)), mattes: [matte] };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Saves a template. `quadNorm` holds the four corners as 0..1 fractions of the photo (TL, TR, BR, BL). */
export async function createCustomTemplate(input: { name: string; kind: DeviceKind; image: Buffer; quadNorm: number[][] }): Promise<CustomTemplate> {
  const quadNorm = input.quadNorm.map((p) => [clamp01(Number(p[0])), clamp01(Number(p[1]))] as Pt);
  if (quadNorm.length !== 4 || quadNorm.some((p) => !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) throw new Error('bad_quad');

  const img = sharp(input.image, { limitInputPixels: 80_000_000 }).rotate();
  const meta = await img.metadata();
  const base = await img.resize({ width: 3200, height: 3200, fit: 'inside', withoutEnlargement: true }).webp({ quality: 93 }).toBuffer({ resolveWithObject: true });
  if (!meta.width || !meta.height) throw new Error('bad_image');

  // Logical template size (the same way the built-in ones are sized): the engine scales it up when rendering.
  const f = Math.min(1000 / base.info.height, 800 / base.info.width);
  const width = Math.round(base.info.width * f);
  const height = Math.round(base.info.height * f);
  const quad = quadNorm.map(([x, y]) => [Math.round(x * width * 10) / 10, Math.round(y * height * 10) / 10]) as unknown as [Pt, Pt, Pt, Pt];

  // A screen must have a real area, and the corners must go around it (not cross).
  const area = Math.abs(quad.reduce((s, p, i) => s + (p[0] * quad[(i + 1) % 4]![1] - quad[(i + 1) % 4]![0] * p[1]), 0)) / 2;
  if (area < width * height * 0.004) throw new Error('bad_quad');

  const id = newId();
  const m: Meta = { id, name: input.name.trim().slice(0, 40) || 'התבנית שלי', kind: input.kind, width, height, quad, createdAt: Date.now() };
  await putFile(basePath(id), base.data);
  await putJson(metaPath(id), m);
  return toTemplate(m);
}
