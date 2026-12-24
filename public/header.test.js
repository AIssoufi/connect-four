// @vitest-environment jsdom
import {
  afterEach, describe, expect, it, vi,
} from 'vitest';
import NOT_FOUND_PAGE from '../routes/notFoundPage.js';
import { HEADER_ITEMS, HEADER_ITEMS_BY_PAGE, HEADER_PAGES } from './constants.js';

/** Every HTML page of `public/`, by its path from this folder, such as `./index.html`. */
const PUBLIC_PAGES = import.meta.glob('./**/*.html', { query: '?raw', import: 'default', eager: true });

/** The scripts of `public/`, by their path from this folder, to read what each page starts. */
const PUBLIC_SCRIPTS = import.meta.glob('./*.js', { query: '?raw', import: 'default', eager: true });

/**
 * The page that each file of the site names in its header: every HTML page of `public/`, and
 * the page not found, which the Worker answers from `routes/notFoundPage.js`. A new page fails
 * the tests until it gets the header and a line here.
 */
const PAGE_NAMES = {
  './index.html': HEADER_PAGES.home,
  './local.html': HEADER_PAGES.local,
  './computer.html': HEADER_PAGES.computer,
  './play.html': HEADER_PAGES.online,
  './code.html': HEADER_PAGES.code,
  './api/v1/index.html': HEADER_PAGES.api,
  './design.html': HEADER_PAGES.design,
  './privacy.html': HEADER_PAGES.privacy,
  './legal-notice.html': HEADER_PAGES.legalNotice,
  'routes/notFoundPage.js': HEADER_PAGES.notFound,
};

/** Every page of the site with its HTML, the page not found included. */
const SITE_PAGES = [
  ...Object.entries(PUBLIC_PAGES).map(([file, html]) => ({ file, html })),
  { file: 'routes/notFoundPage.js', html: NOT_FOUND_PAGE },
];

/** The name of the GitHub link for screen readers: its label, then what it leads to. */
const GITHUB_NAME = 'GitHub, code source du jeu';

/**
 * The items of the header of each page, after the brand, in the order that the design system gives
 * (M1, M2): what a screen reader reads of each, or `pill` for the presence pill, which screen
 * readers skip.
 */
const EXPECTED_ITEMS = {
  [HEADER_PAGES.home]: ['Règles du jeu', GITHUB_NAME],
  [HEADER_PAGES.local]: ['Règles du jeu', GITHUB_NAME, 'Nouvelle partie'],
  [HEADER_PAGES.computer]: ['Règles du jeu', GITHUB_NAME, 'Nouvelle partie'],
  [HEADER_PAGES.online]: ['pill', 'Règles du jeu', GITHUB_NAME, 'Annuler', 'Quitter'],
  [HEADER_PAGES.code]: ['Règles du jeu', GITHUB_NAME],
  [HEADER_PAGES.notFound]: ['Règles du jeu', GITHUB_NAME],
  [HEADER_PAGES.api]: ['Règles du jeu', GITHUB_NAME],
  [HEADER_PAGES.design]: ['Règles du jeu', GITHUB_NAME],
  [HEADER_PAGES.privacy]: ['Règles du jeu', GITHUB_NAME],
  [HEADER_PAGES.legalNotice]: ['Règles du jeu', GITHUB_NAME],
};

/**
 * @param {string} html - A page.
 * @returns {Document} The page, parsed without running its scripts.
 */
const parsePage = (html) => new DOMParser().parseFromString(html, 'text/html');

/**
 * @param {Element} elem - An element.
 * @returns {string} Its text, its spaces joined, as a screen reader reads it.
 */
const readName = (elem) => elem.textContent.replace(/\s+/g, ' ').trim();

/**
 * @param {Element} itemElem - An item of the header.
 * @returns {string} What the test expects of it: `pill`, or its name.
 */
const describeItem = (itemElem) => (
  itemElem.classList.contains('connection-pill') ? 'pill' : readName(itemElem)
);

/**
 * Puts the body of a page in the document, without its scripts, then loads `header.js` as a new
 * module and fills the header.
 * @param {string} html - The page.
 */
const loadHeader = async (html) => {
  document.body.innerHTML = parsePage(html).body.innerHTML;
  vi.resetModules();
  const { startHeader } = await import('./header.js');
  startHeader();
};

/** @returns {HTMLElement[]} The items of the header after the brand. */
const getItems = () => Array.from(document.querySelectorAll('.site-header .header-actions > *'));

afterEach(() => {
  document.body.innerHTML = '';
});

describe.each(SITE_PAGES)('the page $file', ({ file, html }) => {
  const page = PAGE_NAMES[file];

  it('is a page that the site knows', () => {
    expect(Object.values(HEADER_PAGES)).toContain(page);
  });

  it('has one header, the common one, before its content', () => {
    const { body } = parsePage(html);
    const headers = body.querySelectorAll('header');
    const contentElem = body.querySelector('main, [data-view]');

    expect(headers).toHaveLength(1);
    expect(headers[0].className).toBe('site-header');
    expect(headers[0].dataset.headerPage).toBe(page);
    expect(headers[0].childElementCount).toBe(0);
    expect(headers[0].compareDocumentPosition(contentElem))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('loads the styles of the rules, and a script that fills the header', () => {
    const pageDocument = parsePage(html);
    const stylesheets = Array.from(pageDocument.querySelectorAll('link[rel="stylesheet"]'))
      .map((linkElem) => linkElem.getAttribute('href').replace(/^\//, ''));
    const scripts = Array.from(pageDocument.querySelectorAll('script[type="module"]'))
      .map((scriptElem) => PUBLIC_SCRIPTS[`./${scriptElem.getAttribute('src').replace(/^\//, '')}`]);

    expect(stylesheets).toContain('rules.css');
    expect(scripts).toHaveLength(1);
    expect(scripts[0]).toMatch(/import \{ startHeader \} from '\.\/header\.js';/);
    expect(scripts[0]).toMatch(/startHeader\b/);
  });

  it('fills its header with the brand, then its items in their order', async () => {
    await loadHeader(html);
    const brandElem = document.querySelector('.site-header > .brand');

    expect(document.querySelector('.site-header').firstElementChild).toBe(brandElem);
    expect(brandElem.getAttribute('href')).toBe('/');
    expect(readName(brandElem)).toBe('Puissance 4');
    expect(brandElem.getAttribute('aria-label')).toBe('Puissance 4, accueil');
    expect(brandElem.querySelectorAll('.brand-logo circle')).toHaveLength(4);
    expect(getItems().map(describeItem)).toEqual(EXPECTED_ITEMS[page]);
  });

  it('opens the rules from « Règles »', async () => {
    await loadHeader(html);

    document.querySelector('.site-header [data-open-rules]').click();

    expect(document.querySelector('.rules-dialog').hasAttribute('open')).toBe(true);
  });
});

describe('the header', () => {
  it('links « GitHub » to the code of the game, with its filled mark', async () => {
    await loadHeader('<header class="site-header" data-header-page="home"></header>');
    const githubElem = getItems().find((itemElem) => readName(itemElem) === GITHUB_NAME);

    expect(githubElem.tagName).toBe('A');
    expect(githubElem.getAttribute('href')).toBe('https://github.com/AIssoufi/connect-four');
    expect(githubElem.querySelector('svg').getAttribute('fill')).toBe('currentColor');
    expect(githubElem.querySelector('svg').hasAttribute('stroke')).toBe(false);
    expect(githubElem.querySelector('.visually-hidden').textContent).toBe(', code source du jeu');
  });

  it('draws the logo without the markers of the tokens (J2)', async () => {
    await loadHeader('<header class="site-header" data-header-page="home"></header>');
    const diskElems = Array.from(document.querySelectorAll('.brand-logo circle'));

    expect(diskElems.map((diskElem) => diskElem.getAttribute('class')))
      .toEqual(['logo-red', 'logo-yellow', 'logo-yellow', 'logo-red']);
    expect(document.querySelector('.brand-logo').getAttribute('aria-hidden')).toBe('true');
  });

  it('gives the online page « Annuler » and « Quitter » hidden, for the page to show one', async () => {
    await loadHeader('<header class="site-header" data-header-page="online"></header>');

    expect(document.querySelector('#cancel-invite').hidden).toBe(true);
    expect(document.querySelector('#cancel-invite').getAttribute('href')).toBe('/');
    expect(document.querySelector('#leave-game').hidden).toBe(true);
    expect(document.querySelector('#leave-game').getAttribute('aria-haspopup')).toBe('dialog');
    expect(document.querySelector('#connection-pill').getAttribute('aria-hidden')).toBe('true');
  });

  it('gives the local game « Nouvelle partie », a button', async () => {
    await loadHeader('<header class="site-header" data-header-page="local"></header>');

    expect(document.querySelector('#new-game').tagName).toBe('BUTTON');
    expect(document.querySelector('#new-game').type).toBe('button');
  });

  it.each([
    ['an unknown page', 'nowhere'],
    ['no page', null],
    ['a name of the prototype of an object', '__proto__'],
  ])('gives %s the items of a page without an action', async (_case, page) => {
    const pageAttribute = page === null ? 'data-header-page' : `data-header-page="${page}"`;
    await loadHeader(`<header class="site-header" ${pageAttribute}></header>`);

    expect(getItems().map(describeItem)).toEqual(['Règles du jeu', GITHUB_NAME]);
  });

  it('leaves a header already filled as it is', async () => {
    await loadHeader('<header class="site-header" data-header-page="home"><a href="/">Ici</a></header>');

    expect(document.querySelector('.site-header').innerHTML).toBe('<a href="/">Ici</a>');
  });

  it('does nothing on a page without a header', async () => {
    await expect(loadHeader('<main>Rien</main>')).resolves.toBeUndefined();

    expect(document.body.innerHTML).toBe('<main>Rien</main>');
  });

  it('builds the items of every page that HEADER_ITEMS_BY_PAGE lists, from its items alone', () => {
    const knownItems = Object.values(HEADER_ITEMS);

    Object.values(HEADER_ITEMS_BY_PAGE).flat().forEach((item) => {
      expect(knownItems).toContain(item);
    });
    expect(Object.keys(HEADER_ITEMS_BY_PAGE).sort()).toEqual(Object.values(HEADER_PAGES).sort());
  });
});
