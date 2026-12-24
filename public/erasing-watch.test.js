// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { HELD_EVENTS_DELAY_MS } from './constants.js';
import { watchErasing, watchKeptValue } from './erasing-watch.js';
import { reloadPage } from './navigation.js';
import hidePage from './test-utils/hide-page.js';
import showPage from './test-utils/show-page.js';

vi.mock('./navigation.js', () => ({ reloadPage: vi.fn() }));

/** The listeners that the page of a test added to the window, which the next test must not run. */
const pageListeners = [];

/**
 * Starts the watch, as a page does once it is loaded.
 * @param {() => void} [start] - What the page starts, `watchErasing` by default.
 */
const loadPage = (start = watchErasing) => {
  const addListener = vi.spyOn(window, 'addEventListener');
  start();
  pageListeners.push(...addListener.mock.calls);
  addListener.mockRestore();
};

/** Tells the page that a storage was emptied from another page, as the browser does. */
const tellEmptied = () => {
  window.dispatchEvent(new StorageEvent('storage', { key: null }));
};

/** Erases everything that the browser keeps, as the privacy page does. */
const erase = () => {
  localStorage.clear();
  sessionStorage.clear();
};

beforeEach(() => {
  erase();
  vi.mocked(reloadPage).mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  pageListeners.splice(0).forEach(([type, listener]) => {
    window.removeEventListener(type, listener);
  });
});

describe('a page that Back shows again', () => {
  it.each([
    ['localStorage', () => localStorage],
    ['sessionStorage', () => sessionStorage],
  ])('is loaded again when a key of %s was erased', (_name, getStorage) => {
    getStorage().setItem('connect-four:kept', '1');
    loadPage();
    hidePage();
    erase();

    showPage();

    expect(reloadPage).toHaveBeenCalledOnce();
  });

  it('is loaded again when one key alone is gone', () => {
    localStorage.setItem('connect-four:gone', '1');
    localStorage.setItem('connect-four:kept', '1');
    loadPage();
    hidePage();
    localStorage.removeItem('connect-four:gone');

    showPage();

    expect(reloadPage).toHaveBeenCalledOnce();
  });

  it('is loaded again for a key kept after the page was loaded', () => {
    loadPage();
    localStorage.setItem('connect-four:kept', '1');
    hidePage();
    erase();

    showPage();

    expect(reloadPage).toHaveBeenCalledOnce();
  });

  it.each([
    ['nothing changed', () => {}],
    ['a value changed', () => localStorage.setItem('connect-four:kept', '2')],
    ['a key was added', () => localStorage.setItem('connect-four:added', '1')],
  ])('stays as it was when %s', (_case, change) => {
    localStorage.setItem('connect-four:kept', '1');
    loadPage();
    hidePage();
    change();

    showPage();

    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('stays as it was when the browser kept nothing, also after an erasing', () => {
    loadPage();
    hidePage();
    erase();

    showPage();

    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('is not loaded twice: a page that the browser has just loaded is up to date', () => {
    localStorage.setItem('connect-four:kept', '1');
    loadPage();
    hidePage();
    erase();

    showPage({ isFromCache: false });

    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('compares with what the browser kept when the page last went away', () => {
    localStorage.setItem('connect-four:kept', '1');
    loadPage();
    hidePage();
    showPage();
    localStorage.removeItem('connect-four:kept');
    hidePage();

    showPage();

    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('is loaded again when the player left before the first new load ended', () => {
    localStorage.setItem('connect-four:kept', '1');
    loadPage();
    hidePage();
    erase();
    showPage();
    hidePage();

    showPage();

    expect(reloadPage).toHaveBeenCalledTimes(2);
  });

  it('keeps nothing of its own in the browser', () => {
    loadPage();
    hidePage();
    showPage();

    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
  });
});

describe('the seat of an online game that goes away without an erasing', () => {
  const SEAT_KEY = 'connect-four:seat:K7M2QX';

  beforeEach(() => {
    localStorage.setItem(SEAT_KEY, '{}');
    localStorage.setItem('connect-four:kept', '1');
  });

  it.each([
    ['shows no online game', undefined],
    ['has no code yet', { getSeatCode: () => null }],
    ['shows another game', { getSeatCode: () => 'AAAAAA' }],
  ])('leaves alone a page that %s', (_case, params) => {
    loadPage(() => watchErasing(params));
    hidePage();
    localStorage.removeItem(SEAT_KEY);

    showPage();

    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('loads the page of its game again, whose code came after the watch started', () => {
    let code = null;
    loadPage(() => watchErasing({ getSeatCode: () => code }));
    code = 'K7M2QX';
    hidePage();
    localStorage.removeItem(SEAT_KEY);

    showPage();

    expect(reloadPage).toHaveBeenCalledOnce();
  });

  it('does not hide an erasing: the page is loaded again for the other keys', () => {
    loadPage();
    hidePage();
    erase();

    showPage();

    expect(reloadPage).toHaveBeenCalledOnce();
  });
});

describe('watchKeptValue', () => {
  const KEY = 'connect-four:kept';
  const onChange = vi.fn();

  /** Starts the watch of the value of the key. */
  const startWatch = () => watchKeptValue({
    readValue: () => localStorage.getItem(KEY), onChange,
  });

  beforeEach(() => {
    onChange.mockReset();
    localStorage.setItem(KEY, 'before');
    loadPage(startWatch);
    hidePage();
  });

  it('gives both values when Back shows the page after a change', () => {
    localStorage.setItem(KEY, 'after');
    showPage();

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ previousValue: 'before', value: 'after' });
  });

  it('says nothing when the value is the same, also erased then kept again', () => {
    erase();
    localStorage.setItem(KEY, 'before');
    showPage();

    expect(onChange).not.toHaveBeenCalled();
  });

  it('says nothing on a page that the browser has just loaded', () => {
    localStorage.setItem(KEY, 'after');
    showPage({ isFromCache: false });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('compares with the last time that the page went away', () => {
    localStorage.setItem(KEY, 'after');
    showPage();
    hidePage();
    showPage();

    expect(onChange).toHaveBeenCalledOnce();
  });

  it('says nothing once the browser refuses the storage', () => {
    vi.stubGlobal('localStorage', null);
    showPage();

    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('the other listeners of a page that Back shows again', () => {
  /** What the page does by itself when the browser shows it, such as the move of the computer. */
  const onPageShow = vi.fn();

  beforeEach(() => {
    onPageShow.mockReset();
    localStorage.setItem('connect-four:kept', '1');
    loadPage();
    window.addEventListener('pageshow', onPageShow);
    pageListeners.push(['pageshow', onPageShow]);
    hidePage();
  });

  it('do nothing on a page about to be loaded again', () => {
    erase();
    showPage();

    expect(onPageShow).not.toHaveBeenCalled();
  });

  it('run when nothing was erased', () => {
    showPage();

    expect(onPageShow).toHaveBeenCalledOnce();
  });
});

describe('a storage that the browser refuses', () => {
  /** A storage whose every use fails. */
  const REFUSED_STORAGE = {
    get length() { throw new Error('blocked'); },
    getItem: () => { throw new Error('blocked'); },
  };

  it.each([
    ['is missing', null],
    ['throws', REFUSED_STORAGE],
  ])('neither fails nor loads the page again when it %s', (_case, storage) => {
    vi.stubGlobal('localStorage', storage);
    vi.stubGlobal('sessionStorage', storage);
    loadPage();

    expect(() => {
      hidePage();
      showPage();
    }).not.toThrow();
    expect(reloadPage).not.toHaveBeenCalled();
  });

  it.each([
    ['is missing', null],
    ['throws', REFUSED_STORAGE],
  ])('says nothing of an erasing when it %s only once Back shows the page', (_case, storage) => {
    localStorage.setItem('connect-four:kept', '1');
    loadPage();
    hidePage();
    vi.stubGlobal('localStorage', storage);

    showPage();

    expect(reloadPage).not.toHaveBeenCalled();
  });
});

describe('a key erased, then kept again', () => {
  /** Sets the clock that the page reads. */
  const setClock = (nowMs) => vi.spyOn(performance, 'now').mockReturnValue(nowMs);

  /** When the browser shows the page again. */
  const SHOWN_AT_MS = 5000;

  beforeEach(() => {
    localStorage.setItem('connect-four:kept', 'before');
    loadPage();
  });

  it('loads the page again, by the event that the browser held back', () => {
    hidePage();
    erase();
    localStorage.setItem('connect-four:kept', 'after');
    setClock(SHOWN_AT_MS);
    showPage();
    expect(reloadPage).not.toHaveBeenCalled();

    setClock(SHOWN_AT_MS + HELD_EVENTS_DELAY_MS - 1);
    tellEmptied();

    expect(reloadPage).toHaveBeenCalledOnce();
  });

  it('leaves alone a page back on the screen for a while', () => {
    hidePage();
    setClock(SHOWN_AT_MS);
    showPage();

    setClock(SHOWN_AT_MS + HELD_EVENTS_DELAY_MS);
    tellEmptied();

    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('leaves alone a page open in another tab, which never went away', () => {
    erase();
    tellEmptied();

    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('leaves alone a page that Back shows when another key changed', () => {
    hidePage();
    showPage();
    window.dispatchEvent(new StorageEvent('storage', { key: 'connect-four:kept', newValue: '2' }));

    expect(reloadPage).not.toHaveBeenCalled();
  });
});

describe('the pages that load what the browser keeps', () => {
  /** The code of the browser, by its path. */
  const MODULES = import.meta.glob(['./*.js', '!./*.test.js'], { query: '?raw', import: 'default', eager: true });

  /** The pages, those that the server writes included, by their path. */
  const PAGES = import.meta.glob(['./*.html', '../routes/*.js', '!../routes/*.test.js'], { query: '?raw', import: 'default', eager: true });

  /** A script that a page loads, whose first group is the name of its file. */
  const PAGE_SCRIPT = /<script type="module" src="\/?([\w-]+\.js)"/g;

  /** A module that another one loads, whose first group is its path. */
  const IMPORTED_MODULE = /(?:from|import)\s*\(?\s*'(\.\/[\w-]+\.js)'/g;

  /** The function that opens a storage: a module that calls it reads or writes what is kept. */
  const STORAGE_READER = /\bgetPageStorage\(/;

  /** The module that holds this function, and empties the storages without showing them. */
  const STORAGE_MODULE = './browser-storage.js';

  /** @returns {string[]} The scripts that the pages load. */
  const listPageScripts = () => [...new Set(Object.values(PAGES)
    .flatMap((source) => [...source.matchAll(PAGE_SCRIPT)].map(([, file]) => `./${file}`)))].sort();

  /**
   * Lists the modules that a script loads, itself included.
   * @param {string} file - The path of the script.
   * @param {Set<string>} [found] - The modules found so far.
   * @returns {string[]} Their paths.
   */
  const listLoadedModules = (file, found = new Set()) => {
    if (found.has(file)) return [];

    found.add(file);
    [...(MODULES[file] ?? '').matchAll(IMPORTED_MODULE)]
      .forEach(([, importedFile]) => listLoadedModules(importedFile, found));
    return [...found];
  };

  /**
   * @param {string} file - The path of a module.
   * @returns {boolean} Whether it reads or writes what the browser keeps.
   */
  const isKeptDataModule = (file) => file !== STORAGE_MODULE && STORAGE_READER.test(MODULES[file]);

  /** @returns {string[]} The scripts of the pages that load a module of what the browser keeps. */
  const listKeptDataScripts = () => listPageScripts()
    .filter((file) => listLoadedModules(file).some(isKeptDataModule));

  it('are the home page, the two games that keep something and the page of the components', () => {
    expect(listKeptDataScripts()).toEqual([
      './computer.js', './design.js', './home.js', './play.js',
    ]);
  });

  it('finds the scripts of every page', () => {
    expect(listPageScripts()).toEqual([
      './code.js', './computer.js', './design.js', './home.js', './legal-notice.js', './main.js',
      './not-found.js', './play.js', './privacy.js',
    ]);
  });

  it.each(listKeptDataScripts())('starts the watch first, in %s', (file) => {
    expect(MODULES[file]).toMatch(/\bwatchErasing\([^;]*\);\n\s*startHeader\(\);/);
  });

  it('read what is kept through the module of the storages alone', () => {
    const files = Object.keys(MODULES)
      .filter((file) => /\b(?:localStorage|sessionStorage)\s*[.[]/.test(MODULES[file]));

    expect(files).toEqual([]);
  });
});
