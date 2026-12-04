import {
  ARROW_KEY_CONTROLS_SELECTOR, COLUMN_NAVIGATION_KEYS, OPEN_DIALOG_SELECTOR, SELECTORS,
} from './constants.js';
import { getColumnTabIndex, getNextColumnIndex } from './utils.js';

/** The keys that pick their own column from anywhere on the page: the first and the last. */
const JUMP_KEYS = [COLUMN_NAVIGATION_KEYS.first, COLUMN_NAVIGATION_KEYS.last];

/** The column button that the Tab key reaches, kept when the control panel is drawn again. */
let focusedColumnIndex = 0;

/**
 * Gives the column button that the Tab key reaches. When the board has no column at the index
 * remembered, it remembers the first column instead and gives it.
 * @param {number} columnCount - The number of columns of the board.
 * @returns {number} The index of the focused column: `0` when the count is not a number or the
 *   board has no column at the remembered index.
 */
export const getFocusedColumnIndex = (columnCount) => {
  const isFocusedColumnOnBoard = focusedColumnIndex < columnCount;
  if (!isFocusedColumnOnBoard) {
    focusedColumnIndex = 0;
  }

  return focusedColumnIndex;
};

/**
 * Makes the button of the focused column the only one that the Tab key reaches, and remembers
 * it, so that Tab comes back to the column focused last.
 * @param {FocusEvent} event - The focus entering the control panel or moving inside it.
 */
export const onControlPanelFocusIn = (event) => {
  const pickerElem = event.target.closest(SELECTORS.columnPicker);
  if (!pickerElem) {
    return;
  }

  focusedColumnIndex = Number(pickerElem.dataset.column);
  Array.from(event.currentTarget.children).forEach((buttonElem, columnIndex) => {
    const tabIndex = getColumnTabIndex({ columnIndex, focusedIndex: focusedColumnIndex });
    buttonElem.setAttribute('tabindex', tabIndex);
  });
};

/**
 * Moves the focus between the column buttons with the arrow keys, Home and End, and leaves the
 * browser shortcuts made with Alt, Ctrl or Cmd to the browser.
 * @param {KeyboardEvent} event - The key press, listened on the control panel.
 */
export const onControlPanelKeyDown = (event) => {
  const isBrowserShortcut = event.altKey || event.ctrlKey || event.metaKey;
  if (isBrowserShortcut) {
    return;
  }

  const buttonElems = event.currentTarget.children;
  const nextIndex = getNextColumnIndex({
    key: event.key, currentIndex: focusedColumnIndex, columnCount: buttonElems.length,
  });
  if (nextIndex === null) {
    return;
  }

  event.preventDefault();
  buttonElems[nextIndex].focus();
};

/**
 * Tells whether a key pressed outside the control panel should bring the focus to the columns:
 * a navigation key without Alt, Ctrl or Cmd, that nothing handled yet, on the page itself rather
 * than in a field or a dialog, while the columns show and can be played.
 * @param {object} params
 * @param {KeyboardEvent} params.event - The key press, listened on the document.
 * @param {HTMLElement|null} params.panelElem - The control panel, `null` when the page has none.
 * @returns {boolean} Whether the key goes to the columns.
 */
const isKeyForColumns = ({ event, panelElem }) => {
  const isNavigationKey = Object.values(COLUMN_NAVIGATION_KEYS).includes(event.key);
  const isBrowserShortcut = event.altKey || event.ctrlKey || event.metaKey;
  if (!panelElem || !isNavigationKey || isBrowserShortcut || event.defaultPrevented) {
    return false;
  }

  const targetElem = event.target instanceof Element ? event.target : null;
  const isInPanel = panelElem.contains(targetElem);
  const isInArrowKeyControl = targetElem?.closest(ARROW_KEY_CONTROLS_SELECTOR) != null;
  const isDialogOpen = document.querySelector(OPEN_DIALOG_SELECTOR) !== null;
  const isPanelHidden = panelElem.closest('[hidden]') !== null;
  const isPanelDisabled = panelElem.getAttribute('aria-disabled') === 'true';
  const hasColumns = panelElem.children.length > 0;
  return !isInPanel && !isInArrowKeyControl && !isDialogOpen && !isPanelHidden
    && !isPanelDisabled && hasColumns;
};

/**
 * Brings the focus to the columns when a navigation key is pressed elsewhere on the page, such as
 * on its body once it opens: ← and → focus the column that the Tab key reaches, Home and End the
 * first and the last column. The focus then shows the column aimed at, and Enter plays it. The
 * keys stay with the page in a field, in a dialog, and while the columns cannot be played.
 * @param {KeyboardEvent} event - The key press, listened on the document.
 */
export const onDocumentKeyDown = (event) => {
  const panelElem = document.querySelector(SELECTORS.controlPanel);
  if (!isKeyForColumns({ event, panelElem })) {
    return;
  }

  const buttonElems = panelElem.children;
  const columnCount = buttonElems.length;
  const isJumpKey = JUMP_KEYS.includes(event.key);
  const columnIndex = isJumpKey
    ? getNextColumnIndex({ key: event.key, currentIndex: 0, columnCount })
    : getFocusedColumnIndex(columnCount);

  event.preventDefault();
  buttonElems[columnIndex].focus();
};
