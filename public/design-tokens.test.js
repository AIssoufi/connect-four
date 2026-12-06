// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  flattenStyleRules, joinTokenLists, listUsedTokens, readTokenNames, readVarReferences,
  toMatchableSelector,
} from './design-tokens.js';

/**
 * Builds a style rule as the CSSOM gives it: its selector, and its declarations, which list the
 * names of their properties and write their text.
 * @param {object} params
 * @param {string} params.selector - The selector.
 * @param {Record<string, string>} [params.declarations] - The value of each property.
 * @returns {{ selectorText: string, style: string[] & { cssText: string } }} The rule.
 */
const createRule = ({ selector, declarations = {} }) => ({
  selectorText: selector,
  style: Object.assign(Object.keys(declarations), {
    cssText: Object.entries(declarations).map(([name, value]) => `${name}: ${value};`).join(' '),
  }),
});

/**
 * Builds a grouping rule, such as a media rule.
 * @param {...object} rules - Its rules.
 * @returns {{ conditionText: string, cssRules: object[] }} The rule.
 */
const createGroup = (...rules) => ({ conditionText: '(min-width: 960px)', cssRules: rules });

describe('flattenStyleRules', () => {
  it('lists the style rules in their order, those of media rules within media rules too', () => {
    const first = createRule({ selector: '.a' });
    const second = createRule({ selector: '.b' });
    const third = createRule({ selector: '.c' });

    expect(flattenStyleRules([first, createGroup(second, createGroup(third))]))
      .toEqual([first, second, third]);
  });

  it('leaves out the rules without a selector, such as the steps of a keyframes rule', () => {
    const keyframes = { name: 'drop', cssRules: [{ keyText: 'from' }, { keyText: 'to' }] };

    expect(flattenStyleRules([keyframes, { cssText: '@font-face {}' }, null])).toEqual([]);
  });

  it.each([undefined, null, []])('lists no rule for %s', (rules) => {
    expect(flattenStyleRules(rules)).toEqual([]);
  });

  it('reads the rules of a real stylesheet', () => {
    const styleElem = document.createElement('style');
    styleElem.textContent = '.a { color: red; } @media (min-width: 1px) { .b { color: blue; } }';
    document.head.append(styleElem);

    expect(flattenStyleRules(styleElem.sheet.cssRules).map((rule) => rule.selectorText))
      .toEqual(['.a', '.b']);
    styleElem.remove();
  });
});

describe('readTokenNames', () => {
  it('lists the custom properties of the :root rules, in their order, once each', () => {
    const rules = [
      createRule({ selector: ':root', declarations: { '--color-text': '#fff', '--space-1': '4px' } }),
      createRule({ selector: '.board', declarations: { '--board-width': '582px' } }),
      createGroup(createRule({
        selector: ':root', declarations: { '--motion-fast': '0ms', '--color-text': '#000' },
      })),
    ];

    expect(readTokenNames(rules)).toEqual(['--color-text', '--space-1', '--motion-fast']);
  });

  it('leaves out the properties that are no custom property', () => {
    const rules = [createRule({ selector: ':root', declarations: { 'color-scheme': 'dark' } })];

    expect(readTokenNames(rules)).toEqual([]);
  });

  it('reads no token from a rule without declarations, or from no rules', () => {
    expect(readTokenNames([{ selectorText: ':root' }])).toEqual([]);
    expect(readTokenNames(undefined)).toEqual([]);
  });
});

describe('toMatchableSelector', () => {
  it.each([
    ['.mode-row:hover .mode-chevron', '.mode-row .mode-chevron'],
    ['.text-field::placeholder', '.text-field'],
    ['.player-card.is-opponent .player-chip-line::before', '.player-card.is-opponent .player-chip-line'],
    ['.mode-row:focus-visible', '.mode-row'],
    ['.code-entry:focus-within .code-tile.is-current', '.code-entry .code-tile.is-current'],
    ['.button:focus, .button:active', '.button, .button'],
    ['.slider::-webkit-slider-thumb', '.slider'],
    ['.mark::highlight(found)', '.mark'],
  ])('reads %s as %s', (selector, expected) => {
    expect(toMatchableSelector(selector)).toBe(expected);
  });

  it('keeps the states that the page itself gives', () => {
    expect(toMatchableSelector('.level-card:has(.level-input:checked)'))
      .toBe('.level-card:has(.level-input:checked)');
    expect(toMatchableSelector('.segment-input:checked + .segment-label'))
      .toBe('.segment-input:checked + .segment-label');
  });

  it.each([undefined, null, 3])('gives an empty selector for %s', (selector) => {
    expect(toMatchableSelector(selector)).toBe('');
  });
});

describe('readVarReferences', () => {
  it('reads every custom property used, in its order, a fallback one too', () => {
    expect(readVarReferences('padding: var(--space-1) var( --space-4); color: var(--a, var(--b));'))
      .toEqual(['--space-1', '--space-4', '--a', '--b']);
  });

  it('reads none from declarations without one, or from a value that is no text', () => {
    expect(readVarReferences('color: red;')).toEqual([]);
    expect(readVarReferences('')).toEqual([]);
    expect(readVarReferences(undefined)).toEqual([]);
  });
});

describe('listUsedTokens', () => {
  const TOKEN_NAMES = ['--color-text', '--color-red', '--space-1', '--space-2', '--radius-lg'];

  /** @returns {HTMLElement} A card with a name, as a component. */
  const createCard = () => {
    const cardElem = document.createElement('section');
    cardElem.className = 'card';
    cardElem.innerHTML = '<p class="card-name">Rouge</p>';
    return cardElem;
  };

  it('lists the tokens of the rules of the component and of its elements, in the order of the tokens', () => {
    const rules = [
      createRule({ selector: '.card-name', declarations: { padding: 'var(--space-2) var(--space-1)' } }),
      createRule({ selector: '.card', declarations: { color: 'var(--color-text)' } }),
    ];

    expect(listUsedTokens({ rules, root: createCard(), tokenNames: TOKEN_NAMES }))
      .toEqual(['--color-text', '--space-1', '--space-2']);
  });

  it('counts the rules of its states and of its pseudo-elements, at every width', () => {
    const rules = [
      createRule({ selector: '.card:hover', declarations: { color: 'var(--color-red)' } }),
      createGroup(createRule({
        selector: '.card-name::before', declarations: { 'border-radius': 'var(--radius-lg)' },
      })),
    ];

    expect(listUsedTokens({ rules, root: createCard(), tokenNames: TOKEN_NAMES }))
      .toEqual(['--color-red', '--radius-lg']);
  });

  it('leaves out the rules of other elements, those it cannot read, and the custom properties that are no token', () => {
    const rules = [
      createRule({ selector: '.board', declarations: { color: 'var(--color-red)' } }),
      createRule({ selector: ':hover', declarations: { color: 'var(--color-text)' } }),
      createRule({ selector: '.card:not(:hover)', declarations: { margin: 'var(--space-1)' } }),
      createRule({ selector: '.card', declarations: { '--card-gap': 'var(--card-local)' } }),
      { selectorText: '.card' },
    ];

    expect(listUsedTokens({ rules, root: createCard(), tokenNames: TOKEN_NAMES })).toEqual([]);
  });

  it('lists none without rules or without tokens', () => {
    const rules = [createRule({ selector: '.card', declarations: { color: 'var(--color-text)' } })];

    expect(listUsedTokens({ rules: undefined, root: createCard(), tokenNames: TOKEN_NAMES }))
      .toEqual([]);
    expect(listUsedTokens({ rules, root: createCard(), tokenNames: [] })).toEqual([]);
  });
});

describe('joinTokenLists', () => {
  it('lists every token of a state once, in the order of the tokens', () => {
    expect(joinTokenLists({
      lists: [['--b', '--c'], ['--a', '--c']],
      tokenNames: ['--a', '--b', '--c', '--d'],
    })).toEqual(['--a', '--b', '--c']);
  });

  it('lists none without states', () => {
    expect(joinTokenLists({ lists: [], tokenNames: ['--a'] })).toEqual([]);
  });
});
