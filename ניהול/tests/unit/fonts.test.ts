import { expect, it } from 'vitest';
import { faceFor, families, guessFont } from '@/lib/crm/fonts';
import type { Font } from '@/lib/crm/types';

it('reads family, weight and style from a file name', () => {
  expect(guessFont('Heebo-SemiBold.woff2')).toEqual({ family: 'Heebo', weight: 600, italic: false, variable: false });
  expect(guessFont('Assistant_800.ttf')).toMatchObject({ family: 'Assistant', weight: 800 });
  expect(guessFont('Rubik-Italic-VariableFont_wght.ttf')).toMatchObject({ italic: true, variable: true });
  expect(guessFont('ReisingerMichal-Regular.otf')).toMatchObject({ family: 'ReisingerMichal', weight: 400 });
  expect(guessFont('Bold.ttf').family).toBe('Bold');
});

it('groups faces and picks the nearest weight', () => {
  const f = (family: string, weight: number, italic = false) => ({ family, weight, italic, variable: false }) as Font;
  const list = families([f('B', 400), f('a', 700), f('A', 300), f('A', 300, true)]);
  expect(list.map((x) => x.map((y) => [y.weight, y.italic]))).toEqual([[[300, false], [700, false], [300, true]], [[400, false]]]);
  expect(faceFor(list[0]!, 800).weight).toBe(700);
});
