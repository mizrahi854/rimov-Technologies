/**
 * How a picture wider than a laptop screen sits on it: its full width is shown and nothing is cut off the sides.
 * The room left over goes first to a strip beside the notch, where a Mac has its menu bar, and the rest below.
 * Zooming in moves smoothly from there to a filled screen. Used by the server still, the video preview and the crop tool.
 */
const NOTCH = 0.045;

/** null = the picture is not wider than the screen, so the ordinary crop applies. Window in fractions of the picture, strip and height in fractions of the screen. */
export function laptopFit(iw: number, ih: number, aspect: number, crop: { x: number; y: number; zoom: number }) {
  if (iw / ih <= aspect * 1.005) return null;
  const w = 1 / crop.zoom;
  const h = Math.min(1, (iw * w) / aspect / ih);
  const height = Math.min(1, (h * ih * aspect) / (iw * w));
  const gap = 1 - height;
  return { x: (1 - w) * crop.x, y: (1 - h) * crop.y, w, h, before: Math.max(Math.min(gap, NOTCH), (gap - 0.1) / 2), height };
}
