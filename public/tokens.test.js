import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import {
  beforeAll, describe, expect, it,
} from 'vitest';

/**
 * The prefixes of the tokens that the code owns, which `tokens.json` does not hold: the geometry
 * of the board, the width of the page and the motion. See
 * `docs/decisions/0021-take-every-value-of-the-look-from-the-design-tokens.md`.
 */
const CODE_OWNED_PREFIXES = [
  '--board-',
  '--cell-',
  '--strip-',
  '--column-band-',
  '--page-max-width',
  '--motion-',
  '--ease-',
];

/** The keys of `tokens.json` that describe the file rather than hold tokens. */
const FILE_KEYS = ['name', 'version'];

/** The family of `tokens.json` whose `families` become the `--font-*` tokens. */
const TYPE_FAMILY = 'type';

/** The prefix that a font family of `tokens.json` takes in `tokens.css`. */
const FONT_PREFIX = '--font-';

/**
 * Writes a value as the test compares it: without spaces nor quotes, and in lower case, so that
 * `rgba(0,0,0,0.5)` matches `rgba(0, 0, 0, 0.5)`, `"Space Grotesk"` matches `'Space Grotesk'` and
 * `#0A0E1A` matches `#0a0e1a`.
 * @param {unknown} value - The value of a token, such as `#0A0E1A`.
 * @returns {string} The value to compare, empty when there is none.
 */
const normalizeValue = (value) => String(value ?? '').replace(/[\s'"]/g, '').toLowerCase();

/**
 * Reads the value of a token of `tokens.json`: a string, or one value a theme, of which the
 * first theme of its family counts.
 * @param {object} params
 * @param {unknown} params.value - The value, such as `#0A0E1A` or `{ "dark": "#0A0E1A" }`.
 * @param {string} [params.firstTheme] - The id of the first theme of the family, if it has any.
 * @returns {string} The value, empty when the token has none.
 */
const readTokenValue = ({ value, firstTheme }) => {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  const isThemed = value !== null && typeof value === 'object';
  return isThemed && firstTheme ? String(value[firstTheme] ?? '') : '';
};

/**
 * Lists the custom properties that `tokens.json` asks `tokens.css` to declare: `--<name>` for each
 * token of a family, and `--font-<key>` for each font family of `type`.
 * @param {unknown} designTokens - The content of `tokens.json`.
 * @returns {Map<string, string>} The value of each token, by the name of its custom property.
 */
const listExpectedTokens = (designTokens) => {
  const expected = new Map();
  const isObject = designTokens !== null && typeof designTokens === 'object';
  if (!isObject) return expected;
  Object.entries(designTokens).forEach(([family, content]) => {
    if (FILE_KEYS.includes(family)) return;
    if (family === TYPE_FAMILY) {
      Object.entries(content?.families ?? {}).forEach(([key, value]) => {
        expected.set(`${FONT_PREFIX}${key}`, readTokenValue({ value }));
      });
      return;
    }
    const firstTheme = content?.themes?.[0]?.id;
    const tokens = Array.isArray(content?.tokens) ? content.tokens : [];
    tokens.forEach((token) => {
      const { name, value } = token ?? {};
      if (name) expected.set(`--${name}`, readTokenValue({ value, firstTheme }));
    });
  });
  return expected;
};

/**
 * Tells whether a custom property is one of the tokens that the code owns.
 * @param {string} name - The name, such as `--board-full-width`.
 * @returns {boolean} True for a token of the geometry of the board, the page or the motion.
 */
const isCodeOwned = (name) => CODE_OWNED_PREFIXES.some((prefix) => name.startsWith(prefix));

/**
 * Compares the tokens that `tokens.json` asks for with those that `tokens.css` declares.
 * @param {object} params
 * @param {Map<string, string>} params.expected - The tokens of `tokens.json`, by name.
 * @param {Map<string, string>} params.declared - The custom properties of `:root`, by name.
 * @returns {{ missing: string[], different: string[], extra: string[] }} The tokens of
 *   `tokens.json` that `tokens.css` lacks, those it declares with another value, and those it
 *   declares that `tokens.json` does not hold, outside the tokens that the code owns.
 */
const findMismatches = ({ expected, declared }) => ({
  missing: [...expected.keys()].filter((name) => !declared.has(name)),
  different: [...expected]
    .filter(([name, value]) => declared.has(name)
      && normalizeValue(value) !== normalizeValue(declared.get(name)))
    .map(([name]) => name),
  extra: [...declared.keys()].filter((name) => !expected.has(name) && !isCodeOwned(name)),
});

/**
 * Reads the custom properties of the `:root` rule of a style sheet, as the browser parses them.
 * @param {string} css - The text of the style sheet.
 * @returns {Map<string, string>} The value of each custom property, by name, empty without `:root`.
 */
const readRootTokens = (css) => {
  const { document } = new JSDOM().window;
  const styleElem = document.createElement('style');
  styleElem.textContent = css;
  document.head.append(styleElem);
  const rootRule = Array.from(styleElem.sheet.cssRules)
    .find((rule) => rule.selectorText === ':root');
  const style = rootRule?.style;
  if (!style) return new Map();
  return new Map(Array.from(style)
    .filter((name) => name.startsWith('--'))
    .map((name) => [name, style.getPropertyValue(name).trim()]));
};

describe('the helpers of the tokens test', () => {
  it('compares values without spaces, quotes nor case', () => {
    expect(normalizeValue('rgba(255, 77, 109, 0.5)')).toBe(normalizeValue('rgba(255,77,109,0.5)'));
    expect(normalizeValue("'Space Grotesk', Inter")).toBe(normalizeValue('"Space Grotesk", Inter'));
    expect(normalizeValue('#0A0E1A')).toBe('#0a0e1a');
    expect(normalizeValue('#0A0E1A')).not.toBe(normalizeValue('#0A0E1B'));
  });

  it('writes a missing or odd value as text', () => {
    expect(normalizeValue(undefined)).toBe('');
    expect(normalizeValue(null)).toBe('');
    expect(normalizeValue(0.4)).toBe('0.4');
  });

  it('reads a plain value, or the value of the first theme', () => {
    expect(readTokenValue({ value: '4px' })).toBe('4px');
    expect(readTokenValue({ value: 0.4 })).toBe('0.4');
    expect(readTokenValue({ value: { dark: '#0A0E1A', light: '#FFFFFF' }, firstTheme: 'dark' }))
      .toBe('#0A0E1A');
  });

  it('reads no value from a token without one', () => {
    expect(readTokenValue({ value: { light: '#FFFFFF' }, firstTheme: 'dark' })).toBe('');
    expect(readTokenValue({ value: { dark: '#0A0E1A' } })).toBe('');
    expect(readTokenValue({ value: null, firstTheme: 'dark' })).toBe('');
    expect(readTokenValue({})).toBe('');
  });

  it('lists every token of the families, and the font families of type', () => {
    const expected = listExpectedTokens({
      name: 'Game',
      version: 1,
      color: { themes: [{ id: 'dark' }], tokens: [{ name: 'color-bg', value: '#0A0E1A' }] },
      type: { families: { body: 'Inter, sans-serif' }, groups: [{ name: 'Text', styles: [] }] },
      ring: { note: 'Widths.', tokens: [{ name: 'ring-width', value: '4px', usage: 'Rings.' }] },
    });
    expect([...expected]).toEqual([
      ['--color-bg', '#0A0E1A'],
      ['--font-body', 'Inter, sans-serif'],
      ['--ring-width', '4px'],
    ]);
  });

  it('lists nothing from a file it cannot read, and skips the tokens without a name', () => {
    [undefined, null, 'tokens', 42, {}].forEach((designTokens) => {
      expect(listExpectedTokens(designTokens).size).toBe(0);
    });
    const expected = listExpectedTokens({
      spacing: { tokens: [{ value: '4px' }, null, { name: 'space-1', value: '4px' }] },
      radius: { tokens: 'none' },
      type: {},
    });
    expect([...expected.keys()]).toEqual(['--space-1']);
  });

  it('finds the tokens missing, different and in excess, and leaves those the code owns', () => {
    const expected = new Map([['--color-bg', '#0A0E1A'], ['--space-1', '4px'], ['--alpha-ring', '8%']]);
    const declared = new Map([
      ['--color-bg', '#0a0e1a'],
      ['--space-1', '5px'],
      ['--color-surface-inset', '#0E1426'],
      ['--board-full-width', '582'],
      ['--motion-fast', '150ms'],
    ]);
    expect(findMismatches({ expected, declared })).toEqual({
      missing: ['--alpha-ring'],
      different: ['--space-1'],
      extra: ['--color-surface-inset'],
    });
  });

  it('reads the custom properties of :root, and none from a sheet without it', () => {
    const tokens = readRootTokens(':root { --space-1: 4px; color: red; } .x { --space-2: 8px; }');
    expect([...tokens]).toEqual([['--space-1', '4px']]);
    expect(readRootTokens('.x { --space-1: 4px; }').size).toBe(0);
    expect(readRootTokens('').size).toBe(0);
  });
});

describe('tokens.css and design/tokens.json', () => {
  /** The tokens that `design/tokens.json` asks for, by name. */
  let expected = new Map();

  /** The custom properties of the `:root` of `public/tokens.css`, by name. */
  let declared = new Map();

  beforeAll(() => {
    const designTokens = JSON.parse(
      readFileSync(new URL('../design/tokens.json', import.meta.url), 'utf8'),
    );
    expected = listExpectedTokens(designTokens);
    declared = readRootTokens(readFileSync(new URL('./tokens.css', import.meta.url), 'utf8'));
  });

  it('reads the tokens of every family, opacity and ring included', () => {
    ['--color-bg', '--font-display', '--text-4xl', '--space-16', '--radius-pill', '--alpha-dash',
      '--opacity-disabled', '--opacity-faded', '--ring-width', '--ring-cutout', '--glow-ratio',
      '--shadow-sheet'].forEach((name) => {
      expect(expected.has(name), name).toBe(true);
    });
  });

  it('declares every token of tokens.json, with its value', () => {
    const { missing, different } = findMismatches({ expected, declared });
    expect(missing).toEqual([]);
    expect(different).toEqual([]);
  });

  it('declares no other token than those the code owns', () => {
    expect(findMismatches({ expected, declared }).extra).toEqual([]);
  });
});
