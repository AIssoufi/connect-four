// @vitest-environment jsdom
import {
  afterEach, describe, expect, it, vi,
} from 'vitest';
import legalNoticeHtml from './legal-notice.html?raw';
import privacyHtml from './privacy.html?raw';

/**
 * The whole text of the page, which the owner agreed to on 2026-12-24
 * (https://github.com/AIssoufi/connect-four/issues/278). The owner alone changes a word of it.
 */
const AGREED_TEXT = [
  'H1 Mentions légales',
  'P Qui publie Puissance 4, et qui l’héberge.',
  'H2 Éditeur du site',
  'P Puissance 4 est publié par Issoufi Adam, en tant que particulier.',
  'P Directeur de la publication : Issoufi Adam.',
  'H2 Contact',
  'P Pour toute question : contact@issoufi.fr.',
  'H2 Hébergeur',
  'P Cloudflare, Inc., 101 Townsend St., San Francisco, CA 94107, États-Unis. Téléphone : +1 (650) 319-8930.',
];

/** The person who publishes the site, whom both legal pages name. */
const PUBLISHER_NAME = 'Issoufi Adam';

/** The parts of the page that hold its text. */
const TEXT_SELECTOR = 'main :is(h1, h2, h3, p, li)';

/**
 * @param {string} html - A page.
 * @returns {Document} The page, parsed without running its scripts.
 */
const parsePage = (html) => new DOMParser().parseFromString(html, 'text/html');

/**
 * @param {Element} elem - An element.
 * @returns {string} Its text, every run of spaces read as one plain space.
 */
const readText = (elem) => elem.textContent.replace(/\s+/g, ' ').trim();

/**
 * @param {string} html - A page.
 * @returns {string[][]} The text and the address of each link of its content.
 */
const listContentLinks = (html) => [...parsePage(html).querySelectorAll('main a')]
  .map((linkElem) => [linkElem.textContent, linkElem.getAttribute('href')]);

afterEach(() => {
  vi.resetModules();
  document.body.innerHTML = '';
});

describe('the text of the legal notice', () => {
  it('is the one that the owner agreed to, word for word and in its order', () => {
    const mainElem = parsePage(legalNoticeHtml).querySelector('main');
    const lines = [...mainElem.querySelectorAll(TEXT_SELECTOR)]
      .map((elem) => `${elem.tagName} ${readText(elem)}`);

    expect(lines).toEqual(AGREED_TEXT);
    expect(readText(mainElem)).toBe(AGREED_TEXT.map((line) => line.replace(/^\w+ /, '')).join(' '));
  });

  it('is whole in the HTML, with nothing hidden from a browser without scripts', () => {
    expect(parsePage(legalNoticeHtml).querySelectorAll('noscript, dialog, [hidden], main [aria-hidden]'))
      .toHaveLength(0);
  });

  it('leaves no provisional text, bracket or note', () => {
    expect(legalNoticeHtml).not.toMatch(/\[|\]|provisoire|à fournir|à confirmer/i);
  });

  it('names the same person and the same contact address as the privacy page', () => {
    const texts = [legalNoticeHtml, privacyHtml]
      .map((html) => readText(parsePage(html).querySelector('main')));

    texts.forEach((text) => expect(text).toContain(PUBLISHER_NAME));
    expect(listContentLinks(legalNoticeHtml)).toEqual([['contact@issoufi.fr', 'mailto:contact@issoufi.fr']]);
    expect(listContentLinks(legalNoticeHtml)).toEqual(listContentLinks(privacyHtml));
  });
});

describe('the script of the legal notice', () => {
  it('fills the header and leaves the text as it is', async () => {
    document.body.innerHTML = parsePage(legalNoticeHtml).body.innerHTML;
    const textBefore = document.querySelector('main').textContent;

    await import('./legal-notice.js');
    document.dispatchEvent(new Event('DOMContentLoaded'));

    expect(document.querySelector('.site-header .brand')).not.toBeNull();
    expect(document.querySelector('main').textContent).toBe(textBefore);
  });
});
