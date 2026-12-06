/**
 * Reads the tokens that a component uses, from the stylesheets of its page, for the page of the
 * components: every token that a rule which styles one of its elements names, in the order of
 * `tokens.css`.
 */

/** The selector of the rules that declare the tokens, in `tokens.css`. */
const ROOT_SELECTOR = ':root';

/** The start of the name of a custom property, which every token has. */
const CUSTOM_PROPERTY_PREFIX = '--';

/** A use of a custom property in a declaration, such as `var(--color-text`. */
const VAR_REFERENCE_PATTERN = /var\(\s*(--[\w-]+)/g;

/** A pseudo-element of a selector, such as `::before` or `::placeholder`, which no element is. */
const PSEUDO_ELEMENT_PATTERN = /::[\w-]+(?:\([^)]*\))?/g;

/**
 * A state that a pointer or the keyboard gives an element, such as `:hover`: its rule styles the
 * component too, though no element has the state while the page is read.
 */
const USER_STATE_PATTERN = /:(?:hover|active|focus-visible|focus-within|focus)(?![\w-])/g;

/**
 * Lists the style rules of a list of CSS rules, those of its media, supports and container rules
 * included, in their order.
 * @param {Iterable<CSSRule>|ArrayLike<CSSRule>|null|undefined} rules - The rules, such as the
 *   `cssRules` of a stylesheet.
 * @returns {CSSStyleRule[]} The rules that have a selector; none for no rules.
 * @example flattenStyleRules(sheet.cssRules) // [CSSStyleRule, …]
 */
export const flattenStyleRules = (rules) => Array.from(rules ?? []).flatMap((rule) => {
  if (typeof rule?.selectorText === 'string') return [rule];
  return rule?.cssRules ? flattenStyleRules(rule.cssRules) : [];
});

/**
 * Lists the tokens: the custom properties that the `:root` rules declare, in their order, once
 * each.
 * @param {Iterable<CSSRule>|ArrayLike<CSSRule>|null|undefined} rules - The rules of `tokens.css`.
 * @returns {string[]} The names of the tokens, such as `--color-text`.
 */
export const readTokenNames = (rules) => [...new Set(flattenStyleRules(rules)
  .filter((rule) => rule.selectorText === ROOT_SELECTOR)
  .flatMap((rule) => Array.from(rule.style ?? []))
  .filter((name) => typeof name === 'string' && name.startsWith(CUSTOM_PROPERTY_PREFIX)))];

/**
 * Turns a selector into one that an element can match while the page is read: without its
 * pseudo-elements and the states of a pointer or of the keyboard.
 * @param {unknown} selector - The selector of a rule.
 * @returns {string} The selector, empty for a value that is no string.
 * @example toMatchableSelector('.mode-row:hover .mode-chevron') // '.mode-row .mode-chevron'
 * @example toMatchableSelector('.text-field::placeholder') // '.text-field'
 */
export const toMatchableSelector = (selector) => {
  if (typeof selector !== 'string') return '';
  return selector.replace(PSEUDO_ELEMENT_PATTERN, '').replace(USER_STATE_PATTERN, '');
};

/**
 * Reads the custom properties that a declaration block uses.
 * @param {unknown} cssText - The declarations, such as `color: var(--color-text);`.
 * @returns {string[]} Their names, in their order; none for a value that is no string.
 * @example readVarReferences('padding: var(--space-1) var(--space-4);')
 *   // ['--space-1', '--space-4']
 */
export const readVarReferences = (cssText) => {
  if (typeof cssText !== 'string') return [];
  return [...cssText.matchAll(VAR_REFERENCE_PATTERN)].map(([, name]) => name);
};

/**
 * Tells whether an element, or one inside it, matches a selector.
 * @param {object} params
 * @param {Element} params.root - The element.
 * @param {string} params.selector - The selector.
 * @returns {boolean} Whether one matches; `false` for a selector that the browser cannot read,
 *   such as one left empty.
 */
const hasMatch = ({ root, selector }) => {
  try {
    return root.matches(selector) || root.querySelector(selector) !== null;
  } catch {
    return false;
  }
};

/**
 * Lists the tokens that a component uses: those that the rules styling its elements name, in any
 * state and at any width.
 * @param {object} params
 * @param {Iterable<CSSRule>|ArrayLike<CSSRule>|null|undefined} params.rules - The rules of the
 *   stylesheets of its page.
 * @param {Element} params.root - The component, with its elements inside.
 * @param {string[]} params.tokenNames - The tokens, from `readTokenNames`.
 * @returns {string[]} The tokens it uses, in the order of `tokenNames`.
 */
export const listUsedTokens = ({ rules, root, tokenNames }) => {
  const usedNames = new Set(flattenStyleRules(rules)
    .filter((rule) => hasMatch({ root, selector: toMatchableSelector(rule.selectorText) }))
    .flatMap((rule) => readVarReferences(rule.style?.cssText)));
  return tokenNames.filter((name) => usedNames.has(name));
};

/**
 * Joins the tokens of the states of a component.
 * @param {object} params
 * @param {string[][]} params.lists - The tokens of each state.
 * @param {string[]} params.tokenNames - The tokens, from `readTokenNames`.
 * @returns {string[]} Every token of a state, once, in the order of `tokenNames`.
 */
export const joinTokenLists = ({ lists, tokenNames }) => tokenNames
  .filter((name) => lists.some((list) => list.includes(name)));
