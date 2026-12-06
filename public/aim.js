import { SELECTORS, TOUCH_POINTER_TYPE } from './constants.js';

/** The column under the mouse or the pen, `null` when it is over no column of the play area. */
let pointerColumnIndex = null;

/** The column focused with the keyboard, `null` when the focus is elsewhere. */
let focusColumnIndex = null;

/**
 * Reads the column of the button or of the cell that an event happened on.
 * @param {Event} event - An event on the play area.
 * @returns {number|null} The index of the column, or `null` when the event is on no button and no
 *   cell, such as in a gap between them.
 */
const readTargetColumnIndex = (event) => {
  const columnElem = event.target?.closest?.(SELECTORS.columnPicker);
  return columnElem ? Number(columnElem.dataset.column) : null;
};

/**
 * @param {{ left: number, right: number }} [bounds] - The bounds of a cell on the screen.
 * @returns {boolean} Whether they have a width, as a cell laid out on the screen has.
 */
const hasWidth = (bounds) => Number.isFinite(bounds?.left) && Number.isFinite(bounds?.right)
  && bounds.right > bounds.left;

/**
 * Finds the column at a position across the board, from the bounds of the cells of one row: each
 * column takes its cell and half of the gap on each side, so that a gap belongs to the columns
 * beside it.
 * @param {object} params
 * @param {Array<{ left: number, right: number }>} params.cellBounds - The bounds of the cells of
 *   a row, left first, as `getBoundingClientRect` gives them.
 * @param {number} params.x - The position, as the `clientX` of a pointer event.
 * @returns {number|null} The index of the column, or `null` beside the columns, for a position or
 *   bounds that are no numbers, and for cells that are not laid out, such as in jsdom.
 * @example findColumnIndexAtX({ cellBounds: [{ left: 0, right: 64 }, { left: 78, right: 142 }],
 *   x: 70 }) // 0
 */
export const findColumnIndexAtX = ({ cellBounds, x }) => {
  const isLaidOut = Array.isArray(cellBounds) && cellBounds.length > 0
    && cellBounds.every(hasWidth);
  if (!isLaidOut || !Number.isFinite(x)) return null;

  const gap = cellBounds.length > 1 ? cellBounds[1].left - cellBounds[0].right : 0;
  const halfGap = Math.max(gap, 0) / 2;
  const columnIndex = cellBounds.findIndex(({ left, right }) => (
    x >= left - halfGap && x <= right + halfGap
  ));
  return columnIndex === -1 ? null : columnIndex;
};

/**
 * Reads the bounds of the cells of the first row of the board, which give the columns.
 * @returns {DOMRect[]} The bounds, left first; none without a board.
 */
const readCellBounds = () => {
  const firstRowElem = document.querySelector(SELECTORS.board)?.firstElementChild;
  return Array.from(firstRowElem?.children ?? [], (cellElem) => cellElem.getBoundingClientRect());
};

/**
 * Reads the column that a pointer event of the play area happened in: the column of its button or
 * of its cell, else, in a gap between them, the column under the pointer, so that the whole
 * column plays (P1).
 * @param {PointerEvent|MouseEvent} event - The event, listened on the play area.
 * @returns {number|null} The index of the column, or `null` beside the columns.
 */
export const readPointerColumnIndex = (event) => readTargetColumnIndex(event)
  ?? findColumnIndexAtX({ cellBounds: readCellBounds(), x: event.clientX });

/**
 * Tells whether an event happened on a button of the column strip, which keeps its messages for a
 * column that cannot be played, rather than on the board, where nothing reacts then (P1).
 * @param {Event} event - The event, listened on the play area.
 * @returns {boolean} `true` on a button of the strip or inside it.
 */
export const isOnColumnButton = (event) => Boolean(event.target?.closest?.(SELECTORS.columnButton));

/**
 * Tells whether an element shows its focus, as after a key press, rather than after a click or a
 * tap.
 * @param {Element} elem - The focused element.
 * @returns {boolean} `true` when the element matches `:focus-visible`, `false` in a browser that
 *   does not know it.
 */
const isFocusVisible = (elem) => {
  try {
    return elem.matches(':focus-visible');
  } catch {
    return false;
  }
};

/**
 * Gives the column that the player aims at: the one under the mouse, else the one focused with
 * the keyboard.
 * @returns {number|null} The index of the column, or `null` when the player aims at none.
 */
export const getAimedColumnIndex = () => pointerColumnIndex ?? focusColumnIndex;

/** @returns {boolean} Whether the mouse or the pen is over a column of the play area. */
export const hasPointerAim = () => pointerColumnIndex !== null;

/**
 * Follows the mouse or the pen over the columns of the play area: their buttons, their cells and
 * the gaps between them. A finger aims at nothing here: the page aims at the column of its first
 * tap, and a preview would stay on the column after the second one.
 * @param {PointerEvent} event - The pointer entering or moving over the play area.
 * @returns {boolean} Whether the column under the pointer changed, which the aim then shows.
 */
export const onAimPointerMove = (event) => {
  const isTouch = event.pointerType === TOUCH_POINTER_TYPE;
  const columnIndex = isTouch ? null : readPointerColumnIndex(event);
  const isChanged = columnIndex !== pointerColumnIndex;
  pointerColumnIndex = columnIndex;
  return isChanged;
};

/** Forgets the column under the pointer once it leaves the play area. */
export const onAimPointerLeave = () => {
  pointerColumnIndex = null;
};

/**
 * Follows the focus between the column buttons when it comes from the keyboard.
 * @param {FocusEvent} event - The focus entering the control panel or moving inside it.
 */
export const onAimFocusIn = (event) => {
  const columnIndex = readTargetColumnIndex(event);
  const isKeyboardFocus = columnIndex !== null && isFocusVisible(event.target);
  focusColumnIndex = isKeyboardFocus ? columnIndex : null;
};

/**
 * Forgets the focused column once the focus leaves the control panel.
 * @param {FocusEvent} event - The focus leaving a column button.
 */
export const onAimFocusOut = (event) => {
  const isLeavingPanel = !event.currentTarget.contains(event.relatedTarget);
  if (isLeavingPanel) {
    focusColumnIndex = null;
  }
};
