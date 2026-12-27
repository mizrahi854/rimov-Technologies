import { cover, PHONE, SLIDE, STORY, type Template } from '@/lib/story';
import type { Picture } from './paint';

/** Opens chosen photos the right way up, and no larger than a story needs, so a phone does not run out of memory. */
export async function openPhotos(files: File[]): Promise<Picture[]> {
  const out: Picture[] = [];
  for (const file of files) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const k = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d', { alpha: false })!;
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      out.push({ image: c, w: c.width, h: c.height });
    } finally { URL.revokeObjectURL(url); }
  }
  return out;
}

/** The picture at a moment: one photo as it is, several photos one after another with a soft change between them. */
export function createShow(photos: Picture[], template: Template): (t: number) => Picture {
  const first = photos[0]!;
  if (photos.length === 1) return () => first;
  const shape = template === 'full' ? STORY.w / STORY.h : template === 'phone' ? PHONE.screen.w / PHONE.screen.h : first.w / first.h;
  const c = document.createElement('canvas');
  c.width = shape > 1 ? 1280 : 1080; c.height = Math.round(c.width / shape);
  const g = c.getContext('2d', { alpha: false })!;
  g.imageSmoothingQuality = 'high';
  let shown = '';
  const draw = (p: Picture, alpha: number) => {
    const r = cover(p.w, p.h, c.width, c.height);
    g.globalAlpha = alpha;
    g.drawImage(p.image, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  };
  return (t) => {
    const i = Math.min(photos.length - 1, Math.max(0, Math.floor(t / SLIDE.seconds))), into = t - i * SLIDE.seconds;
    const x = i === 0 ? 1 : Math.min(1, into / SLIDE.fade), key = `${i}|${x}`;
    if (key !== shown) {
      shown = key;
      if (x < 1) draw(photos[i - 1]!, 1);
      draw(photos[i]!, x * x * (3 - 2 * x));
    }
    return { image: c, w: c.width, h: c.height };
  };
}
