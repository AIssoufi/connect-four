// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import pageHtml from './code.html?raw';
import { goTo } from './navigation.js';
import {
  CODE_PAGE_SELECTORS, CODE_TILE_CLASS_NAMES, NO_CODE_IN_CLIPBOARD_MESSAGE, PASTE_FAILED_MESSAGE,
} from './online-constants.js';

vi.mock('./navigation.js', () => ({ goTo: vi.fn() }));

/** Lets the promises of the page settle. */
const settle = () => new Promise((resolve) => {
  setTimeout(resolve);
});

/**
 * Puts the elements of `code.html` in the document, without its script, then loads `code.js` as
 * a new module and runs what it does once the page is loaded, as `play.test.js` does.
 * @param {object} [params]
 * @param {string} [params.keptValue] - A value that the browser kept in the field, as on a return
 *   to the page.
 */
const loadPage = async ({ keptValue } = {}) => {
  const page = new DOMParser().parseFromString(pageHtml, 'text/html');
  page.querySelectorAll('script').forEach((scriptElem) => scriptElem.remove());
  document.body.innerHTML = page.body.innerHTML;
  if (keptValue !== undefined) document.querySelector(CODE_PAGE_SELECTORS.input).value = keptValue;

  const addListener = vi.spyOn(document, 'addEventListener');
  vi.resetModules();
  await import('./code.js');
  const [, onPageLoaded] = addListener.mock.calls.find(([type]) => type === 'DOMContentLoaded');
  addListener.mockRestore();
  onPageLoaded();
};

/** @returns {HTMLInputElement} The field of the code. */
const getInput = () => document.querySelector(CODE_PAGE_SELECTORS.input);

/**
 * Types in the field, as the keyboard or a paste into it does.
 * @param {string} value - The value of the field after the change.
 */
const typeCode = (value) => {
  getInput().value = value;
  getInput().dispatchEvent(new Event('input', { bubbles: true }));
};

/** Sends the form, as « Rejoindre » or Enter in the field does. */
const submitCode = () => {
  document.querySelector(CODE_PAGE_SELECTORS.form)
    .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
};

/** @returns {string[]} The character that each tile shows. */
const getTileTexts = () => [...document.querySelectorAll(CODE_PAGE_SELECTORS.tile)]
  .map((tileElem) => tileElem.textContent);

/**
 * @param {string} className - A class of the tiles.
 * @returns {number[]} The indexes of the tiles that have the class.
 */
const getTilesWith = (className) => [...document.querySelectorAll(CODE_PAGE_SELECTORS.tile)]
  .flatMap((tileElem, index) => (tileElem.classList.contains(className) ? [index] : []));

/** @returns {string|null} Whether « Rejoindre » is disabled, from its `aria-disabled`. */
const getSubmitDisabled = () => document.querySelector(CODE_PAGE_SELECTORS.submitButton)
  .getAttribute('aria-disabled');

/** @returns {HTMLButtonElement} The paste button. */
const getPasteButton = () => document.querySelector(CODE_PAGE_SELECTORS.pasteButton);

/** @returns {string} The message under the paste button. */
const getMessage = () => document.querySelector(CODE_PAGE_SELECTORS.message).textContent;

/**
 * Gives the page a clipboard that answers as given.
 * @param {() => Promise<string>} readText - What reading the clipboard does.
 */
const stubClipboard = (readText) => {
  Object.defineProperty(navigator, 'clipboard', {
    value: { readText: vi.fn(readText) }, configurable: true,
  });
};

beforeEach(() => {
  vi.mocked(goTo).mockReset();
  stubClipboard(async () => '');
});

afterEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
});

describe('the field of the code', () => {
  it('starts empty, its first tile ready, and « Rejoindre » disabled', async () => {
    await loadPage();

    expect(getTileTexts()).toEqual(['', '', '', '', '', '']);
    expect(getTilesWith(CODE_TILE_CLASS_NAMES.current)).toEqual([0]);
    expect(getTilesWith(CODE_TILE_CLASS_NAMES.caret)).toEqual([0]);
    expect(getSubmitDisabled()).toBe('true');
  });

  it('shows the characters typed in the tiles, upper-cased, and moves to the next tile', async () => {
    await loadPage();

    typeCode('k7m');

    expect(getInput().value).toBe('K7M');
    expect(getTileTexts()).toEqual(['K', '7', 'M', '', '', '']);
    expect(getTilesWith(CODE_TILE_CLASS_NAMES.filled)).toEqual([0, 1, 2]);
    expect(getTilesWith(CODE_TILE_CLASS_NAMES.current)).toEqual([3]);
    expect(getTilesWith(CODE_TILE_CLASS_NAMES.caret)).toEqual([3]);
    expect(getInput().selectionStart).toBe(3);
    expect(getSubmitDisabled()).toBe('true');
  });

  it('leaves out a character that no code holds', async () => {
    await loadPage();

    typeCode('K7O');

    expect(getInput().value).toBe('K7');
    expect(getTileTexts()).toEqual(['K', '7', '', '', '', '']);
  });

  it('enables « Rejoindre » once the code is complete, the last tile marked', async () => {
    await loadPage();

    typeCode('k7m2qx');

    expect(getTileTexts()).toEqual(['K', '7', 'M', '2', 'Q', 'X']);
    expect(getTilesWith(CODE_TILE_CLASS_NAMES.current)).toEqual([5]);
    expect(getTilesWith(CODE_TILE_CLASS_NAMES.caret)).toEqual([]);
    expect(getSubmitDisabled()).toBe('false');
  });

  it('disables « Rejoindre » again once a character is erased', async () => {
    await loadPage();
    typeCode('K7M2QX');

    typeCode('K7M2Q');

    expect(getSubmitDisabled()).toBe('true');
  });

  it('reads the code of a link pasted into it', async () => {
    await loadPage();

    typeCode('https://connect-four.issoufi.fr/p/k7m2qx');

    expect(getInput().value).toBe('K7M2QX');
    expect(getSubmitDisabled()).toBe('false');
  });

  it('shows a code that the browser kept on a return to the page', async () => {
    await loadPage({ keptValue: 'K7M2QX' });

    expect(getTileTexts()).toEqual(['K', '7', 'M', '2', 'Q', 'X']);
    expect(getSubmitDisabled()).toBe('false');
  });
});

describe('« Rejoindre »', () => {
  it('opens the page of the game of a complete code', async () => {
    await loadPage();
    typeCode('k7m2qx');

    submitCode();

    expect(goTo).toHaveBeenCalledWith('/p/K7M2QX');
  });

  it.each(['', 'K7M2Q'])('stays on the page with the code %j, the focus in the field', async (code) => {
    await loadPage();
    typeCode(code);

    submitCode();

    expect(goTo).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(getInput());
  });
});

describe('« Coller depuis le presse-papiers »', () => {
  it('puts the code of the clipboard in the field, and gives it the focus', async () => {
    stubClipboard(async () => 'Le code : k7m2qx');
    await loadPage();

    getPasteButton().click();
    await settle();

    expect(getInput().value).toBe('K7M2QX');
    expect(getSubmitDisabled()).toBe('false');
    expect(document.activeElement).toBe(getInput());
  });

  it('says so when the browser does not let the page read the clipboard', async () => {
    stubClipboard(async () => {
      throw new DOMException('Read permission denied.', 'NotAllowedError');
    });
    await loadPage();
    typeCode('K7');

    getPasteButton().click();
    await settle();

    expect(getMessage()).toBe(PASTE_FAILED_MESSAGE);
    expect(getInput().value).toBe('K7');
  });

  it('keeps what the field holds when the clipboard holds no code', async () => {
    stubClipboard(async () => '-- !');
    await loadPage();
    typeCode('K7');

    getPasteButton().click();
    await settle();

    expect(getMessage()).toBe(NO_CODE_IN_CLIPBOARD_MESSAGE);
    expect(getInput().value).toBe('K7');
  });

  it('clears its message once the player types', async () => {
    stubClipboard(async () => '');
    await loadPage();
    getPasteButton().click();
    await settle();

    typeCode('K');

    expect(getMessage()).toBe('');
  });

  it('shows where the browser lets a page read the clipboard', async () => {
    await loadPage();

    expect(getPasteButton().hidden).toBe(false);
  });

  it.each([
    ['no clipboard', undefined],
    ['a clipboard that only writes', { writeText: async () => {} }],
  ])('hides itself in a browser with %s', async (_case, clipboard) => {
    Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });

    await loadPage();

    expect(getPasteButton().hidden).toBe(true);
  });
});

describe('the page', () => {
  it('leads back to the home page by the brand of the common header, without a back arrow', async () => {
    await loadPage();

    expect(document.querySelector('.site-header .brand').getAttribute('href')).toBe('/');
    expect(document.querySelector('.back-button')).toBeNull();
    expect(document.querySelector('.code-intro .eyebrow').textContent).toBe('Rejoindre une partie');
  });

  it('opens the rules from « Règles » in the header', async () => {
    await loadPage();

    document.querySelector('.site-header [data-open-rules]').click();

    expect(document.querySelector('.rules-dialog').hasAttribute('open')).toBe(true);
  });

  it('names the field by the title of the page, and describes it', async () => {
    await loadPage();

    expect(getInput().getAttribute('aria-labelledby')).toBe('code-title');
    expect(document.querySelector('#code-title').textContent).toBe('Saisis le code');
    expect(getInput().getAttribute('aria-describedby')).toBe('code-help');
  });

  it('runs without its elements', async () => {
    const page = new DOMParser().parseFromString('<p>Vide</p>', 'text/html');
    document.body.innerHTML = page.body.innerHTML;
    const addListener = vi.spyOn(document, 'addEventListener');
    vi.resetModules();
    await import('./code.js');
    const [, onPageLoaded] = addListener.mock.calls.find(([type]) => type === 'DOMContentLoaded');
    addListener.mockRestore();

    expect(() => onPageLoaded()).not.toThrow();
  });
});
