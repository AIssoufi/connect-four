// @vitest-environment jsdom
import {
  afterEach, describe, expect, it, vi,
} from 'vitest';
import NOT_FOUND_PAGE from '../routes/notFoundPage.js';

/**
 * Puts the body of a page in the document, then loads `not-found.js` as a new module and runs
 * what it does once the page is loaded.
 * @param {string} [html] - The page, the page not found by default.
 */
const loadPage = async (html = NOT_FOUND_PAGE) => {
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
  vi.resetModules();
  const { startNotFoundPage } = await import('./not-found.js');
  startNotFoundPage();
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the page not found', () => {
  it('fills the header, and draws an empty board where yellow aims at the fourth column', async () => {
    await loadPage();
    const pictureElem = document.querySelector('.not-found-visual .board-picture');
    const cellElems = Array.from(pictureElem.querySelectorAll('.board .cell'));
    const landingIndex = cellElems.findIndex((cellElem) => cellElem.classList.contains('is-landing'));

    expect(document.querySelector('.site-header .brand')).not.toBeNull();
    expect(pictureElem.classList.contains('current-player-is-yellow')).toBe(true);
    expect(cellElems).toHaveLength(42);
    expect(pictureElem.querySelectorAll('.red-token, .yellow-token')).toHaveLength(0);
    expect(landingIndex).toBe(5 * 7 + 3);
    expect(pictureElem.querySelector('.is-aimed')).toBe(pictureElem.querySelectorAll('.column-strip > *')[3]);
    expect(document.querySelector('.not-found-visual').getAttribute('aria-hidden')).toBe('true');
  });

  it('draws the board once, however often it starts', async () => {
    await loadPage();
    const { startNotFoundPage } = await import('./not-found.js');

    startNotFoundPage();

    expect(document.querySelectorAll('.board-picture')).toHaveLength(1);
  });

  it('leads home with one link, « Retour à l’accueil »', async () => {
    await loadPage();
    const links = Array.from(document.querySelectorAll('main a'));

    expect(links.map((linkElem) => [linkElem.textContent, linkElem.getAttribute('href')]))
      .toEqual([['Retour à l’accueil', '/']]);
  });

  it('does nothing more on a page without the box of the board', async () => {
    await expect(loadPage('<main>Rien</main>')).resolves.toBeUndefined();

    expect(document.querySelector('.board-picture')).toBeNull();
  });
});
