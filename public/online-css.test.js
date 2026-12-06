import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import {
  beforeAll, describe, expect, it,
} from 'vitest';

/** The stylesheet of the online page, read from disk: Vitest leaves out the CSS a test imports. */
const onlineCss = readFileSync(new URL('./online.css', import.meta.url), 'utf8');

/**
 * The card of a player who is away while the game goes on, whose rules come after those of
 * `style.css`. Once the game is over, the card keeps the look of its result (M16).
 */
const OFFLINE_CARD = '[data-state="playing"] .player-card.is-offline';

/** The properties that draw the look of an offline card, which only a game that goes on takes. */
const OFFLINE_LOOK_PROPERTIES = ['border-style', 'opacity', '--player-glow', 'box-shadow'];

/** The style rules of `online.css` outside its media queries, as the browser parses them. */
let rules = [];

/**
 * Reads the value that the rule of a selector gives to a property.
 * @param {object} params
 * @param {string} params.selector - One selector of the selector list of the rule.
 * @param {string} params.property - The property, such as `border-style`.
 * @returns {string} The value, empty when no rule of that selector sets it.
 */
const getValue = ({ selector, property }) => {
  const rule = rules.find(({ selectorText }) => selectorText
    .split(',')
    .map((part) => part.trim())
    .includes(selector));
  return rule?.style.getPropertyValue(property).trim() ?? '';
};

beforeAll(() => {
  const { document } = new JSDOM().window;
  const styleElem = document.createElement('style');
  styleElem.textContent = onlineCss;
  document.head.append(styleElem);
  rules = Array.from(styleElem.sheet.cssRules).filter((rule) => rule.selectorText);
});

describe('the card of an offline player in online.css', () => {
  it('draws a dashed border of the strong border color (screen 13)', () => {
    expect(getValue({ selector: OFFLINE_CARD, property: 'border-style' })).toBe('dashed');
    expect(getValue({ selector: OFFLINE_CARD, property: 'border-color' }))
      .toBe('var(--color-border-strong)');
  });

  it('drops the surface and the ring of the turn, while the game goes on', () => {
    expect(getValue({ selector: OFFLINE_CARD, property: 'background' }))
      .toBe('var(--color-surface)');
    expect(getValue({ selector: OFFLINE_CARD, property: 'box-shadow' })).toBe('none');
  });

  it('fades the token, without its glow (C5)', () => {
    const selector = `${OFFLINE_CARD} .player-token`;
    expect(getValue({ selector, property: 'opacity' })).toBe('var(--opacity-faded)');
    expect(getValue({ selector, property: '--player-glow' })).toBe('transparent');
  });

  it('hides the pill and mutes the line of the chip', () => {
    expect(getValue({ selector: `${OFFLINE_CARD} .player-pill`, property: 'display' }))
      .toBe('none');
    const selector = `${OFFLINE_CARD} .player-chip-line`;
    expect(getValue({ selector, property: 'color' })).toBe('var(--color-text-muted)');
    expect(getValue({ selector, property: 'font-weight' })).toBe('inherit');
  });

  it('mutes « Hors ligne » under the tokens of the card', () => {
    expect(getValue({ selector: '.is-offline .player-presence', property: 'color' }))
      .toBe('var(--color-text-muted)');
  });

  it('leaves the look of the result to a game that is over (M16)', () => {
    const rulesOutsideThePlay = rules
      .filter(({ selectorText }) => selectorText.includes('.player-card.is-offline'))
      .filter(({ selectorText }) => !selectorText.startsWith('[data-state="playing"]'))
      .filter(({ style }) => OFFLINE_LOOK_PROPERTIES
        .some((property) => style.getPropertyValue(property) !== ''));
    expect(rulesOutsideThePlay.map(({ selectorText }) => selectorText)).toEqual([]);
  });

  it('keeps the presence muted once the game is over', () => {
    expect(getValue({
      selector: '.player-card.is-opponent.is-offline .player-chip-line::before',
      property: 'background',
    })).toBe('var(--color-text-muted)');
  });

  it('reads nothing for a selector that no rule has', () => {
    expect(getValue({ selector: '.player-card.is-away', property: 'border-style' })).toBe('');
  });
});
