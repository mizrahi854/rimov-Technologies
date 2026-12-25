import sharp from 'sharp';

/** soft: lit from the upper left · studio: a seamless backdrop that falls into shade · blinds: a dark room with light through a blind · flat: one even colour · glow: a full colour that is brightest at the left and deepens to the right, with faint rays */
export type PlateKind = 'soft' | 'studio' | 'blinds' | 'flat' | 'glow';

/** The backdrop of a cut-out frame, always built from one colour. */
export function plateSvg(w: number, h: number, color: string, kind: PlateKind = 'soft') {
  const fill = '<rect width="100%" height="100%" ';
  const parts: Record<PlateKind, [string, string]> = {
    soft: [
      '<radialGradient id="l" cx="28%" cy="6%" r="95%"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="d" x1="0" y1="0" x2="1" y2="1"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient>',
      `${fill}fill="url(#l)"/>${fill}fill="url(#d)"/>`,
    ],
    studio: [
      '<linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".3" stop-color="#000" stop-opacity=".02"/><stop offset=".62" stop-color="#000" stop-opacity=".36"/><stop offset="1" stop-color="#000" stop-opacity=".66"/></linearGradient>',
      `${fill}fill="url(#d)"/>`,
    ],
    flat: [
      '<radialGradient id="l" cx="22%" cy="12%" r="100%"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="d" x1="0" y1="0" x2="1" y2="1"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient>',
      `${fill}fill="url(#l)"/>${fill}fill="url(#d)"/>`,
    ],
    glow: [
      `<radialGradient id="l" cx="14%" cy="40%" r="62%"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><radialGradient id="d" cx="14%" cy="36%" r="118%"><stop offset=".22" stop-color="#14181f" stop-opacity="0"/><stop offset=".62" stop-color="#14181f" stop-opacity=".2"/><stop offset="1" stop-color="#14181f" stop-opacity=".42"/></radialGradient><filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${(w * 0.022).toFixed(2)}"/></filter>`,
      `${fill}fill="url(#d)"/>${fill}fill="url(#l)"/><g filter="url(#b)" fill="#fff" fill-opacity=".05">${[-0.32, -0.02, 0.3, 0.62, 1.02].map((y) => `<polygon points="${-w * 0.1},${h * 0.4} ${w * 1.1},${h * y} ${w * 1.1},${h * (y + 0.13)}"/>`).join('')}</g>`,
    ],
    blinds: [
      `<linearGradient id="d" x1="0" y1="0" x2="1" y2=".55"><stop offset="0" stop-color="#050507" stop-opacity=".62"/><stop offset=".55" stop-color="#050507" stop-opacity=".95"/><stop offset="1" stop-color="#050507"/></linearGradient><linearGradient id="f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".55" stop-color="#fff" stop-opacity=".62"/><stop offset="1" stop-color="#fff" stop-opacity=".04"/></linearGradient><linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient><filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${(w * 0.0065).toFixed(2)}"/></filter>`,
      `${fill}fill="url(#d)"/><g filter="url(#b)">${Array.from({ length: 6 }, (_, i) => {
        const y = h * (0.822 + i * 0.043), t = h * (0.015 + i * 0.0022), s = h * 0.07;
        const pts = `${-w * 0.05},${y} ${w * 1.05},${y + s} ${w * 1.05},${y + s + t * 0.8} ${-w * 0.05},${y + t}`;
        return `<polygon points="${pts}" fill="url(#g)"/><polygon points="${pts}" fill="url(#f)"/>`;
      }).join('')}</g>`,
    ],
  };
  const [defs, body] = parts[kind];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${defs}</defs>${fill}fill="${color}"/>${body}</svg>`;
}

/** The brand colour of a screenshot: the strongest hue on it, or its own grey when the page has no colour. */
export async function plateColor(image: Buffer): Promise<string> {
  const { data } = await sharp(image).removeAlpha().toColourspace('srgb').resize(128, 128, { fit: 'fill', kernel: 'nearest' }).raw().toBuffer({ resolveWithObject: true });
  const bins = Array.from({ length: 24 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  let grey = 0;
  let total = 0;
  for (let i = 0; i + 2 < data.length; i += 3) {
    const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    grey += (r + g + b) / 3;
    total++;
    if (d < 36 || max < 60) continue;
    const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const bin = bins[Math.min(23, Math.floor(h * 4))]!;
    const w = (d / max) * (d / 255);
    bin.w += w; bin.r += r * w; bin.g += g * w; bin.b += b * w;
  }
  const best = bins.reduce((a, b) => (b.w > a.w ? b : a));
  const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
  if (best.w < total * 0.004) return grey / total < 110 ? '#2b2d33' : '#dfe0e6';
  // lifted to a clear, even brightness, so a dark or dull picture still gives a clean plate
  const c = [best.r / best.w, best.g / best.w, best.b / best.w];
  const k = 226 / Math.max(...c);
  const soft = (v: number) => v * k * 0.9 + 255 * 0.1; // a little air, so a pure colour never turns harsh
  return hex(soft(c[0]!), soft(c[1]!), soft(c[2]!));
}
