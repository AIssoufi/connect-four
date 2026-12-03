import { SELECTORS, TOUCH_POINTER_TYPE } from './constants.js';

/** The column under the mouse or the pen, `null` when it is over no column button. */
let pointerColumnIndex = null;

/** The column focused with the keyboard, `null` when the focus is elsewhere. */
let focusColumnIndex = null;

/**
 * Reads the column of the button that an event happened on.
 * @param {Event} event - An event on the control panel.
 * @returns {number|null} The index of the column, or `null` when the event is on no column
 *   button.
 */
const readColumnIndex = (event) => {
  const pickerElem = event.target?.closest?.(SELECTORS.columnPicker);
  return pickerElem ? Number(pickerElem.dataset.column) : null;
};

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

/**
 * Follows the mouse or the pen over the column buttons. A finger aims at nothing: its tap plays
 * at once, and a preview would stay on the column after it.
 * @param {PointerEvent} event - The pointer entering an element of the control panel.
 */
export const onAimPointerOver = (event) => {
  const isTouch = event.pointerType === TOUCH_POINTER_TYPE;
  pointerColumnIndex = isTouch ? null : readColumnIndex(event);
};

/** Forgets the column under the pointer once it leaves the control panel. */
export const onAimPointerLeave = () => {
  pointerColumnIndex = null;
};

/**
 * Follows the focus between the column buttons when it comes from the keyboard.
 * @param {FocusEvent} event - The focus entering the control panel or moving inside it.
 */
export const onAimFocusIn = (event) => {
  const columnIndex = readColumnIndex(event);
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
