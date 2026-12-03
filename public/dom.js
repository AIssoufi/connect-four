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
