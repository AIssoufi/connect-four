import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import {
  beforeAll, describe, expect, it,
} from 'vitest';
import { BOARD_GIVEN_HEIGHT_PROPERTY } from './online-constants.js';

/** The stylesheet of the pages, read from disk: Vitest leaves out the CSS that a test imports. */
const styleCss = readFileSync(new URL('./style.css', import.meta.url), 'utf8');

/** The condition of the rules that forced colors, such as a high contrast theme, apply. */
const FORCED_COLORS_CONDITION = '(forced-colors: active)';

/** The rules of `style.css`, its media queries included, as the browser parses them. */
let sheetRules = [];

/** The style rules of the forced colors block of `style.css`, as the browser parses them. */
let forcedRules = [];

/**
 * Reads the value that a rule of the forced colors block gives to a property.
 * @param {object} params
 * @param {string} params.selector - One selector of the selector list of the rule.
 * @param {string} params.property - The property, such as `--player-color`.
 * @returns {string} The value in lower case, as the keywords of CSS ignore the case, empty when
 *   no rule of the block sets it.
 */
const getForcedValue = ({ selector, property }) => {
  const rule = forcedRules.find(({ selectorText }) => selectorText
    .split(',')
    .map((part) => part.trim())
    .includes(selector));
  return rule?.style.getPropertyValue(property).trim().toLowerCase() ?? '';
};

beforeAll(() => {
  const { document } = new JSDOM().window;
  const styleElem = document.createElement('style');
  styleElem.textContent = styleCss;
  document.head.append(styleElem);
  sheetRules = Array.from(styleElem.sheet.cssRules);
  const mediaRules = sheetRules
    .filter((rule) => rule.media?.mediaText === FORCED_COLORS_CONDITION);
  forcedRules = mediaRules.flatMap((rule) => Array.from(rule.cssRules));
});

describe('the forced colors of style.css', () => {
  it('has a block for forced colors', () => {
    expect(forcedRules.length).toBeGreaterThan(0);
  });

  it('draws a red token as a disc of the text color with a dot of the background color', () => {
    expect(getForcedValue({ selector: '.red-token', property: '--player-color' })).toBe('canvastext');
    expect(getForcedValue({ selector: '.red-token', property: '--marker-fill' })).toBe('canvas');
  });

  it('draws a yellow token as a disc of the highlight color with a ring of the background color', () => {
    expect(getForcedValue({ selector: '.yellow-token', property: '--player-color' }))
      .toBe('highlight');
    expect(getForcedValue({ selector: '.yellow-token', property: '--marker-border-color' }))
      .toBe('canvas');
  });

  it('gives the cards and the column strip the colors of the tokens of their player', () => {
    ['red-player', 'current-player-is-red'].forEach((className) => {
      expect(getForcedValue({ selector: `.${className}`, property: '--player-color' }))
        .toBe('canvastext');
    });
    ['yellow-player', 'current-player-is-yellow'].forEach((className) => {
      expect(getForcedValue({ selector: `.${className}`, property: '--player-color' }))
        .toBe('highlight');
    });
  });

  it('keeps the colors of the tokens, without their glow and shades', () => {
    expect(getForcedValue({ selector: '.token', property: 'forced-color-adjust' })).toBe('none');
    expect(getForcedValue({ selector: '.token', property: 'box-shadow' })).toBe('none');
  });

  it('draws each hole with a ring of the text color, apart from both tokens', () => {
    expect(getForcedValue({ selector: '.cell', property: 'outline' })).toBe('1px solid canvastext');
  });

  it('draws the circles of the column strip in the text color', () => {
    expect(getForcedValue({
      selector: '.column-button:not(.is-aimed) .token', property: 'border-color',
    })).toBe('canvastext');
  });
});

describe('the height that the board gives up in style.css', () => {
  it('is none until a page sets it, and makes the board narrower', () => {
    const { style } = sheetRules.find(({ selectorText }) => selectorText === '.game');

    expect(style.getPropertyValue(BOARD_GIVEN_HEIGHT_PROPERTY).trim()).toBe('0px');
    expect(style.getPropertyValue('--board-width').replace(/\s+/g, ''))
      .toContain(`-var(${BOARD_GIVEN_HEIGHT_PROPERTY})*var(--board-full-width)`);
  });
});

describe('the short dialogs', () => {
  /** The condition of the bottom sheets of a phone. */
  const PHONE_CONDITION = '(max-width: 599px)';

  /**
   * Finds the rules of a selector.
   * @param {object} params
   * @param {CSSRule[]} params.rules - The rules to look in.
   * @param {string} params.selector - The selector, such as `.dialog-title`.
   * @returns {CSSStyleRule[]} The rules that have this selector alone.
   */
  const findRules = ({ rules, selector }) => rules
    .filter(({ selectorText }) => selectorText === selector);

  it('keep their icon round when they are higher than the screen (#327)', () => {
    const [{ style }] = findRules({ rules: sheetRules, selector: '.dialog-icon' });

    expect(style.flexShrink).toBe('0');
    expect(style.width).toBe('64px');
    expect(style.height).toBe('64px');
  });

  it('keep the lines of their title close, and those of their text apart (#327)', () => {
    const [title] = findRules({ rules: sheetRules, selector: '.dialog-title' });
    const [text] = findRules({ rules: sheetRules, selector: '.dialog-text' });

    expect(title.style.lineHeight).toBe('1.15');
    expect(text.style.lineHeight).toBe('1.55');
  });

  it('give the smaller title of a bottom sheet a little more room (#327)', () => {
    const phoneRules = sheetRules
      .filter(({ media }) => media?.mediaText === PHONE_CONDITION)
      .flatMap(({ cssRules }) => Array.from(cssRules));
    const [title] = findRules({ rules: phoneRules, selector: '.confirm-dialog .dialog-title' });

    expect(title.style.lineHeight).toBe('1.2');
  });

  it('take no other line height on the page « Confidentialité » (#327)', () => {
    const legalCss = readFileSync(new URL('./legal.css', import.meta.url), 'utf8');

    expect(legalCss).not.toMatch(/\.dialog-(title|text)/);
  });
});

describe('the action of the header in style.css', () => {
  it.each(['playing', 'won', 'draw'])('stays while the state of the game is %s (M2)', (state) => {
    const { window } = new JSDOM(
      `<body data-state="${state}"><button id="new-game" class="button"></button></body>`,
    );
    const styleElem = window.document.createElement('style');
    styleElem.textContent = styleCss;
    window.document.head.append(styleElem);

    const { display } = window.getComputedStyle(window.document.querySelector('#new-game'));

    expect(display).toBe('inline-flex');
  });
});
