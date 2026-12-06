import { PLAYER_CLASS_SUFFIX, PLAYER_COLOR_NAMES } from './constants.js';

/**
 * Writes a text in an element of the page, unless it already shows it, so that a live region does
 * not announce the same text again.
 * @param {object} params
 * @param {ParentNode} [params.root] - The element to look in, the whole page by default.
 * @param {string} params.selector - The selector of the element. Nothing happens when no element
 *   matches it.
 * @param {string} params.text - The text to show, empty to clear it.
 */
export const setText = ({ root = document, selector, text }) => {
  const elem = root.querySelector(selector);
  const isShown = !elem || elem.textContent === text;
  if (isShown) return;

  elem.textContent = text;
};

/** The namespace of the elements of an SVG icon. */
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** The box that the paths of an icon are drawn in. */
const ICON_VIEW_BOX = '0 0 24 24';

/** The width of the lines of an icon, in the units of its box, unless it gives its own. */
const ICON_STROKE_WIDTH = 2;

/**
 * Creates an element with its class names, and its text.
 * @param {object} params
 * @param {string} params.tagName - The tag of the element.
 * @param {string} [params.className] - Its class names.
 * @param {string} [params.text] - Its text.
 * @returns {HTMLElement} The element.
 */
export const createElem = ({ tagName, className, text }) => {
  const elem = document.createElement(tagName);
  if (className) elem.className = className;
  if (text !== undefined) elem.textContent = text;
  return elem;
};

/**
 * Creates an icon drawn with lines, or filled like a mark, which screen readers skip.
 * @param {object} params
 * @param {string} params.className - Its class names.
 * @param {string[]} params.paths - The `d` attribute of each of its paths, in a 24 px box.
 * @param {number} [params.strokeWidth] - The width of its lines.
 * @param {boolean} [params.isFilled] - Whether its paths are filled rather than drawn with
 *   lines, as the GitHub mark is.
 * @returns {SVGSVGElement} The icon.
 */
export const createIcon = ({
  className, paths, strokeWidth = ICON_STROKE_WIDTH, isFilled = false,
}) => {
  const iconElem = document.createElementNS(SVG_NAMESPACE, 'svg');
  iconElem.setAttribute('class', className);
  iconElem.setAttribute('viewBox', ICON_VIEW_BOX);
  if (isFilled) {
    iconElem.setAttribute('fill', 'currentColor');
  } else {
    iconElem.setAttribute('fill', 'none');
    iconElem.setAttribute('stroke', 'currentColor');
    iconElem.setAttribute('stroke-width', String(strokeWidth));
    iconElem.setAttribute('stroke-linecap', 'round');
    iconElem.setAttribute('stroke-linejoin', 'round');
  }
  iconElem.setAttribute('aria-hidden', 'true');
  iconElem.setAttribute('focusable', 'false');
  paths.forEach((pathData) => {
    const pathElem = document.createElementNS(SVG_NAMESPACE, 'path');
    pathElem.setAttribute('d', pathData);
    iconElem.append(pathElem);
  });
  return iconElem;
};

/**
 * Gives an element the class of one player, such as `red-player`, and takes those of the others
 * away.
 * @param {object} params
 * @param {Element|null} params.elem - The element, if the page has it.
 * @param {string} params.seat - The color of the player, such as `red`.
 * @param {string} [params.suffix] - The end of the class, `-player` by default.
 */
export const setPlayerClass = ({ elem, seat, suffix = PLAYER_CLASS_SUFFIX }) => {
  Object.keys(PLAYER_COLOR_NAMES).forEach((player) => {
    elem?.classList.toggle(`${player}${suffix}`, player === seat);
  });
};
