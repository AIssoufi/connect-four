/**
 * The page of the components, `/design` (#209): under the common header, one section per component
 * of `DESIGN_SECTIONS`, its states side by side, each with its name, then the tokens that the
 * component uses (M15, T18). Each state is drawn in a shadow root with the stylesheets and the
 * icons of its page, so that it looks as on that page, whatever the stylesheets of the other pages
 * say, and the page reads its tokens in those stylesheets.
 */
import {
  DESIGN_CLASS_NAMES, DESIGN_NAMES_LANGUAGE, DESIGN_PAGES, DESIGN_SELECTORS, DESIGN_STYLESHEET,
  DESIGN_SECTION_ID_PREFIX, DESIGN_TOKENS_LABEL, TOKENS_STYLESHEET,
} from './design-constants.js';
import { DESIGN_SECTIONS } from './design-specimens.js';
import {
  flattenStyleRules, joinTokenLists, listUsedTokens, readTokenNames,
} from './design-tokens.js';
import { createElem } from './dom.js';
import { watchErasing } from './erasing-watch.js';
import { startHeader } from './header.js';

/** The suffix of the id of a section title, after the id of its section. */
const TITLE_ID_SUFFIX = '-title';

/**
 * Reads a page of the site: its parts, and the paths of its stylesheets and its icons.
 * @param {string} route - The path of the page, such as `/local`.
 * @returns {Promise<{ document: Document, stylesheets: string[], sprite: Element|null }|null>}
 *   The page, or `null` when it cannot be read: its states are then left out.
 */
export const readPage = async (route) => {
  try {
    const response = await fetch(route);
    if (!response.ok) return null;

    const pageUrl = new URL(route, window.location.origin);
    const pageDocument = new DOMParser().parseFromString(await response.text(), 'text/html');
    const linkElems = pageDocument.querySelectorAll(DESIGN_SELECTORS.stylesheets);
    return {
      document: pageDocument,
      stylesheets: Array.from(linkElems, (linkElem) => (
        new URL(linkElem.getAttribute('href'), pageUrl).pathname
      )),
      sprite: pageDocument.querySelector(DESIGN_SELECTORS.sprite),
    };
  } catch {
    return null;
  }
};

/**
 * Reads every page that the states come from, at once.
 * @returns {Promise<Record<string, object|null>>} Each page of `DESIGN_PAGES`, by its name.
 */
const readPages = async () => Object.fromEntries(await Promise.all(
  Object.entries(DESIGN_PAGES).map(async ([name, route]) => [name, await readPage(route)]),
));

/**
 * Creates the link of a stylesheet, which tells once it has loaded or failed.
 * @param {string} href - The path of the stylesheet.
 * @returns {{ linkElem: HTMLLinkElement, loaded: Promise<void> }} The link, and its loading.
 */
const createStylesheetLink = (href) => {
  const linkElem = createElem({ tagName: 'link' });
  linkElem.rel = 'stylesheet';
  const loaded = new Promise((resolve) => {
    linkElem.addEventListener('load', () => resolve(), { once: true });
    linkElem.addEventListener('error', () => resolve(), { once: true });
  });
  linkElem.href = href;
  return { linkElem, loaded };
};

/**
 * Creates an element of the page that names a component, in English as the components are named.
 * @param {object} params
 * @param {string} params.tagName - Its tag.
 * @param {string} params.className - Its class names.
 * @param {string} [params.text] - Its text.
 * @returns {HTMLElement} The element.
 */
const createNameElem = ({ tagName, className, text }) => {
  const nameElem = createElem({ tagName, className, text });
  nameElem.lang = DESIGN_NAMES_LANGUAGE;
  return nameElem;
};

/**
 * Builds a state: its frame, a shadow root with the stylesheets and the icons of its page, then
 * its name.
 * @param {object} params
 * @param {{ name: string, build: Function }} params.state - The state, from `DESIGN_SECTIONS`.
 * @param {object|null} params.page - Its page, from `readPage`.
 * @returns {{ stateElem: HTMLElement, contentElem: Element, shadowRoot: ShadowRoot,
 *   loaded: Promise<void[]> }|null} The state and its stylesheets loading, or `null` when its
 *   page could not be read or holds no such part.
 */
export const buildState = ({ state, page }) => {
  if (!page) return null;
  const contentElem = state.build(page.document);
  if (!contentElem) return null;

  const frameElem = createElem({ tagName: 'div', className: DESIGN_CLASS_NAMES.frame });
  const shadowRoot = frameElem.attachShadow({ mode: 'open' });
  const links = [...page.stylesheets, DESIGN_STYLESHEET].map(createStylesheetLink);
  const spriteElems = page.sprite ? [document.importNode(page.sprite, true)] : [];
  shadowRoot.append(...links.map(({ linkElem }) => linkElem), ...spriteElems, contentElem);

  const stateElem = createElem({ tagName: 'figure', className: DESIGN_CLASS_NAMES.state });
  stateElem.append(frameElem, createNameElem({
    tagName: 'figcaption', className: DESIGN_CLASS_NAMES.stateName, text: state.name,
  }));
  return {
    stateElem, contentElem, shadowRoot, loaded: Promise.all(links.map(({ loaded }) => loaded)),
  };
};

/**
 * Builds a section: the name of its component, its states, and the line of its tokens, empty
 * until its stylesheets have loaded.
 * @param {object} params
 * @param {object} params.section - The section, from `DESIGN_SECTIONS`.
 * @param {Record<string, object|null>} params.pages - The pages, by their name.
 * @returns {{ sectionElem: HTMLElement, states: object[], tokensElem: HTMLElement }} The section,
 *   its states from `buildState`, and the line of its tokens.
 */
export const buildSection = ({ section, pages }) => {
  const sectionId = `${DESIGN_SECTION_ID_PREFIX}${section.id}`;
  const titleId = `${sectionId}${TITLE_ID_SUFFIX}`;
  const sectionElem = createElem({
    tagName: 'section',
    className: `${DESIGN_CLASS_NAMES.section} ${DESIGN_CLASS_NAMES.layoutPrefix}${section.layout}`,
  });
  sectionElem.id = sectionId;
  sectionElem.setAttribute('aria-labelledby', titleId);

  const titleElem = createNameElem({
    tagName: 'h2', className: DESIGN_CLASS_NAMES.title, text: section.name,
  });
  titleElem.id = titleId;

  const states = section.states
    .map((state) => buildState({ state, page: pages[state.page] }))
    .filter(Boolean);
  const statesElem = createElem({ tagName: 'div', className: DESIGN_CLASS_NAMES.states });
  statesElem.append(...states.map(({ stateElem }) => stateElem));

  const tokensElem = createNameElem({ tagName: 'p', className: DESIGN_CLASS_NAMES.tokens });
  sectionElem.append(titleElem, statesElem, tokensElem);
  return { sectionElem, states, tokensElem };
};

/**
 * Reads the rules of a stylesheet.
 * @param {CSSStyleSheet|null|undefined} sheet - The stylesheet.
 * @returns {CSSRule[]} Its rules; none for no stylesheet, or one that the page may not read.
 */
const readRules = (sheet) => {
  try {
    return Array.from(sheet?.cssRules ?? []);
  } catch {
    return [];
  }
};

/**
 * Writes the tokens of a section in its line.
 * @param {object} params
 * @param {HTMLElement} params.tokensElem - The line.
 * @param {string[]} params.names - The tokens.
 */
export const renderTokens = ({ tokensElem, names }) => {
  tokensElem.replaceChildren(
    createElem({ tagName: 'span', text: DESIGN_TOKENS_LABEL }),
    ...names.map((name) => createElem({ tagName: 'code', text: name })),
  );
};

/**
 * Finds the tokens that each section uses, in the stylesheets of its states, and writes them.
 * @param {object[]} sections - The sections, from `buildSection`.
 */
const renderSectionTokens = (sections) => {
  const tokensSheet = Array.from(document.styleSheets).find((sheet) => (
    sheet.href && new URL(sheet.href).pathname === TOKENS_STYLESHEET
  ));
  const tokenNames = readTokenNames(readRules(tokensSheet));
  sections.forEach(({ states, tokensElem }) => {
    const lists = states.map(({ shadowRoot, contentElem }) => listUsedTokens({
      rules: flattenStyleRules(Array.from(shadowRoot.styleSheets ?? []).flatMap(readRules)),
      root: contentElem,
      tokenNames,
    }));
    renderTokens({ tokensElem, names: joinTokenLists({ lists, tokenNames }) });
  });
};

/**
 * Fills the page: its header, then each section once the pages are read, then the tokens of each
 * section once every stylesheet has loaded. The main area stays busy until then.
 */
export const startDesignPage = async () => {
  watchErasing();
  startHeader();
  const sectionsElem = document.querySelector(DESIGN_SELECTORS.sections);
  if (!sectionsElem) return;

  const pages = await readPages();
  const sections = DESIGN_SECTIONS.map((section) => buildSection({ section, pages }));
  sectionsElem.replaceChildren(...sections.map(({ sectionElem }) => sectionElem));

  await Promise.all(sections.flatMap(({ states }) => states.map(({ loaded }) => loaded)));
  renderSectionTokens(sections);
  document.querySelector(DESIGN_SELECTORS.main)?.removeAttribute('aria-busy');
};

document.addEventListener('DOMContentLoaded', startDesignPage);
