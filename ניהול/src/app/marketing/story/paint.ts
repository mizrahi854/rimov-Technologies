import { cover, filled, layout, ORANGE, PHONE, placed, STORY, TONES, type Box, type Layout, type Measure, type Rect, type Story } from '@/lib/story';

/** Draws one moment of the story. The preview and the saved film use the same painter, so what is seen is what is saved. */
export interface Picture { image: CanvasImageSource; w: number; h: number }
export interface Assets { font: string; phone: ImageBitmap; screen: ImageBitmap }
type Ctx = CanvasRenderingContext2D;

const canvasOf = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const out = (x: number) => 1 - (1 - x) ** 4;

export async function loadAssets(font: string, phone: string, screen: string): Promise<Assets> {
  const image = async (src: string) => { const r = await fetch(src); if (!r.ok) throw new Error('assets'); return createImageBitmap(await r.blob()); };
  const [p, s, faces] = await Promise.all([image(phone), image(screen), document.fonts.load(`47px ${font}`, 'אבג')]);
  if (!faces.length) throw new Error('assets');
  return { font, phone: p, screen: s };
}

export function createPainter(assets: Assets) {
  const ruler = canvasOf(1, 1).getContext('2d')!;
  const widths = new Map<string, number>();
  const measure: Measure = (text, size) => {
    const key = `${size}|${text}`;
    let w = widths.get(key);
    if (w === undefined) {
      if (widths.size > 2000) widths.clear();
      ruler.font = `${size}px ${assets.font}`; ruler.direction = 'rtl';
      widths.set(key, w = ruler.measureText(text).width);
    }
    return w;
  };

  // where the orange words sit inside the line: asked of the browser, so mixed Hebrew and English come out right
  const spots = new Map<string, Rect[]>();
  const marks = (b: Box) => {
    const key = `${b.size}|${b.text}|${b.mark.join()}`;
    let got = spots.get(key);
    if (!got) {
      if (spots.size > 500) spots.clear();
      const el = document.createElement('div');
      el.style.cssText = `position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;white-space:pre;direction:rtl;width:max-content;line-height:1;letter-spacing:0;font:400 ${b.size}px ${assets.font}`;
      el.textContent = b.text;
      document.body.append(el);
      const base = el.getBoundingClientRect(), k = measure(b.text, b.size) / (base.width || 1);
      got = b.mark.flatMap(([from, to]) => {
        const r = document.createRange();
        r.setStart(el.firstChild!, from); r.setEnd(el.firstChild!, Math.min(to, b.text.length));
        return [...r.getClientRects()].map((c) => ({ x: (c.left - base.left) * k, y: 0, w: c.width * k, h: 0 }));
      });
      el.remove();
      spots.set(key, got);
    }
    return got;
  };

  const box = (g: Ctx, b: Box, show: number) => {
    if (show <= 0) return;
    const tone = TONES[b.tone];
    g.save();
    if (show < 1) {
      const k = 0.96 + 0.04 * show, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      g.globalAlpha = clamp(show * 1.4);
      g.translate(cx, cy + (1 - show) * 22); g.scale(k, k); g.translate(-cx, -cy);
    }
    g.fillStyle = tone.bg;
    g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, b.r); g.fill();
    g.font = `${b.size}px ${assets.font}`; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const m = g.measureText(b.text), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
    const y = b.y + b.pad + (b.size - up - down) / 2 + up, x = b.x + b.w / 2;
    g.fillStyle = tone.ink;
    g.fillText(b.text, x, y);
    if (b.mark.length && b.tone !== 'orange') {
      const left = x - measure(b.text, b.size) / 2;
      g.beginPath();
      for (const r of marks(b)) g.rect(left + r.x, b.y, r.w, b.h);
      g.clip();
      // the box again underneath, so no edge of the first colour shows through
      g.fillStyle = tone.bg; g.fillRect(b.x + b.r, b.y, b.w - b.r * 2, b.h);
      g.fillStyle = ORANGE; g.fillText(b.text, x, y);
    }
    g.restore();
  };

  // canvas filters are missing in Safari: a small copy laid over itself a few times is a smooth, cheap blur
  const small = [canvasOf(135, 240), canvasOf(135, 240)].map((c) => c.getContext('2d')!);
  const blurred = (p: Picture) => {
    const [a, b] = small as [Ctx, Ctx], { width: w, height: h } = a.canvas, c = cover(p.w, p.h, w, h);
    a.globalAlpha = 1; a.imageSmoothingQuality = 'high';
    a.drawImage(p.image, c.x, c.y, c.w, c.h, 0, 0, w, h);
    let from = a, to = b;
    for (const d of [1, 2, 3]) {
      [[-d, -d], [d, -d], [-d, d], [d, d]].forEach(([x, y], i) => {
        to.globalAlpha = 1 / (i + 1);
        to.drawImage(from.canvas, x! - 4, y! - 4, w + 8, h + 8);
      });
      [from, to] = [to, from];
    }
    return from.canvas;
  };

  // the space a moved picture leaves: its own edge colours carry on, softly
  const wide = canvasOf(135, 240).getContext('2d')!;
  const beyond = (p: Picture, r: Rect) => {
    const { width: w, height: h } = wide.canvas, k = w / STORY.w;
    const x0 = Math.ceil(Math.max(0, r.x * k)), x1 = Math.floor(Math.min(w, (r.x + r.w) * k)), y0 = Math.ceil(Math.max(0, r.y * k)), y1 = Math.floor(Math.min(h, (r.y + r.h) * k));
    wide.imageSmoothingEnabled = true; wide.imageSmoothingQuality = 'high';
    wide.fillStyle = '#000'; wide.fillRect(0, 0, w, h);
    const px = p.w / r.w / k, py = p.h / r.h / k;
    wide.drawImage(p.image, (x0 - r.x * k) * px, (y0 - r.y * k) * py, (x1 - x0) * px, (y1 - y0) * py, x0, y0, x1 - x0, y1 - y0);
    const c = wide.canvas;
    // no smoothing here: it would mix in the black that lies beyond the picture
    wide.imageSmoothingEnabled = false;
    if (y0 > 0) wide.drawImage(c, x0, y0, x1 - x0, 1, x0, 0, x1 - x0, y0);
    if (y1 < h) wide.drawImage(c, x0, y1 - 1, x1 - x0, 1, x0, y1, x1 - x0, h - y1);
    if (x0 > 0) wide.drawImage(c, x0, 0, 1, h, 0, 0, x0, h);
    if (x1 < w) wide.drawImage(c, x1 - 1, 0, 1, h, x1, 0, w - x1, h);
    return blurred({ image: c, w, h });
  };

  const glass = canvasOf(PHONE.w * 2, PHONE.h * 2).getContext('2d')!;

  const media = (g: Ctx, s: Story, at: Layout, p: Picture | null) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, STORY.w, STORY.h);
    if (s.template === 'full') {
      if (!p) { g.fillStyle = '#141216'; g.fillRect(0, 0, STORY.w, STORY.h); return; }
      const r = placed(filled(p.w / p.h), s.view);
      if (s.backdrop === 'video' && (r.x > 0.5 || r.y > 0.5 || r.x + r.w < STORY.w - 0.5 || r.y + r.h < STORY.h - 0.5)) g.drawImage(beyond(p, r), 0, 0, STORY.w, STORY.h);
      g.drawImage(p.image, r.x, r.y, r.w, r.h);
      return;
    }
    if (p && s.backdrop === 'video') {
      g.drawImage(blurred(p), 0, 0, STORY.w, STORY.h);
      g.fillStyle = 'rgba(0,0,0,.76)'; g.fillRect(0, 0, STORY.w, STORY.h);
    }
    const { x, y, w, h } = at.media;
    if (s.template === 'wide') {
      g.save();
      g.beginPath(); g.roundRect(x, y, w, h, 24); g.clip();
      if (p) { const c = cover(p.w, p.h, w, h); g.drawImage(p.image, c.x, c.y, c.w, c.h, x, y, w, h); }
      else { g.fillStyle = '#242127'; g.fillRect(x, y, w, h); }
      g.restore();
      return;
    }
    g.drawImage(assets.phone, x, y, w, h);
    const k = 2, sc = PHONE.screen;
    glass.globalCompositeOperation = 'source-over';
    glass.clearRect(0, 0, glass.canvas.width, glass.canvas.height);
    if (p) {
      const c = cover(p.w, p.h, sc.w, sc.h);
      glass.imageSmoothingQuality = 'high';
      glass.drawImage(p.image, c.x, c.y, c.w, c.h, sc.x * k, sc.y * k, sc.w * k, sc.h * k);
    } else { glass.fillStyle = '#242127'; glass.fillRect(sc.x * k, sc.y * k, sc.w * k, sc.h * k); }
    glass.globalCompositeOperation = 'destination-in';
    glass.drawImage(assets.screen, 0, 0, glass.canvas.width, glass.canvas.height);
    g.drawImage(glass.canvas, x, y, w, h);
  };

  return {
    layout: (s: Story, ratio: number) => layout(s, ratio, measure),
    /** `t` = seconds from the start; the boxes come in one after another during the first second. */
    paint(g: Ctx, s: Story, at: Layout, p: Picture | null, t: number) {
      g.save();
      g.scale(g.canvas.width / STORY.w, g.canvas.height / STORY.h);
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      media(g, s, at, p);
      at.boxes.forEach((b, i) => box(g, b, s.enter ? out(clamp((t - 0.05 - i * 0.09) / 0.45)) : 1));
      g.restore();
    },
  };
}
export type Painter = ReturnType<typeof createPainter>;
