import {
  BRAND_LINK_LABEL, BRAND_NAME, HEADER_CLASS_NAMES, HEADER_CONTROLS, HEADER_ITEMS,
  HEADER_ITEMS_BY_PAGE, HEADER_PAGES, HEADER_SELECTOR, HOME_PAGE_PATH, LOGO_DISK_RADIUS,
  LOGO_DISKS, LOGO_VIEW_BOX, PRESENCE_PILL_ID, SVG_NAMESPACE,
} from './constants.js';
import { createElem, createIcon } from './dom.js';
import { startRules } from './rules-dialog.js';

/**
 * The items of the header of a page, after the brand. A page that the site does not know gets
 * those of a page without an action: « Règles » and « GitHub ».
 * @param {unknown} page - The page, from `HEADER_PAGES`.
 * @returns {string[]} Its items, from `HEADER_ITEMS`, in their order.
 */
export const getHeaderItems = (page) => {
  const isKnownPage = Object.hasOwn(HEADER_ITEMS_BY_PAGE, page);
  return isKnownPage ? HEADER_ITEMS_BY_PAGE[page] : HEADER_ITEMS_BY_PAGE[HEADER_PAGES.home];
};

/** @returns {SVGSVGElement} The logo: four disks in a square, which screen readers skip. */
const buildLogo = () => {
  const logoElem = document.createElementNS(SVG_NAMESPACE, 'svg');
  logoElem.setAttribute('class', HEADER_CLASS_NAMES.logo);
  logoElem.setAttribute('viewBox', LOGO_VIEW_BOX);
  logoElem.setAttribute('aria-hidden', 'true');
  logoElem.setAttribute('focusable', 'false');
  LOGO_DISKS.forEach(({ player, x, y }) => {
    const diskElem = document.createElementNS(SVG_NAMESPACE, 'circle');
    diskElem.setAttribute('class', `${HEADER_CLASS_NAMES.logoDiskPrefix}${player}`);
    diskElem.setAttribute('cx', String(x));
    diskElem.setAttribute('cy', String(y));
    diskElem.setAttribute('r', String(LOGO_DISK_RADIUS));
    logoElem.append(diskElem);
  });
  return logoElem;
};

/** @returns {HTMLAnchorElement} The logo and the name of the game, one link to the home page. */
const buildBrand = () => {
  const brandElem = createElem({ tagName: 'a', className: HEADER_CLASS_NAMES.brand });
  brandElem.href = HOME_PAGE_PATH;
  brandElem.setAttribute('aria-label', BRAND_LINK_LABEL);
  brandElem.append(
    buildLogo(),
    createElem({ tagName: 'span', className: HEADER_CLASS_NAMES.name, text: BRAND_NAME }),
  );
  return brandElem;
};

/**
 * @returns {HTMLParagraphElement} The presence pill of an online game, empty until the page
 *   fills it, which screen readers skip: the status of the game says the same.
 */
const buildPresencePill = () => {
  const pillElem = createElem({ tagName: 'p', className: HEADER_CLASS_NAMES.pill });
  pillElem.id = PRESENCE_PILL_ID;
  pillElem.setAttribute('aria-hidden', 'true');
  pillElem.append(
    createElem({ tagName: 'span', className: HEADER_CLASS_NAMES.pillDot }),
    createElem({ tagName: 'span', className: HEADER_CLASS_NAMES.pillText }),
  );
  return pillElem;
};

/**
 * Builds a button or a link of the header: its icon, its text, which a narrow screen hides, then
 * the end of its name for screen readers.
 * @param {object} control - The control, from `HEADER_CONTROLS`.
 * @returns {HTMLElement} The control.
 */
const buildControl = ({
  tagName, className, icon, isIconSmall = false, label, hiddenLabel, attributes = {},
}) => {
  const controlElem = createElem({ tagName, className });
  if (tagName === 'button') controlElem.type = 'button';
  Object.entries(attributes).forEach(([name, value]) => {
    controlElem.setAttribute(name, value);
  });

  const iconClassName = isIconSmall ? HEADER_CLASS_NAMES.smallIcon : HEADER_CLASS_NAMES.icon;
  controlElem.append(
    createIcon({ className: iconClassName, ...icon }),
    createElem({ tagName: 'span', className: HEADER_CLASS_NAMES.label, text: label }),
  );
  if (hiddenLabel) {
    controlElem.append(
      createElem({ tagName: 'span', className: HEADER_CLASS_NAMES.hiddenLabel, text: hiddenLabel }),
    );
  }
  return controlElem;
};

/**
 * Builds an item of the header.
 * @param {string} item - The item, from `HEADER_ITEMS`.
 * @returns {HTMLElement} The item.
 */
const buildItem = (item) => {
  if (item === HEADER_ITEMS.presence) return buildPresencePill();

  return buildControl(HEADER_CONTROLS[item]);
};

/**
 * Builds the content of the header of a page (M1): on the left the brand, on the right the items
 * of the page, in their order.
 * @param {object} [params]
 * @param {string} [params.page] - The page, from `HEADER_PAGES`.
 * @returns {HTMLElement[]} The brand, then the box of the items.
 */
export const buildHeader = ({ page } = {}) => {
  const actionsElem = createElem({ tagName: 'div', className: HEADER_CLASS_NAMES.actions });
  actionsElem.append(...getHeaderItems(page).map(buildItem));
  return [buildBrand(), actionsElem];
};

/**
 * Fills the header of the page, which its attribute `data-header-page` names, then lets
 * « Règles » open the rules. A header already filled stays as it is, and a page without a header
 * gets none.
 */
export const startHeader = () => {
  const headerElem = document.querySelector(HEADER_SELECTOR);
  const isHeaderEmpty = headerElem?.childElementCount === 0;
  if (isHeaderEmpty) headerElem.append(...buildHeader({ page: headerElem.dataset.headerPage }));

  startRules();
};
