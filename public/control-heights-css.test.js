import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

/**
 * Reads a stylesheet from disk: Vitest leaves out the CSS that a test imports.
 * @param {string} fileName - The file of `public/`, such as `style.css`.
 * @returns {string} The text of the stylesheet.
 */
const readCss = (fileName) => readFileSync(new URL(`./${fileName}`, import.meta.url), 'utf8');

/**
 * Reads the style of an element once the stylesheets of its page apply, in their order.
 * @param {object} params
 * @param {string[]} params.stylesheets - The stylesheets, in the order of the page.
 * @param {string} params.html - The body of the page.
 * @param {string} params.selector - The selector of the element.
 * @returns {CSSStyleDeclaration} The computed style of the element.
 */
const getStyle = ({ stylesheets, html, selector }) => {
  const { window } = new JSDOM(`<body>${html}</body>`);
  stylesheets.forEach((fileName) => {
    const styleElem = window.document.createElement('style');
    styleElem.textContent = readCss(fileName);
    window.document.head.append(styleElem);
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
