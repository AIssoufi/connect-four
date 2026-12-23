import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import {
  beforeAll, describe, expect, it,
} from 'vitest';

/** The stylesheet of the computer setup, read from disk: Vitest leaves out imported CSS. */
const setupCss = readFileSync(new URL('./computer-setup.css', import.meta.url), 'utf8');

/** The media query of narrow screens, where the setup is a bottom sheet. */
const NARROW_MEDIA = '(max-width: 599px)';

/** The selectors of the row of buttons and of its buttons. */
const ACTIONS = '.setup-actions';
const BUTTONS = ['.setup-button', '.setup-start'];

/** The selectors of a level card and of a segment whose radio button the keyboard reached. */
const FOCUSED_OPTIONS = [
  '.level-card:has(.level-input:focus-visible)',
  '.segment:has(.segment-input:focus-visible)',
];

/** The style rules outside the media queries, and those of narrow screens. */
let wideRules = [];
let narrowRules = [];

/**
 * Reads the value that the rule of a selector gives to a property.
 * @param {object} params
 * @param {CSSStyleRule[]} params.rules - The rules to search.
 * @param {string} params.selector - One selector of the selector list of the rule.
 * @param {string} params.property - The property, such as `flex-direction`.
 * @returns {string} The value, empty when no rule of that selector sets it.
 */
const getValue = ({ rules, selector, property }) => {
  const rule = rules.findLast(({ selectorText }) => selectorText
    .split(',')
    .map((part) => part.trim())
    .includes(selector));
  return rule?.style.getPropertyValue(property).trim() ?? '';
};

beforeAll(() => {
  const { document } = new JSDOM().window;
  const styleElem = document.createElement('style');
  styleElem.textContent = setupCss;
  document.head.append(styleElem);
  const allRules = Array.from(styleElem.sheet.cssRules);
  wideRules = allRules.filter((rule) => rule.selectorText);
  narrowRules = allRules
    .filter((rule) => rule.media?.mediaText === NARROW_MEDIA)
    .flatMap((rule) => Array.from(rule.cssRules))
    .filter((rule) => rule.selectorText);
});

describe('the buttons of the computer setup in computer-setup.css', () => {
  it('reads the rules of narrow screens', () => {
    expect(narrowRules.length).toBeGreaterThan(0);
  });

  it('keeps both buttons on one line, at the right, from 600 px up (screen 21)', () => {
    expect(getValue({ rules: wideRules, selector: ACTIONS, property: 'display' })).toBe('flex');
    expect(getValue({ rules: wideRules, selector: ACTIONS, property: 'flex-direction' })).toBe('');
    expect(getValue({ rules: wideRules, selector: ACTIONS, property: 'justify-content' }))
      .toBe('flex-end');
  });

  it('stacks them on the bottom sheet, in the order of the keyboard (M17)', () => {
    expect(getValue({ rules: narrowRules, selector: ACTIONS, property: 'flex-direction' }))
      .toBe('column');
  });

  it('never shows the buttons in another order than the keyboard reaches them', () => {
    const reorderingRules = [...wideRules, ...narrowRules]
      .filter(({ selectorText }) => [ACTIONS, ...BUTTONS]
        .some((selector) => selectorText.includes(selector)))
      .filter(({ style }) => style.getPropertyValue('order') !== ''
        || style.getPropertyValue('flex-direction').includes('reverse'));
    expect(reorderingRules.map(({ selectorText }) => selectorText)).toEqual([]);
  });

  it('reads nothing for a selector that no rule has', () => {
    expect(getValue({ rules: narrowRules, selector: '.missing', property: 'display' })).toBe('');
  });
});

describe('the keyboard focus of the computer setup in computer-setup.css', () => {
  it.each(FOCUSED_OPTIONS)('outlines %s as every control', (selector) => {
    expect(getValue({ rules: wideRules, selector, property: 'outline' }))
      .toBe('3px solid var(--color-text)');
    expect(getValue({ rules: wideRules, selector, property: 'outline-offset' })).toBe('2px');
  });

  it('outlines nothing else, so that a click with the mouse shows no outline', () => {
    const outlinedSelectors = [...wideRules, ...narrowRules]
      .filter(({ cssText }) => cssText.includes('outline'))
      .flatMap(({ selectorText }) => selectorText.split(',').map((part) => part.trim()));
    expect(outlinedSelectors).toEqual(FOCUSED_OPTIONS);
  });
});
