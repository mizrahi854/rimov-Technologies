import type { Font } from './types';

const WEIGHTS: [RegExp, number][] = [
  [/thin|hairline/i, 100], [/(extra|ultra)[ _-]?light/i, 200], [/light/i, 300], [/medium/i, 500], [/(semi|demi)[ _-]?bold/i, 600],
  [/(extra|ultra)[ _-]?bold/i, 800], [/black|heavy/i, 900], [/bold/i, 700],
];
const WORDS = /[ _-]*(\[[^\]]*\]|variable|vf|italic|oblique|regular|book|thin|hairline|(extra|ultra|semi|demi)?[ _-]?(light|bold)|medium|black|heavy|[1-9]00|webfont)(?=$|[ _.-]|\[)/gi;

/** A first guess from the file name; the owner can correct every field. */
export function guessFont(fileName: string) {
  const base = fileName.replace(/\.[^.]+$/, '');
  const number = /(?:^|[ _-])([1-9]00)(?=$|[ _-])/.exec(base)?.[1];
  return {
    family: (base.replace(WORDS, '').replace(/[_-]+/g, ' ').trim() || base).slice(0, 80),
    weight: number ? Number(number) : WEIGHTS.find(([re]) => re.test(base))?.[1] ?? 400,
    italic: /italic|oblique/i.test(base),
    variable: /variable|\[[^\]]*wght|[ _-]vf($|[ _-])/i.test(base),
  };
}

/** Faces of one family together, lightest first, upright before italic. */
export function families(fonts: Font[]) {
  const map = new Map<string, Font[]>();
  for (const f of fonts) map.set(f.family.toLowerCase(), [...(map.get(f.family.toLowerCase()) ?? []), f]);
  return [...map.values()].map((faces) => faces.sort((a, b) => Number(a.italic) - Number(b.italic) || a.weight - b.weight))
    .sort((a, b) => a[0]!.family.localeCompare(b[0]!.family, 'he'));
}

/** The face that shows a chosen weight: a variable one, or the nearest, upright first. */
export function faceFor(faces: Font[], weight: number) {
  return faces.find((f) => f.variable && !f.italic) ?? [...faces].sort((a, b) => Number(a.italic) - Number(b.italic) || Math.abs(a.weight - weight) - Math.abs(b.weight - weight))[0]!;
}
