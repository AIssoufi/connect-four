import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { SETUP_CLASS_NAMES } from './computer-constants.js';

/**
 * Reads a stylesheet or a page from disk: Vitest leaves out the CSS that a test imports.
 * @param {string} fileName - The file of `public/`, such as `style.css`.
 * @returns {string} The text of the file.
 */
const readPublicFile = (fileName) => readFileSync(new URL(`./${fileName}`, import.meta.url), 'utf8');

/** A media query with one bound of the width, such as `(max-width: 599px)`. */
const WIDTH_QUERY_PATTERN = /^\((max|min)-width: (\d+)px\)$/;

/**
 * Tells whether a media query on the width applies to a screen.
 * @param {object} params
 * @param {string} params.query - The media query.
 * @param {number} params.width - The width of the screen, in pixels.
 * @returns {boolean} Whether it applies; `false` for a query on anything else.
 */
const matchesWidth = ({ query, width }) => {
  const [, bound, limit] = query.match(WIDTH_QUERY_PATTERN) ?? [];
  if (bound === 'max') return width <= Number(limit);
  return bound === 'min' && width >= Number(limit);
};

/**
 * Lists the rules of a stylesheet that apply to a screen, those of its media queries in their
 * place: jsdom, which has no screen, leaves these out.
 * @param {object} params
 * @param {CSSStyleSheet} params.sheet - The stylesheet.
 * @param {number} params.width - The width of the screen, in pixels.
 * @returns {string} The text of the rules.
 */
const readRulesAtWidth = ({ sheet, width }) => Array.from(sheet.cssRules)
  .flatMap((rule) => {
    if (!rule.media) return [rule];
    return matchesWidth({ query: rule.media.mediaText, width }) ? Array.from(rule.cssRules) : [];
  })
  .map(({ cssText }) => cssText)
  .join('\n');

/**
 * Reads the style of an element once the stylesheets of its page apply, in their order.
 * @param {object} params
 * @param {string[]} params.stylesheets - The stylesheets, in the order of the page.
 * @param {string} params.html - The body of the page.
 * @param {string} params.selector - The selector of the element.
 * @param {number} [params.width] - The width of the screen, in pixels; without it, no rule of a
 *   media query applies.
 * @returns {CSSStyleDeclaration} The computed style of the element.
 */
const getStyle = ({
  stylesheets, html, selector, width,
}) => {
  const { window } = new JSDOM(`<body>${html}</body>`);
  stylesheets.forEach((fileName) => {
    const styleElem = window.document.createElement('style');
    styleElem.textContent = readPublicFile(fileName);
    window.document.head.append(styleElem);
    if (width !== undefined) {
      styleElem.textContent = readRulesAtWidth({ sheet: styleElem.sheet, width });
    }
  });
  return window.getComputedStyle(window.document.querySelector(selector));
};

describe('the keys of the rules', () => {
  it.each([
    ['under the board', '<p class="play-hint"><kbd>Entrée</kbd></p>'],
    ['in the rules', '<p class="rules-keys"><kbd>Entrée</kbd></p>'],
  ])('are 24 px high and at least 24 px wide %s', (place, html) => {
    const style = getStyle({ stylesheets: ['style.css', 'rules.css'], html, selector: 'kbd' });

    expect(style.height).toBe('24px');
    expect(style.minWidth).toBe('24px');
  });
});

describe('« Rejoindre » of the page of a code', () => {
  it.each(['true', 'false'])('is 52 px high with aria-disabled="%s"', (isDisabled) => {
    const style = getStyle({
      stylesheets: ['style.css', 'code.css'],
      html: `<button class="button button-primary code-submit" aria-disabled="${isDisabled}"></button>`,
      selector: '.code-submit',
    });

    expect(style.minHeight).toBe('52px');
  });
});

describe('the buttons that erase what the browser keeps', () => {
  const PAGE_STYLESHEETS = ['style.css', 'rules.css', 'legal.css'];

  it.each([
    ['« Effacer de ce navigateur »', '<section class="forget-card"><button class="button button-danger forget-button"></button></section>'],
    ['« Annuler »', '<dialog class="site-dialog confirm-dialog forget-dialog" open><button class="button button-primary dialog-button"></button></dialog>'],
    ['« Effacer »', '<dialog class="site-dialog confirm-dialog forget-dialog" open><button class="button button-danger dialog-button"></button></dialog>'],
  ])('are at least 44 px high: %s', (_name, html) => {
    const style = getStyle({ stylesheets: PAGE_STYLESHEETS, html, selector: 'button' });

    expect(Number.parseInt(style.minHeight, 10)).toBeGreaterThanOrEqual(44);
  });

  it('leave the card out of the page until its script shows it', () => {
    const style = getStyle({
      stylesheets: PAGE_STYLESHEETS,
      html: '<section class="legal-section forget-card" hidden></section>',
      selector: 'section',
    });

    expect(style.display).toBe('none');
  });
});

/** The dialogs with two buttons, and the radius of these on a phone, as the mockups draw them. */
const DIALOGS = [
  {
    title: '« Quitter la partie ? »',
    stylesheets: ['style.css', 'rules.css', 'online.css'],
    html: readPublicFile('play.html'),
    selectors: ['#stay-in-game', '#confirm-quit'],
    phoneRadius: 'var(--radius-lg)',
  },
  {
    title: 'the opponent who is away',
    stylesheets: ['style.css', 'rules.css', 'online.css'],
    html: readPublicFile('play.html'),
    selectors: ['#opponent-dialog [data-open-quit]', '#resend-link'],
    phoneRadius: 'var(--radius-lg)',
  },
  {
    title: '« Effacer de ce navigateur ? »',
    stylesheets: ['style.css', 'rules.css', 'legal.css'],
    html: readPublicFile('privacy.html'),
    selectors: ['#cancel-forget', '#confirm-forget'],
    phoneRadius: 'var(--radius-lg)',
  },
  {
    title: '« Contre l’ordinateur »',
    stylesheets: ['style.css', 'home.css', 'rules.css', 'computer-setup.css'],
    html: `<button id="cancel" class="${SETUP_CLASS_NAMES.cancel}"></button>
      <button id="start" class="${SETUP_CLASS_NAMES.start}"></button>`,
    selectors: ['#cancel', '#start'],
    phoneRadius: 'var(--radius-md)',
  },
];

describe.each(DIALOGS)('the two buttons of the dialog: $title (#331)', ({
  stylesheets, html, selectors, phoneRadius,
}) => {
  /**
   * Reads the height and the radius of each button.
   * @param {number} width - The width of the screen, in pixels.
   * @returns {{height: string, radius: string}[]} Those of each button, in their order.
   */
  const readSizes = (width) => selectors.map((selector) => {
    const style = getStyle({
      stylesheets, html, selector, width,
    });
    return { height: style.minHeight, radius: style.borderRadius };
  });

  it.each([320, 390, 599])('are 52 px high on a phone of %i px', (width) => {
    const phoneSize = { height: '52px', radius: phoneRadius };

    expect(readSizes(width)).toEqual([phoneSize, phoneSize]);
  });

  it.each([600, 1440])('are 48 px high on a screen of %i px', (width) => {
    const wideSize = { height: '48px', radius: 'var(--radius-md)' };

    expect(readSizes(width)).toEqual([wideSize, wideSize]);
  });
});
