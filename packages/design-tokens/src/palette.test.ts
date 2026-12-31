import { describe, expect, it } from 'vitest';

import {
  fontFamily,
  fontSize,
  fontWeight,
  lineHeight,
  palette,
  radius,
  space,
  zIndex,
  type ColorToken,
} from './index.ts';

function keysOf<T extends Record<string, unknown>>(record: T): Array<keyof T> {
  return Object.keys(record).toSorted() as Array<keyof T>;
}

function hex(color: string) {
  return [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16));
}

function luminance(rgb: number[]) {
  return rgb.reduce((sum, channel, i) => {
    const c = channel / 255;
    const linear = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][i]!;
  }, 0);
}

function contrast(text: string, background: string) {
  const bg = hex(background);
  const fg = text.startsWith('rgba(')
    ? text.slice(5, -1).split(',').map(Number)
    : hex(text);
  const alpha = fg[3] ?? 1;
  const a = luminance(bg.map((c, i) => fg[i]! * alpha + c * (1 - alpha)));
  const b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe('palette', () => {
  it('keeps actions, game badges and secondary text at 4.5:1 in both themes', () => {
    for (const colors of Object.values(palette)) {
      for (const [text, fill] of [
        ['accentText', 'accent'],
        ['accentText', 'accentHover'],
        ['accent', 'surface'],
        ['frozenFg', 'frozenBg'],
        ['dangerText', 'danger'],
        ['textOnDark', 'slateSoft'],
      ] as const) {
        expect(
          contrast(colors[text], colors[fill]),
          `${colors.scheme} ${text} on ${fill}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
      for (const text of ['textMuted', 'textFaint'] as const) {
        for (const surface of [
          'bg',
          'surface',
          'surfaceSunken',
          'surfaceRaised',
        ] as const) {
          expect(
            contrast(colors[text], colors[surface]),
            `${colors.scheme} ${text} on ${surface}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('keeps light and dark palettes in key parity', () => {
    const lightKeys = keysOf(palette.light);
    const darkKeys = keysOf(palette.dark);

    expect(darkKeys).toEqual(lightKeys);

    const compileTimeColorToken: ColorToken = lightKeys[0];
    expect(palette.light[compileTimeColorToken]).toBeDefined();
    expect(palette.dark[compileTimeColorToken]).toBeDefined();
  });

  it('gives each team a different chip color, the same in both themes', () => {
    const { chipBlue, chipGreen, chipRed } = palette.light;
    expect(new Set([chipBlue, chipGreen, chipRed]).size).toBe(3);
    expect(palette.dark).toMatchObject({ chipBlue, chipGreen, chipRed });
  });

  it('keeps labels readable on the shared felt surfaces', () => {
    for (const colors of Object.values(palette)) {
      for (const [text, fill] of [
        ['textOnDark', 'felt'],
        ['textOnDark', 'slate'],
        ['feltMuted', 'felt'],
        ['feltMuted', 'slate'],
        ['gold', 'felt'],
        ['gold', 'slate'],
        ['feltDark', 'gold'],
        ['feltDark', 'goldHover'],
        ['savedFg', 'savedBg'],
        ['boardInk', 'boardPaper'],
        ['boardRed', 'boardPaper'],
        ['boardInk', 'boardGold'],
        ['boardGold', 'boardFelt'],
        ['danger', 'surface'],
        ['danger', 'bg'],
        ['danger', 'surfaceSunken'],
        ['danger', 'surfaceRaised'],
      ] as const) {
        expect(
          contrast(colors[text], colors[fill]),
          `${colors.scheme} ${text} on ${fill}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('dimensions', () => {
  it('exports the expected token groups', () => {
    expect(keysOf(space)).toEqual([
      'huge',
      'lg',
      'md',
      'none',
      'sm',
      'xl',
      'xs',
      'xxl',
      'xxs',
      'xxxl',
    ]);
    expect(keysOf(radius)).toEqual(['lg', 'md', 'pill', 'round', 'sm', 'xl']);
    expect(keysOf(fontSize)).toEqual(['lg', 'md', 'sm', 'xl', 'xs', 'xxl']);
    expect(keysOf(fontWeight)).toEqual([
      'black',
      'bold',
      'medium',
      'regular',
      'semibold',
    ]);
    expect(keysOf(lineHeight)).toEqual(['normal', 'snug', 'tight']);
    expect(keysOf(zIndex)).toEqual([
      'base',
      'overlay',
      'raised',
      'sticky',
      'toast',
    ]);
    expect(keysOf(fontFamily)).toEqual(['display', 'mono', 'sans']);
  });
});
