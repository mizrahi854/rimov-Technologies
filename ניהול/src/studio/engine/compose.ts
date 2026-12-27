/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck — pixel/matrix hot loops index typed arrays directly; covered by tests/unit/studio-engine.test.ts
import sharp from 'sharp';
import { homographyFromPoints, applyHomography, type Pt } from './homography';
import { plateColor, plateSvg } from './plate';
import { laptopFit } from './laptop';
import { PHONE, phoneChrome, phoneLayout } from './phone';
import { SAMPLE_BACKDROP } from '../assets/white.generated';
import { getTemplate, rawAssets, type StudioTemplate, type TemplateScreen } from './templates';

/**
 * Which part of a screenshot is shown on a device screen.
 * x / y: position of the window inside the image, 0..1 (like CSS object-position).
 * zoom : 1 = the largest window of the screen's aspect ratio that fits, 2 = half that size, …
 */
export interface Crop {
  x: number;
  y: number;
  zoom: number;
}
export const DEFAULT_CROP: Crop = { x: 0.5, y: 0, zoom: 1 };

export interface SlotInput {
  screenId: string;
  image: Buffer;
  crop?: Partial<Crop>;
}

export interface ComposeOptions {
  /** Output width ÷ template width. 3 → 2286 px wide. */
  scale?: number;
  format?: 'png' | 'webp' | 'jpeg';
  quality?: number;
  /** Colour behind a cut-out frame (#rrggbb). Without it the colour is taken from the first screenshot. */
  background?: string;
  /** The picture behind a backdrop template; without one the example photo is used. */
  backdrop?: Partial<Backdrop> & { image?: Buffer };
}

export interface Backdrop extends Crop {
  /** 0 = sharp, 100 = only light and colour */
  blur: number;
}
export const DEFAULT_BACKDROP: Backdrop = { x: 0.5, y: 0.5, zoom: 1, blur: 35 };

export function clampBackdrop(b?: Partial<Backdrop>): Backdrop {
  const pos = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  return { ...clampCrop({ x: pos(b?.x, 0.5), y: pos(b?.y, 0.5), zoom: b?.zoom }), blur: Math.min(100, Math.max(0, pos(b?.blur, DEFAULT_BACKDROP.blur))) };
}

export function clampCrop(c?: Partial<Crop>): Crop {
  const n = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  return {
    x: Math.min(1, Math.max(0, n(c?.x, DEFAULT_CROP.x))),
    y: Math.min(1, Math.max(0, n(c?.y, DEFAULT_CROP.y))),
    zoom: Math.min(6, Math.max(1, n(c?.zoom, 1))),
  };
}

/** The crop window in source pixels. */
export function cropWindow(iw: number, ih: number, aspect: number, crop: Crop) {
  let w = iw;
  let h = iw / aspect;
  if (h > ih) {
    h = ih;
    w = ih * aspect;
  }
  w /= crop.zoom;
  h /= crop.zoom;
  const left = Math.round((iw - w) * crop.x);
  const top = Math.round((ih - h) * crop.y);
  return { left, top, width: Math.max(1, Math.min(iw - left, Math.round(w))), height: Math.max(1, Math.min(ih - top, Math.round(h))) };
}

export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A site screenshot laid out as a phone shows it (see phone.ts). The crop is applied here. */
export async function phoneImage(image: Buffer, cropIn?: Partial<Crop>): Promise<Buffer> {
  const meta = await sharp(image).metadata();
  if (!meta.width || !meta.height) throw new Error('unreadable image');
  const crop = clampCrop(cropIn);
  const l = phoneLayout(meta.width, meta.height, crop.zoom);
  const k = 3;
  const content = await sharp(image).extract(cropWindow(meta.width, meta.height, l.aspect, crop)).removeAlpha()
    .resize(l.width * k, l.height * k, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
  // below the page: one flat colour (copying a photo's last row would streak it)
  const lastRows = await sharp(content).extract({ left: 0, top: (l.height - 2) * k, width: l.width * k, height: 2 * k }).png().toBuffer();
  const below = (await sharp(lastRows).stats()).dominant;
  const tall = await sharp(content).extend({ bottom: (PHONE.h - l.top - l.height) * k, background: below }).png().toBuffer();
  // the other edges are carried outwards, so they take the site's own colour
  const full = await sharp(tall).extend({
    top: l.top * k, left: l.left * k, right: (PHONE.w - l.left - l.width) * k, extendWith: 'copy',
  }).png().toBuffer();
  const dark = async (top: number) => {
    const strip = await sharp(full).extract({ left: 0, top, width: PHONE.w * k, height: 20 * k }).png().toBuffer();
    const [r, g, b] = (await sharp(strip).stats()).channels.map((c) => c.mean);
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! < 128;
  };
  const chrome = phoneChrome(await dark(17 * k), await dark((PHONE.h - 20) * k));
  return sharp(full).composite([{ input: Buffer.from(chrome) }]).png().toBuffer();
}

/** A picture wider than a laptop screen, whole, on a canvas of the screen's shape (see laptop.ts). null = nothing to do. */
export async function laptopImage(image: Buffer, aspect: number, cropIn?: Partial<Crop>): Promise<Buffer | null> {
  const meta = await sharp(image).metadata();
  if (!meta.width || !meta.height) throw new Error('unreadable image');
  const f = laptopFit(meta.width, meta.height, aspect, clampCrop(cropIn));
  if (!f) return null;
  const left = Math.round(f.x * meta.width), top = Math.round(f.y * meta.height);
  const w = Math.min(meta.width - left, Math.round(f.w * meta.width)), h = Math.min(meta.height - top, Math.round(f.h * meta.height));
  const H = Math.max(h, Math.round(w / aspect));
  const before = Math.min(H - h, Math.round(f.before * H)), after = H - h - before;
  const content = await sharp(image).extract({ left, top, width: w, height: h }).flatten({ background: '#fff' }).png().toBuffer();
  // the strips carry on the colours of the picture's edge, softened so nothing streaks
  const strip = async (y: number, height: number) => {
    const row = await sharp(content).extract({ left: 0, top: y, width: w, height: Math.min(2, h) }).resize(16, 1, { fit: 'fill' }).png().toBuffer();
    return sharp(row).resize(w, height, { fit: 'fill', kernel: 'cubic' }).png().toBuffer();
  };
  const parts = [{ input: content, left: 0, top: before }];
  if (before) parts.push({ input: await strip(0, before), left: 0, top: 0 });
  if (after) parts.push({ input: await strip(Math.max(0, h - 2), after), left: 0, top: before + h });
  return sharp({ create: { width: w, height: H, channels: 3, background: '#fff' } }).composite(parts).removeAlpha().png().toBuffer();
}

/** The chosen picture, covering the whole canvas and blurred. Blurred on a small copy: same look, far quicker. */
async function backdropImage(W: number, H: number, input?: ComposeOptions['backdrop']) {
  const b = clampBackdrop(input);
  const image = input?.image ?? Buffer.from(SAMPLE_BACKDROP, 'base64');
  const upright = await sharp(image, { limitInputPixels: 80_000_000 }).rotate().removeAlpha().toBuffer({ resolveWithObject: true });
  const cut = await sharp(upright.data).extract(cropWindow(upright.info.width, upright.info.height, W / H, b)).toBuffer();
  if (b.blur < 1) return sharp(cut).resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
  const sw = Math.max(64, Math.round(W / 4));
  const sh = Math.max(64, Math.round((sw * H) / W));
  const small = await sharp(cut).resize(sw, sh, { fit: 'fill' }).blur(Math.max(0.3, b.blur * sw * 0.0005)).png().toBuffer();
  return sharp(small).resize(W, H, { fit: 'fill', kernel: 'cubic' }).png().toBuffer();
}

async function raw3(input: Buffer, w: number, h: number, sharpen: boolean) {
  let p = sharp(input).removeAlpha().resize(w, h, { fit: 'fill', kernel: 'lanczos3' });
  if (sharpen) p = p.sharpen({ sigma: 0.7, m1: 0.8, m2: 1.2 });
  return p.raw().toBuffer({ resolveWithObject: true });
}

/** Projects one screenshot onto one screen of the template and blends it using the screen's matte. */
async function paintScreen(
  out: Uint8ClampedArray,
  W: number,
  H: number,
  scale: number,
  screen: TemplateScreen,
  matte: Buffer,
  image: Buffer,
  cropIn: Partial<Crop> | undefined,
) {
  const q = screen.quad.map(([x, y]) => [x * scale, y * scale] as Pt) as [Pt, Pt, Pt, Pt];
  const meta = await sharp(image).metadata();
  if (!meta.width || !meta.height) throw new Error('unreadable image');
  const win = cropWindow(meta.width, meta.height, screen.aspect, clampCrop(cropIn));

  // Canonical (flat) screen image, a little larger than its on-canvas size, so sampling stays sharp.
  const edge = Math.max(dist(q[0], q[1]), dist(q[3], q[2]));
  const cw = Math.max(64, Math.min(4096, Math.round(edge * 1.35)));
  const ch = Math.max(64, Math.round(cw / screen.aspect));
  const cropped = await sharp(image).extract(win).toBuffer();
  const { data: src } = await raw3(cropped, cw, ch, false);

  // Matte at output resolution, with the edge tightened a little so the screen outline stays crisp.
  const m = await sharp(matte).extractChannel(0).resize(W, H, { fit: 'fill', kernel: 'cubic' }).raw().toBuffer();

  // Output pixel → canonical pixel.
  const Hinv = homographyFromPoints(q, [[0, 0], [cw, 0], [cw, ch], [0, ch]]);

  const xs = q.map((p) => p[0]);
  const ys = q.map((p) => p[1]);
  const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 6);
  const x1 = Math.min(W - 1, Math.ceil(Math.max(...xs)) + 6);
  const y0 = Math.max(0, Math.floor(Math.min(...ys)) - 6);
  const y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)) + 6);

  const sub = [0.25, 0.75];
  const maxX = cw - 1;
  const maxY = ch - 1;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let a = m[y * W + x] / 255;
      if (a <= 0.004) continue;
      a = Math.min(1, Math.max(0, (a - 0.5) * 1.5 + 0.5));
      if (a <= 0) continue;
      let r = 0, g = 0, b = 0;
      for (const dy of sub) {
        for (const dx of sub) {
          const [u, v] = applyHomography(Hinv, x + dx, y + dy);
          const uu = Math.min(maxX, Math.max(0, u - 0.5));
          const vv = Math.min(maxY, Math.max(0, v - 0.5));
          const iu = Math.floor(uu), iv = Math.floor(vv);
          const fu = uu - iu, fv = vv - iv;
          const iu2 = Math.min(maxX, iu + 1), iv2 = Math.min(maxY, iv + 1);
          const p00 = (iv * cw + iu) * 3, p10 = (iv * cw + iu2) * 3, p01 = (iv2 * cw + iu) * 3, p11 = (iv2 * cw + iu2) * 3;
          const w00 = (1 - fu) * (1 - fv), w10 = fu * (1 - fv), w01 = (1 - fu) * fv, w11 = fu * fv;
          r += src[p00] * w00 + src[p10] * w10 + src[p01] * w01 + src[p11] * w11;
          g += src[p00 + 1] * w00 + src[p10 + 1] * w10 + src[p01 + 1] * w01 + src[p11 + 1] * w11;
          b += src[p00 + 2] * w00 + src[p10 + 2] * w10 + src[p01 + 2] * w01 + src[p11 + 2] * w11;
        }
      }
      const o = (y * W + x) * 3;
      out[o] = out[o] * (1 - a) + (r / 4) * a;
      out[o + 1] = out[o + 1] * (1 - a) + (g / 4) * a;
      out[o + 2] = out[o + 2] * (1 - a) + (b / 4) * a;
    }
  }
}

export interface TemplateAssets {
  base: Buffer;
  mattes: Buffer[];
}

/**
 * Builds a finished mockup: the device frame, lighting and shadows come from the template; every
 * screen is a real screenshot placed with a perspective transform and the screen's own mask.
 */
export async function composeMockup(templateId: string, slots: SlotInput[], opts: ComposeOptions = {}): Promise<Buffer> {
  const tpl = getTemplate(templateId);
  if (!tpl) throw new Error('unknown template');
  return composeWith(tpl, rawAssets(templateId), slots, opts);
}

/** Same, for a template that is not built in (the ones users make from their own photos). */
export async function composeWith(tpl: StudioTemplate, assets: TemplateAssets, slots: SlotInput[], opts: ComposeOptions = {}): Promise<Buffer> {
  const scale = Math.min(5, Math.max(0.5, opts.scale ?? 3));
  const W = Math.round(tpl.width * scale);
  const H = Math.round(tpl.height * scale);

  let base = assets.base;
  if (tpl.plate) {
    const color = isHex(opts.background) ? opts.background : slots[0] ? await plateColor(slots[0].image) : '#e4e5ea';
    const frame = await sharp(assets.base).resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
    base = await sharp(Buffer.from(plateSvg(W, H, color, tpl.plate))).composite([{ input: frame }]).png().toBuffer();
  }
  if (tpl.backdrop) {
    const frame = await sharp(assets.base).resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
    base = await sharp(await backdropImage(W, H, opts.backdrop)).composite([{ input: frame }]).png().toBuffer();
  }
  const { data } = await raw3(base, W, H, scale > 1.2 && !tpl.backdrop);
  const out = new Uint8ClampedArray(data);

  for (let i = 0; i < tpl.screens.length; i++) {
    const screen = tpl.screens[i];
    const slot = slots.find((s) => s.screenId === screen.id);
    if (!slot) throw new Error(`missing screenshot for ${screen.id}`);
    await paintScreen(out, W, H, scale, screen, assets.mattes[i], slot.image, slot.crop);
  }

  const img = sharp(Buffer.from(out.buffer, out.byteOffset, out.byteLength), { raw: { width: W, height: H, channels: 3 } });
  const format = opts.format ?? 'png';
  if (format === 'webp') return img.webp({ quality: opts.quality ?? 94, effort: 4, smartSubsample: false }).toBuffer();
  if (format === 'jpeg') return img.jpeg({ quality: opts.quality ?? 94, mozjpeg: true }).toBuffer();
  return img.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
}
