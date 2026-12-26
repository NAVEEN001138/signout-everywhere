import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const css = await readFile(join(import.meta.dirname, '..', 'site', 'style.css'), 'utf8');

/** Reads the colour variables of the first and second `:root` block: light, then dark. */
function readTheme(index: number): Record<string, string> {
  const block = css.split(':root {')[index + 1]?.split('}')[0] ?? '';
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((match) => [match[1], match[2]]),
  );
}

/** Relative luminance as WCAG 2 defines it. */
function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const PAIRS: readonly [string, string][] = [
  ['ink', 'page'],
  ['ink', 'card'],
  ['ink', 'care'],
  ['soft', 'page'],
  ['soft', 'card'],
  ['accent', 'page'],
  ['accent', 'card'],
  ['accent', 'care'],
  ['accent-ink', 'accent'],
  ['warn', 'card'],
  ['warn', 'warn-page'],
];

describe('colour contrast', () => {
  for (const [index, theme] of ['light', 'dark'].entries()) {
    it(`reaches 4.5 to 1 for all text in the ${theme} theme`, () => {
      const colours = readTheme(index);
      for (const [text, background] of PAIRS) {
        const [a, b] = [colours[text], colours[background]];
        assert.ok(a && b, `${text} or ${background} is missing`);
        const ratio = contrast(a, b);
        assert.ok(ratio >= 4.5, `${text} on ${background} is only ${ratio.toFixed(2)}`);
      }
    });
  }
});
