// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { DESIGN_LAYOUTS, DESIGN_PAGES } from './design-constants.js';
import { DESIGN_SECTIONS } from './design-specimens.js';
import {
  buildSection, buildState, readPage, renderTokens, startDesignPage,
} from './design.js';

/** The pages of the site that the page of the components reads, by their path in this folder. */
const PAGE_FILES = import.meta.glob(
  ['./design.html', './index.html', './local.html', './computer.html', './code.html', './play.html'],
  { query: '?raw', import: 'default', eager: true },
);

/**
 * @param {string} route - The path of a page, such as `/local`.
 * @returns {string|undefined} Its HTML, as the site serves it.
 */
const readPageFile = (route) => PAGE_FILES[route === '/' ? './index.html' : `.${route}.html`];

/**
 * Answers the requests of the page as the site does, except for the paths that fail.
 * @param {string[]} [failingRoutes] - The paths that the site does not serve.
 * @returns {import('vitest').Mock} The replacement of `fetch`.
 */
const serveSite = (failingRoutes = []) => vi.fn(async (route) => {
  const html = readPageFile(route);
  const isServed = html !== undefined && !failingRoutes.includes(route);
  return { ok: isServed, text: async () => html ?? '' };
});

/**
 * Copies the part of a page, as the states do.
 * @param {Document} source - The page.
 * @returns {Element|null} A copy of its part, or `null` without one.
 */
const copyPart = (source) => {
  const partElem = source.querySelector('.part');
  return partElem ? document.importNode(partElem, true) : null;
};

/**
 * @param {ShadowRoot} shadowRoot - The shadow root of a state.
 * @returns {string[]} The paths of its stylesheets.
 */
const readStylesheets = (shadowRoot) => Array.from(
  shadowRoot.querySelectorAll('link[rel="stylesheet"]'),
  (linkElem) => linkElem.getAttribute('href'),
);

/** Tells every stylesheet of the states that it has loaded. */
const loadStylesheets = () => {
  document.querySelectorAll('.design-frame').forEach((frameElem) => {
    frameElem.shadowRoot.querySelectorAll('link').forEach((linkElem) => {
      linkElem.dispatchEvent(new Event('load'));
    });
  });
};

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('readPage', () => {
  it('reads a page: its parts, the paths of its stylesheets and its icons', async () => {
    vi.stubGlobal('fetch', serveSite());

    const page = await readPage(DESIGN_PAGES.local);

    expect(fetch).toHaveBeenCalledWith('/local');
    expect(page.document.querySelector('[data-player="red"]')).not.toBeNull();
    expect(page.stylesheets).toEqual(['/tokens.css', '/style.css', '/rules.css']);
    expect(page.sprite.querySelectorAll('symbol').length).toBeGreaterThan(0);
  });

  it('reads the stylesheets of a page that names them by an absolute path', async () => {
    vi.stubGlobal('fetch', serveSite());

    const page = await readPage(DESIGN_PAGES.online);

    expect(page.stylesheets).toEqual(['/tokens.css', '/style.css', '/rules.css', '/online.css']);
  });

  it('reads nothing from a page that the site does not serve', async () => {
    vi.stubGlobal('fetch', serveSite([DESIGN_PAGES.code]));

    expect(await readPage(DESIGN_PAGES.code)).toBeNull();
  });

  it('reads nothing when the request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    expect(await readPage(DESIGN_PAGES.home)).toBeNull();
  });
});

describe('buildState', () => {
  const PAGE = {
    document: new DOMParser().parseFromString('<p class="part">Texte</p>', 'text/html'),
    stylesheets: ['/tokens.css', '/style.css'],
    sprite: new DOMParser().parseFromString(
      '<svg class="icon-sprite"><symbol id="icon-x"></symbol></svg>',
      'text/html',
    ).querySelector('svg'),
  };
  const STATE = { name: 'Default', build: copyPart };

  it('draws the state in a shadow root, with the stylesheets of its page, this page last, and its icons', () => {
    const { stateElem, contentElem, shadowRoot } = buildState({ state: STATE, page: PAGE });

    expect(stateElem.tagName).toBe('FIGURE');
    expect(stateElem.querySelector('.design-frame').shadowRoot).toBe(shadowRoot);
    expect(readStylesheets(shadowRoot)).toEqual(['/tokens.css', '/style.css', '/design.css']);
    expect(shadowRoot.querySelector('#icon-x')).not.toBeNull();
    expect(shadowRoot.lastElementChild).toBe(contentElem);
    expect(contentElem.textContent).toBe('Texte');
  });

  it('names the state in English under it', () => {
    const { stateElem } = buildState({ state: STATE, page: PAGE });
    const nameElem = stateElem.querySelector('figcaption');

    expect([nameElem.textContent, nameElem.lang, nameElem.className])
      .toEqual(['Default', 'en', 'design-state-name']);
  });

  it('draws a state without icons when its page has none', () => {
    const { shadowRoot } = buildState({ state: STATE, page: { ...PAGE, sprite: null } });

    expect(shadowRoot.querySelector('svg')).toBeNull();
  });

  it('tells once every stylesheet has loaded or failed', async () => {
    const { shadowRoot, loaded } = buildState({ state: STATE, page: PAGE });
    const onLoaded = vi.fn();
    loaded.then(onLoaded);
    const [first, second, third] = shadowRoot.querySelectorAll('link');

    first.dispatchEvent(new Event('load'));
    second.dispatchEvent(new Event('error'));
    await Promise.resolve();
    expect(onLoaded).not.toHaveBeenCalled();

    third.dispatchEvent(new Event('load'));
    await loaded;
    expect(onLoaded).toHaveBeenCalledOnce();
  });

  it('leaves out a state whose page could not be read, or that the page does not hold', () => {
    expect(buildState({ state: STATE, page: null })).toBeNull();
    expect(buildState({ state: { name: 'Other', build: () => null }, page: PAGE })).toBeNull();
  });
});

describe('buildSection', () => {
  const PAGE = {
    document: new DOMParser().parseFromString('<p class="part">Texte</p>', 'text/html'),
    stylesheets: [],
    sprite: null,
  };
  const SECTION = {
    id: 'mode-list',
    name: 'Mode list',
    layout: DESIGN_LAYOUTS.wide,
    states: [
      { name: 'Default', page: 'home', build: copyPart },
      { name: 'Elsewhere', page: 'code', build: copyPart },
    ],
  };

  it('names the section by the title of its component, in English, under its anchor', () => {
    const { sectionElem } = buildSection({ section: SECTION, pages: { home: PAGE } });
    const titleElem = sectionElem.querySelector('h2');

    expect(sectionElem.id).toBe('design-mode-list');
    expect(sectionElem.className).toBe('design-section design-layout-wide');
    expect(sectionElem.getAttribute('aria-labelledby')).toBe(titleElem.id);
    expect([titleElem.textContent, titleElem.lang]).toEqual(['Mode list', 'en']);
  });

  it('shows the states whose page it could read, then an empty line of tokens', () => {
    const { sectionElem, states, tokensElem } = buildSection({
      section: SECTION, pages: { home: PAGE, code: null },
    });

    expect(states).toHaveLength(1);
    expect([...sectionElem.querySelectorAll('figcaption')].map(({ textContent }) => textContent))
      .toEqual(['Default']);
    expect(sectionElem.lastElementChild).toBe(tokensElem);
    expect([tokensElem.textContent, tokensElem.lang]).toEqual(['', 'en']);
  });
});

describe('renderTokens', () => {
  it('writes the tokens after their label, each as code', () => {
    const tokensElem = document.createElement('p');

    renderTokens({ tokensElem, names: ['--color-text', '--space-4'] });

    expect(tokensElem.firstElementChild.textContent).toBe('Tokens:');
    expect([...tokensElem.querySelectorAll('code')].map(({ textContent }) => textContent))
      .toEqual(['--color-text', '--space-4']);
  });

  it('writes the label alone without tokens, and replaces the tokens written before', () => {
    const tokensElem = document.createElement('p');
    renderTokens({ tokensElem, names: ['--color-text'] });

    renderTokens({ tokensElem, names: [] });

    expect(tokensElem.textContent).toBe('Tokens:');
  });
});

describe('startDesignPage', () => {
  beforeEach(() => {
    document.body.innerHTML = new DOMParser()
      .parseFromString(readPageFile('/design'), 'text/html').body.innerHTML;
  });

  it('is a page of its own, outside the search engines, titled « Composants »', () => {
    const designPage = new DOMParser().parseFromString(readPageFile('/design'), 'text/html');

    expect(designPage.title).toBe('Puissance 4 · Composants');
    expect(designPage.querySelector('meta[name="robots"]').content).toBe('noindex');
    expect(designPage.querySelector('h1').textContent).toBe('Composants');
  });

  it('fills the header, then each section, and stays busy until every stylesheet has loaded', async () => {
    vi.stubGlobal('fetch', serveSite());

    const started = startDesignPage();
    await vi.waitFor(() => {
      expect(document.querySelectorAll('.design-section')).toHaveLength(DESIGN_SECTIONS.length);
    });
    expect(document.querySelector('.site-header .brand')).not.toBeNull();
    expect(document.querySelector('main').getAttribute('aria-busy')).toBe('true');

    loadStylesheets();
    await started;

    expect(document.querySelector('main').hasAttribute('aria-busy')).toBe(false);
    expect([...document.querySelectorAll('.design-section h2')].map(({ textContent }) => textContent))
      .toEqual(DESIGN_SECTIONS.map(({ name }) => name));
    expect(document.querySelectorAll('.design-state'))
      .toHaveLength(DESIGN_SECTIONS.flatMap(({ states }) => states).length);
    document.querySelectorAll('.design-tokens').forEach((tokensElem) => {
      expect(tokensElem.textContent).toBe('Tokens:');
    });
  });

  it('reads each page once', async () => {
    vi.stubGlobal('fetch', serveSite());

    const started = startDesignPage();
    await vi.waitFor(() => {
      expect(document.querySelectorAll('.design-section')).not.toHaveLength(0);
    });
    loadStylesheets();
    await started;

    expect(fetch.mock.calls.map(([route]) => route).sort())
      .toEqual(Object.values(DESIGN_PAGES).sort());
  });

  it('leaves out the states of a page that it cannot read, and shows the others', async () => {
    vi.stubGlobal('fetch', serveSite([DESIGN_PAGES.online]));

    const started = startDesignPage();
    await vi.waitFor(() => {
      expect(document.querySelectorAll('.design-section')).not.toHaveLength(0);
    });
    loadStylesheets();
    await started;

    const dialogSection = document.querySelector('#design-dialog');
    expect(dialogSection.querySelectorAll('.design-state')).toHaveLength(0);
    expect(document.querySelector('#design-board').querySelectorAll('.design-state')).toHaveLength(3);
  });

  it('reads no page without the place of its sections', async () => {
    vi.stubGlobal('fetch', serveSite());
    document.querySelector('#design-sections').remove();

    await startDesignPage();

    expect(fetch).not.toHaveBeenCalled();
  });
});
