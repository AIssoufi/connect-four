import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import {
  beforeAll, describe, expect, it,
} from 'vitest';

/** The contrast that WCAG 1.4.11 asks for the graphics needed to understand the page. */
const MIN_GRAPHIC_CONTRAST = 3;

/** The precision, in decimal places, of the ratios that `tokens.css` writes in its comments. */
const WRITTEN_RATIO_DIGITS = 1;

/** The surfaces on which the dashed circles of the column strip show. */
const STRIP_SURFACES = [
  '--color-bg',
  '--color-surface',
  '--color-surface-inset',
  '--color-surface-dialog',
];

/** The color of the board graphics: the dashed circles and the rim of the holes. */
const BOARD_LINE_VAR = 'var(--color-board-line)';

/**
 * Reads a stylesheet of `public/`: Vitest leaves out the CSS that a test imports.
 * @param {string} fileName - The name of the file, such as `tokens.css`.
 * @returns {CSSRule[]} The rules of the stylesheet, as jsdom parses them.
 */
const readRules = (fileName) => {
  const { document } = new JSDOM().window;
  const styleElem = document.createElement('style');
  styleElem.textContent = readFileSync(new URL(`./${fileName}`, import.meta.url), 'utf8');
  document.head.append(styleElem);
  return Array.from(styleElem.sheet.cssRules);
};

/**
 * Parses a color of `tokens.css`: `#RRGGBB`, or `rgba()` with an alpha.
 * @param {string} value - The color, such as `#FF4D6D` or `rgba(0, 0, 0, 0.55)`.
 * @returns {{ channels: number[], alpha: number }} The red, green and blue from 0 to 255, and the
 *   alpha from 0 to 1.
 * @throws {Error} When the color has another form, so that a test does not pass on a wrong value.
 */
const parseColor = (value) => {
  const text = String(value ?? '').trim();
  const hexMatch = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(text);
  if (hexMatch) {
    return { channels: hexMatch.slice(1).map((pair) => parseInt(pair, 16)), alpha: 1 };
  }
  const rgbaMatch = /^rgba?\(([^)]+)\)$/i.exec(text);
  const parts = rgbaMatch?.[1].split(',').map(Number) ?? [];
  const hasValidParts = [3, 4].includes(parts.length) && parts.every(Number.isFinite);
  if (!hasValidParts) throw new Error(`Unknown color: "${text}"`);
  const [red, green, blue, alpha = 1] = parts;
  return { channels: [red, green, blue], alpha };
};

/**
 * Paints a color, maybe translucent, over an opaque one.
 * @param {object} params
 * @param {string} params.top - The color painted over, such as a marker.
 * @param {string} params.bottom - The opaque color below, such as a token.
 * @returns {number[]} The red, green and blue of the result, from 0 to 255.
 */
const paintOver = ({ top, bottom }) => {
  const { channels: topChannels, alpha } = parseColor(top);
  const { channels: bottomChannels } = parseColor(bottom);
  return topChannels.map((channel, index) => channel * alpha + bottomChannels[index] * (1 - alpha));
};

/**
 * Computes the relative luminance of WCAG.
 * @param {number[]} channels - The red, green and blue, from 0 to 255.
 * @returns {number} The luminance, from 0 for black to 1 for white.
 */
const getLuminance = (channels) => {
  const [red, green, blue] = channels.map((channel) => {
    const share = channel / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/**
 * Computes the contrast ratio of WCAG between two opaque colors.
 * @param {object} params
 * @param {number[]} params.first - The red, green and blue of a color.
 * @param {number[]} params.second - The red, green and blue of the other color.
 * @returns {number} The ratio, from 1 to 21.
 */
const getContrastRatio = ({ first, second }) => {
  const [lighter, darker] = [getLuminance(first), getLuminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
};

/** The custom properties of `tokens.css`, by name. */
let tokens = {};

/**
 * Reads the contrast ratio between two tokens of `tokens.css`, the first painted over the second.
 * @param {object} params
 * @param {string} params.top - The name of the color painted over, such as `--token-marker`.
 * @param {string} params.bottom - The name of the opaque color below, such as `--color-red`.
 * @returns {number} The ratio, from 1 to 21.
 */
const getTokenRatio = ({ top, bottom }) => getContrastRatio({
  first: paintOver({ top: tokens[top], bottom: tokens[bottom] }),
  second: parseColor(tokens[bottom]).channels,
});

/**
 * Finds the text of the rule of a stylesheet that has a selector.
 * @param {object} params
 * @param {CSSRule[]} params.rules - The rules of the stylesheet.
 * @param {string} params.selector - The selector, such as `.cell`.
 * @returns {string} The text of the rule, empty when no rule has the selector.
 */
const getRuleText = ({ rules, selector }) => rules
  .find((rule) => rule.selectorText === selector)?.cssText ?? '';

beforeAll(() => {
  const rootRule = readRules('tokens.css').find((rule) => rule.selectorText === ':root');
  const { style } = rootRule;
  tokens = Object.fromEntries(Array.from(style)
    .filter((name) => name.startsWith('--'))
    .map((name) => [name, style.getPropertyValue(name).trim()]));
});

describe('the contrast helpers', () => {
  it('gives 21:1 to white on black, and 1:1 to a color on itself', () => {
    expect(getContrastRatio({ first: [255, 255, 255], second: [0, 0, 0] })).toBeCloseTo(21, 5);
    expect(getContrastRatio({ first: [94, 106, 153], second: [94, 106, 153] })).toBe(1);
  });

  it('finds the ratios that tokens.css writes for its texts', () => {
    const textRatio = getTokenRatio({ top: '--color-text', bottom: '--color-bg' });
    const mutedRatio = getTokenRatio({ top: '--color-text-muted', bottom: '--color-bg' });
    expect(textRatio.toFixed(WRITTEN_RATIO_DIGITS)).toBe('16.3');
    expect(mutedRatio.toFixed(WRITTEN_RATIO_DIGITS)).toBe('6.3');
  });

  it('paints a translucent color over an opaque one', () => {
    expect(paintOver({ top: 'rgba(0, 0, 0, 0.5)', bottom: '#FFFFFF' }))
      .toEqual([127.5, 127.5, 127.5]);
    expect(paintOver({ top: 'rgb(0, 0, 0)', bottom: '#FFFFFF' })).toEqual([0, 0, 0]);
  });

  it('refuses a color it cannot read', () => {
    ['', 'red', '#FFF', 'rgba(0, 0)', 'rgba(a, b, c, d)', undefined].forEach((value) => {
      expect(() => parseColor(value)).toThrow('Unknown color');
    });
  });
});

describe('the contrast of the board graphics', () => {
  it.each(STRIP_SURFACES)('shows the dashed circles of the strip at 3:1 on %s', (surface) => {
    expect(getTokenRatio({ top: '--color-board-line', bottom: surface }))
      .toBeGreaterThanOrEqual(MIN_GRAPHIC_CONTRAST);
  });

  it('shows the rim of the holes at 3:1 on the board', () => {
    expect(getTokenRatio({ top: '--color-board-line', bottom: '--color-board' }))
      .toBeGreaterThanOrEqual(MIN_GRAPHIC_CONTRAST);
  });

  it('shows the dot of a red token at 3:1 on the red', () => {
    expect(getTokenRatio({ top: '--token-marker', bottom: '--color-red' }))
      .toBeGreaterThanOrEqual(MIN_GRAPHIC_CONTRAST);
  });

  it('shows the ring of a yellow token at 3:1 on the yellow', () => {
    expect(getTokenRatio({ top: '--token-marker-ring', bottom: '--color-yellow' }))
      .toBeGreaterThanOrEqual(MIN_GRAPHIC_CONTRAST);
  });

  it('draws the dashed circles and the rim of the holes with that color', () => {
    const styleRules = readRules('style.css');
    const homeRules = readRules('home.css');
    expect(getRuleText({ rules: styleRules, selector: '.column-button:not(.is-aimed) .token' }))
      .toContain(BOARD_LINE_VAR);
    expect(getRuleText({ rules: styleRules, selector: '.cell' })).toContain(BOARD_LINE_VAR);
    expect(getRuleText({ rules: homeRules, selector: '.board-preview-slot' }))
      .toContain(BOARD_LINE_VAR);
  });
});
