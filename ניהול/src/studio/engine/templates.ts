import { HAND_TEMPLATES } from '../assets/hand.generated';
import { STUDIO_TEMPLATES } from '../assets/studio.generated';
import { RAW_TEMPLATES, type RawTemplate } from '../assets/templates.generated';
import type { PlateKind } from './plate';
import type { Pt } from './homography';

export type DeviceKind = 'laptop' | 'phone';

export interface TemplateScreen {
  id: string;
  kind: DeviceKind;
  /** Four perspective corners (TL, TR, BR, BL) in template pixels, measured from the visible screen edges. */
  quad: [Pt, Pt, Pt, Pt];
  /** Width ÷ height of the real device screen: the content is fitted to this, then projected onto the quad. */
  aspect: number;
}

export interface StudioTemplate {
  id: string;
  name: string;
  width: number;
  height: number;
  screens: TemplateScreen[];
  /** the frame is cut out on a transparent background, so the colour behind it is chosen per mockup */
  plate?: PlateKind;
}

/** MacBook screen 16:10 · iPhone screen 390×844. */
export const SCREEN_ASPECT: Record<DeviceKind, number> = { laptop: 1.6, phone: 390 / 844 };

const RAW: (RawTemplate & { plate?: PlateKind })[] = [...STUDIO_TEMPLATES, ...RAW_TEMPLATES, ...HAND_TEMPLATES.map((t) => ({ ...t, plate: 'soft' as const }))];

export const TEMPLATES: StudioTemplate[] = RAW.map((t) => ({
  id: t.id,
  name: t.name,
  width: t.width,
  height: t.height,
  ...(t.plate ? { plate: t.plate } : {}),
  screens: t.screens.map((s) => ({
    id: s.id,
    kind: s.kind,
    quad: s.quad.map((p) => [p[0] ?? 0, p[1] ?? 0]) as unknown as TemplateScreen['quad'],
    aspect: SCREEN_ASPECT[s.kind],
  })),
}));

export function getTemplate(id: string): StudioTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

export function rawAssets(id: string) {
  const t = RAW.find((x) => x.id === id);
  if (!t) throw new Error('unknown template');
  return { base: Buffer.from(t.base, 'base64'), mattes: t.mattes.map((m) => Buffer.from(m, 'base64')) };
}
