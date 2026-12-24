// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { watchNicknameField } from './nickname-field.js';
import { ONLINE_SELECTORS, STORAGE_KEYS } from './online-constants.js';
import { saveNickname } from './seat-store.js';
import hidePage from './test-utils/hide-page.js';
import showPage from './test-utils/show-page.js';

/** The listeners that the page of a test added to the window, which the next test must not run. */
const pageListeners = [];

/** @returns {HTMLInputElement} The field of the nickname. */
const getInput = () => document.querySelector(ONLINE_SELECTORS.nicknameInput);

/** @returns {string|null} The erasing mark that the browser keeps, `null` for none. */
const readMark = () => localStorage.getItem(STORAGE_KEYS.erasingMark);

/** Erases everything, as « Effacer de ce navigateur » does. */
const eraseEverything = () => {
  localStorage.clear();
  sessionStorage.clear();
};

/**
 * Builds a `localStorage` that keeps nothing more.
 * @param {(name: string) => void} setItem - What each write does instead.
 * @returns {Pick<Storage, 'length' | 'getItem' | 'setItem'>} The storage, which reads the real one.
 */
const buildFullStorage = (setItem) => {
  const storage = localStorage;
  return {
    get length() { return storage.length; },
    getItem: (key) => storage.getItem(key),
    setItem,
  };
};

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<input id="nickname">';
  const addListener = vi.spyOn(window, 'addEventListener');
  watchNicknameField();
  pageListeners.push(...addListener.mock.calls);
  addListener.mockRestore();
  saveNickname({ nickname: 'Samira' });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  pageListeners.splice(0).forEach(([type, listener]) => {
    window.removeEventListener(type, listener);
  });
});

describe('the nickname field of a page that Back shows again', () => {
  it.each([
    ['another nickname', 'Samira', 'Karim', 'Karim'],
    ['another nickname, over a last space', 'Samira ', 'Karim', 'Karim'],
    ['no nickname any more', 'Samira', '', ''],
    ['the same nickname, and its last space', 'Samira ', 'Samira', 'Samira '],
    ['what was typed but not kept', 'Zoé', 'Karim', 'Zoé'],
  ])('shows %s', (_case, shown, kept, expected) => {
    getInput().value = shown;
    hidePage();
    saveNickname({ nickname: kept });

    showPage();

    expect(getInput().value).toBe(expected);
  });

  it('may be missing', () => {
    document.body.innerHTML = '';
    hidePage();
    saveNickname({ nickname: 'Karim' });

    expect(() => showPage()).not.toThrow();
  });
});

describe('a text of the nickname field that the browser does not keep', () => {
  it.each([
    ['the nickname kept since', 'Samira', 'Samira B', 'Karim', 'Karim'],
    ['nothing when no nickname was kept since', 'Samira', 'Samira B', '', ''],
    ['nothing when none was ever kept', '', 'Samira', '', ''],
    ['the nickname kept since, when none was before', '', 'Samira', 'Karim', 'Karim'],
    ['the nickname kept since, over an emptied field', 'Samira', '', 'Karim', 'Karim'],
    ['the same nickname kept again', 'Samira', 'Samira B', 'Samira', 'Samira'],
    ['nothing over spaces, which would hide the example', '', '  ', '', ''],
  ])('gives way after an erasing to %s', (_case, keptBefore, typed, keptSince, expected) => {
    saveNickname({ nickname: keptBefore });
    getInput().value = typed;
    hidePage();
    eraseEverything();
    saveNickname({ nickname: keptSince });

    showPage();

    expect(getInput().value).toBe(expected);
  });

  it.each([
    ['a nickname was kept', 'Samira'],
    ['none was', ''],
  ])('stays each time that Back shows the page when nothing was erased and %s', (_case, kept) => {
    saveNickname({ nickname: kept });
    getInput().value = 'Zoé';

    hidePage();
    showPage();
    hidePage();
    showPage();

    expect(getInput().value).toBe('Zoé');
  });

  it('gives way to an erasing made after a first return', () => {
    getInput().value = 'Samira B';
    hidePage();
    showPage();
    hidePage();
    eraseEverything();

    showPage();

    expect(getInput().value).toBe('');
  });

  it('gives way after an erasing even when another page left its own mark since', () => {
    vi.useFakeTimers();
    getInput().value = 'Samira B';
    hidePage();
    const ownMark = readMark();
    eraseEverything();
    vi.advanceTimersByTime(1);
    localStorage.setItem(STORAGE_KEYS.erasingMark, String(Date.now()));
    expect(readMark()).not.toBe(ownMark);

    showPage();

    expect(getInput().value).toBe('');
  });

  it('stays when what is typed after an erasing is left in its turn', () => {
    getInput().value = 'Samira B';
    hidePage();
    eraseEverything();
    showPage();
    getInput().value = 'Paul';
    hidePage();

    showPage();

    expect(getInput().value).toBe('Paul');
  });

  it('is never written in the browser, which keeps a mark without it', () => {
    getInput().value = 'Samira B';

    hidePage();

    expect(readMark()).toMatch(/^\d+$/);
    expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }])).not.toContain('Samira B');
  });

  it('shares the mark of another page, which stays after the return', () => {
    localStorage.setItem(STORAGE_KEYS.erasingMark, '1');
    getInput().value = 'Samira B';

    hidePage();
    expect(readMark()).toBe('1');
    showPage();

    expect(readMark()).toBe('1');
  });

  it('leaves the storage empty when Back shows the page after an erasing', () => {
    getInput().value = 'Samira B';
    hidePage();
    eraseEverything();

    showPage();
    hidePage();

    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
  });

  it.each([
    ['the field shows the nickname kept', () => { getInput().value = 'Samira'; }],
    ['the page shows no field', () => { getInput().hidden = true; }],
    ['the view of the field is hidden', () => {
      document.body.innerHTML = '<section hidden><input id="nickname" value="Zoé"></section>';
    }],
    ['the page has no field', () => { document.body.innerHTML = ''; }],
  ])('leaves no mark when %s', (_case, arrange) => {
    arrange();

    hidePage();

    expect(readMark()).toBeNull();
  });

  it('leaves no mark when the browser does not put the page in its cache', () => {
    getInput().value = 'Samira B';

    hidePage({ isToCache: false });

    expect(readMark()).toBeNull();
  });

  it('is left alone on a page that the browser loads', () => {
    getInput().value = 'Samira B';
    hidePage();
    eraseEverything();

    showPage({ isFromCache: false });

    expect(getInput().value).toBe('Samira B');
  });

  it.each([
    ['is missing', () => null],
    ['is full', () => buildFullStorage(() => { throw new Error('full'); })],
    ['drops what it is given', () => buildFullStorage(() => {})],
  ])('stays when the storage %s, which tells no erasing', (_case, buildStorage) => {
    vi.stubGlobal('localStorage', buildStorage());
    getInput().value = 'Samira B';

    expect(() => hidePage()).not.toThrow();
    expect(() => showPage()).not.toThrow();

    expect(getInput().value).toBe('Samira B');
  });

  it('stays when the storage is refused while the page is away', () => {
    getInput().value = 'Samira B';
    hidePage();
    vi.stubGlobal('localStorage', null);

    showPage();

    expect(getInput().value).toBe('Samira B');
  });
});
