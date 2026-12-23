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
