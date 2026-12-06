import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import {
  beforeAll, describe, expect, it,
} from 'vitest';

/** The stylesheet of the API docs, read from disk: Vitest leaves out the CSS a test imports. */
const apiDocsCss = readFileSync(new URL('./api-docs.css', import.meta.url), 'utf8');

/** What every selector of the stylesheet starts with, so that it outweighs Swagger UI. */
const SCOPE = 'html.dark-mode .swagger-ui';

/** The color token of the pill of each HTTP method (C9). */
const METHOD_COLORS = {
  get: '--color-info',
  post: '--color-online',
  put: '--color-warning',
  patch: '--color-warning',
  delete: '--color-danger',
};

/** The two forms of « Cancel »: the button of a request, and « Try it out » once pressed. */
const CANCEL_BUTTONS = [
  `${SCOPE} .btn.cancel`,
  `${SCOPE} .opblock .opblock-section-header .try-out__btn.cancel`,
];

/** The style rules of `api-docs.css` outside its media queries, as the browser parses them. */
let rules = [];

/**
 * Splits the selector list of a rule into its selectors.
 * @param {string} selectorText - The selector list, such as `.a, .b`.
 * @returns {string[]} Its selectors, such as `['.a', '.b']`.
 */
const splitSelectors = (selectorText) => selectorText.split(',').map((part) => part.trim());

/**
 * Reads the value that the rules of a selector give to a property, the last one winning.
 * @param {object} params
 * @param {string} params.selector - One selector of the selector list of the rules.
 * @param {string} params.property - The property, such as `color`.
 * @returns {string} The value, empty when no rule of that selector sets it.
 */
const getValue = ({ selector, property }) => rules
  .filter(({ selectorText }) => splitSelectors(selectorText).includes(selector))
  .map(({ style }) => style.getPropertyValue(property).trim())
  .filter((value) => value !== '')
  .at(-1) ?? '';

beforeAll(() => {
  const { document } = new JSDOM().window;
  const styleElem = document.createElement('style');
  styleElem.textContent = apiDocsCss;
  document.head.append(styleElem);
  rules = Array.from(styleElem.sheet.cssRules).filter((rule) => rule.selectorText);
});

describe('the HTTP methods in api-docs.css', () => {
  it.each(Object.entries(METHOD_COLORS))('draws the pill of %s in %s (C9)', (method, token) => {
    const selector = `${SCOPE} .opblock.opblock-${method} .opblock-summary-method`;
    expect(getValue({ selector, property: 'color' })).toBe(`var(${token})`);
    expect(getValue({ selector, property: 'background' }))
      .toBe(`color-mix(in srgb, var(${token}) var(--alpha-tint), transparent)`);
    expect(getValue({ selector, property: 'border-color' }))
      .toBe(`color-mix(in srgb, var(${token}) var(--alpha-line), transparent)`);
  });

  it.each(Object.keys(METHOD_COLORS))('draws the row of %s on the surface, not in its color', (method) => {
    const selector = `${SCOPE} .opblock.opblock-${method}`;
    expect(getValue({ selector, property: 'background' })).toBe('var(--color-surface)');
    expect(getValue({ selector, property: 'border' })).toBe('1px solid var(--color-border)');
  });

  it('reads nothing for a method that no rule has', () => {
    const selector = `${SCOPE} .opblock.opblock-head .opblock-summary-method`;
    expect(getValue({ selector, property: 'color' })).toBe('');
  });
});

describe('the buttons in api-docs.css', () => {
  it.each(CANCEL_BUTTONS)('draws %s as a secondary button (M12)', (selector) => {
    expect(getValue({ selector, property: 'background' })).toBe('var(--color-surface-raised)');
    expect(getValue({ selector, property: 'border' }))
      .toBe('1px solid var(--color-border-strong)');
    expect(getValue({ selector, property: 'color' })).toBe('var(--color-text)');
  });

  it('keeps the danger color off every button', () => {
    const dangerButtons = rules
      .filter(({ selectorText }) => /\.btn|try-out__btn/.test(selectorText))
      .filter(({ style }) => /--color-danger/.test(style.cssText));
    expect(dangerButtons.map(({ selectorText }) => selectorText)).toEqual([]);
  });

  it('draws « Execute » as the primary button', () => {
    const selector = `${SCOPE} .opblock .btn.execute`;
    expect(getValue({ selector, property: 'background' })).toBe('var(--color-text)');
    expect(getValue({ selector, property: 'color' })).toBe('var(--color-bg)');
  });
});
