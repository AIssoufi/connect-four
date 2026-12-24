// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import NOT_FOUND_PAGE from '../routes/notFoundPage.js';

/** Every HTML page of `public/`, by its path from this folder, such as `./index.html`. */
const PUBLIC_PAGES = import.meta.glob('./**/*.html', { query: '?raw', import: 'default', eager: true });

/** Every page of the site with its HTML, the page not found included. */
const SITE_PAGES = [
  ...Object.entries(PUBLIC_PAGES).map(([file, html]) => ({ file, html })),
  { file: 'routes/notFoundPage.js', html: NOT_FOUND_PAGE },
];

/**
 * The links of the footer, the same on every page, in their order. A new link fails the tests
 * until every page has it.
 */
const EXPECTED_LINKS = [
  { name: 'Confidentialité', href: '/privacy', file: './privacy.html' },
  { name: 'Mentions légales', href: '/legal-notice', file: './legal-notice.html' },
];

/** What may follow the footer in a page: nothing that shows in its flow. */
const TAGS_AFTER_FOOTER = ['SCRIPT', 'DIALOG'];

/**
 * @param {string} html - A page.
 * @returns {Document} The page, parsed without running its scripts.
 */
const parsePage = (html) => new DOMParser().parseFromString(html, 'text/html');

/**
 * @param {Document} page - A parsed page.
 * @returns {HTMLAnchorElement[]} The links of its footer.
 */
const findFooterLinks = (page) => [...page.querySelectorAll('.site-footer a')];

describe('the footer of every page', () => {
  it('finds the pages of the site', () => {
    expect(SITE_PAGES.map(({ file }) => file)).toEqual(expect.arrayContaining([
      './index.html', './play.html', './api/v1/index.html', './privacy.html', './legal-notice.html',
    ]));
  });

  it.each(SITE_PAGES)('gives $file the same links, in a named navigation', ({ html }) => {
    const page = parsePage(html);
    const navElems = page.querySelectorAll('body > footer.site-footer > nav');

    expect(navElems).toHaveLength(1);
    expect(navElems[0].getAttribute('aria-label')).toBe('Informations légales');
    expect(findFooterLinks(page).map((linkElem) => ({
      name: linkElem.textContent.trim(), href: linkElem.getAttribute('href'),
    }))).toEqual(EXPECTED_LINKS.map(({ name, href }) => ({ name, href })));
  });

  it.each(SITE_PAGES)('ends $file with it, outside its views and never hidden', ({ html }) => {
    const footerElem = parsePage(html).querySelector('body > footer.site-footer');
    const followingTags = [];
    for (let elem = footerElem.nextElementSibling; elem; elem = elem.nextElementSibling) {
      followingTags.push(elem.tagName);
    }

    expect(followingTags.filter((tag) => !TAGS_AFTER_FOOTER.includes(tag))).toEqual([]);
    expect(footerElem.closest('[hidden], [data-view-name]')).toBeNull();
    expect(footerElem.querySelector('[hidden]')).toBeNull();
  });

  it.each(SITE_PAGES)('marks in $file the link of the open page, and no other', ({ file, html }) => {
    const currentNames = findFooterLinks(parsePage(html))
      .filter((linkElem) => linkElem.getAttribute('aria-current') === 'page')
      .map((linkElem) => linkElem.textContent.trim());

    expect(currentNames).toEqual(EXPECTED_LINKS
      .filter((link) => link.file === file)
      .map(({ name }) => name));
  });
});
