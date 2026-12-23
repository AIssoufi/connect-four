// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { forgetBrowserData, getPageStorage, isBrowserDataOpen } from './browser-storage.js';
import {
  readScore, readStoredSettings, recordWin, resolveSettings, storeSettings,
} from './computer-settings.js';
import { DEFAULT_COMPUTER_SETTINGS } from './computer-constants.js';
import { STORAGE_NAMES } from './constants.js';
import {
  readNickname, readSeat, saveNickname, saveSeat,
} from './seat-store.js';

const CODE = 'K7M2QX';

/** The code that runs in the browser and on the server, by its path, without the tests. */
const SITE_SOURCES = Object.entries({
  ...import.meta.glob(['./**/*.{js,html}', '!./**/*.test.js'], { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob(['../{routes,worker}/**/*.js', '!../**/*.test.js'], { query: '?raw', import: 'default', eager: true }),
});

/** The other places where a site can keep something in a browser, which nothing here empties. */
const OTHER_BROWSER_STORES = /document\.cookie|cookieStore|set-cookie|\.cookie\(|indexedDB|\bcaches\.\w+\(|serviceWorker|navigator\.storage|clear-site-data/i;

/** @returns {number} How many keys the two storages of the browser hold. */
const countKeptKeys = () => localStorage.length + sessionStorage.length;

/** Keeps in the browser everything that the site keeps, through the functions of the pages. */
const keepEverything = () => {
  saveNickname({ nickname: 'Karim' });
  saveSeat({ code: CODE, seat: 'red', seatKey: 'red-key' });
  saveSeat({ code: 'ABCDEF', seat: 'yellow', seatKey: 'yellow-key' });
  storeSettings({ settings: { level: 'hard', first: 'computer' } });
  recordWin({ level: 'hard', winner: 'you' });
};

/**
 * Builds a storage that lets the page look into it, but does not empty itself.
 * @param {() => void} clear - What `clear` does instead.
 * @returns {Pick<Storage, 'length' | 'clear'>} The storage, which holds one key.
 */
const buildStubbornStorage = (clear) => ({ length: 1, clear });

/** A storage that the browser gives, but whose every use it refuses. */
const REFUSED_STORAGE = {
  get length() { throw new Error('blocked'); },
  clear: () => { throw new Error('blocked'); },
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getPageStorage', () => {
  it('finds each storage of the site by its name', () => {
    expect(getPageStorage(STORAGE_NAMES.local)).toBe(localStorage);
    expect(getPageStorage(STORAGE_NAMES.session)).toBe(sessionStorage);
  });

  it.each([undefined, null, '', 'unknownStorage'])('gives null for the name %j', (name) => {
    expect(getPageStorage(name)).toBeNull();
  });

  it('gives null when the browser refuses the storage', () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, STORAGE_NAMES.local);
    Object.defineProperty(globalThis, STORAGE_NAMES.local, {
      configurable: true,
      get: () => { throw new Error('SecurityError'); },
    });

    const storage = getPageStorage(STORAGE_NAMES.local);
    const isOpen = isBrowserDataOpen();
    Object.defineProperty(globalThis, STORAGE_NAMES.local, descriptor);

    expect(storage).toBeNull();
    expect(isOpen).toBe(false);
  });
});

describe('isBrowserDataOpen', () => {
  it('is true for the storages of the page, empty or not', () => {
    expect(isBrowserDataOpen()).toBe(true);
    keepEverything();
    expect(isBrowserDataOpen()).toBe(true);
  });

  it.each([
    ['missing', null],
    ['refused', REFUSED_STORAGE],
    ['not a storage', {}],
  ])('is false as soon as one storage is %s', (_case, storage) => {
    expect(isBrowserDataOpen([localStorage, storage])).toBe(false);
    expect(isBrowserDataOpen([storage, sessionStorage])).toBe(false);
  });
});

describe('forgetBrowserData', () => {
  it('erases the nickname, the settings, the score and every seat at once', () => {
    keepEverything();

    expect(forgetBrowserData()).toBe(true);

    expect(countKeptKeys()).toBe(0);
    expect(readNickname()).toBe('');
    expect(readSeat({ code: CODE })).toBeNull();
    expect(readSeat({ code: 'ABCDEF' })).toBeNull();
    expect(readStoredSettings()).toEqual({ level: null, first: null });
    expect(resolveSettings({ search: '' })).toEqual(DEFAULT_COMPUTER_SETTINGS);
    expect(readScore({ level: 'hard' })).toEqual({ you: 0, computer: 0 });
  });

  it('answers the same when there is nothing to erase, and a second time', () => {
    expect(forgetBrowserData()).toBe(true);
    expect(forgetBrowserData()).toBe(true);
    expect(countKeptKeys()).toBe(0);
  });

  it('erases a key that it does not know, such as one added later', () => {
    localStorage.setItem('connect-four:added-later', '1');
    sessionStorage.setItem('another-name', '1');

    expect(forgetBrowserData()).toBe(true);
    expect(countKeptKeys()).toBe(0);
  });

  it.each([
    ['missing', null],
    ['refused', REFUSED_STORAGE],
  ])('erases nothing and says so when one storage is %s', (_case, storage) => {
    keepEverything();
    const keptKeys = countKeptKeys();

    expect(forgetBrowserData([localStorage, storage])).toBe(false);
    expect(countKeptKeys()).toBe(keptKeys);
  });

  it.each([
    ['throws', () => { throw new Error('blocked'); }],
    ['leaves something', () => {}],
  ])('never says that it erased everything when a storage %s', (_case, clear) => {
    expect(forgetBrowserData([buildStubbornStorage(clear), sessionStorage])).toBe(false);
    expect(forgetBrowserData([localStorage, buildStubbornStorage(clear)])).toBe(false);
  });
});

describe('what the site keeps in a browser', () => {
  it('reads the code of the pages and of the server', () => {
    const files = SITE_SOURCES.map(([file]) => file);

    expect(files).toEqual(expect.arrayContaining([
      './seat-store.js', './computer-settings.js', './privacy.html', '../worker/answerRequest.js',
      '../routes/createApp.js',
    ]));
  });

  // The erasing empties the two storages alone: anything kept elsewhere would stay behind it.
  it('is in the two storages that the privacy page empties, and nowhere else', () => {
    const files = SITE_SOURCES
      .filter(([, source]) => OTHER_BROWSER_STORES.test(source))
      .map(([file]) => file);

    expect(files).toEqual([]);
  });

  it.each([
    'document.cookie = "a=1"', 'response.cookie("a", 1)', "headers.append('Set-Cookie', 'a=1')",
    "indexedDB.open('games')", "caches.open('v1')", "navigator.serviceWorker.register('/sw.js')",
  ])('would be found elsewhere: %s', (source) => {
    expect(source).toMatch(OTHER_BROWSER_STORES);
  });
});
