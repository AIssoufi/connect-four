import { getPlayPath, isCompleteCode, readTypedCode } from './code-entry.js';
import { setText } from './dom.js';
import { startHeader } from './header.js';
import { goTo } from './navigation.js';
import {
  CODE_PAGE_SELECTORS, CODE_TILE_CLASS_NAMES, NO_CODE_IN_CLIPBOARD_MESSAGE, ONLINE_CODE_LENGTH,
  PASTE_FAILED_MESSAGE,
} from './online-constants.js';

/** @returns {HTMLInputElement|null} The field of the code. */
const getInput = () => document.querySelector(CODE_PAGE_SELECTORS.input);

/**
 * Shows a code in the tiles, marks the tile that the next character fills, and enables
 * « Rejoindre » once the code is complete.
 * @param {string} code - The code, possibly not complete yet.
 */
const renderCode = (code) => {
  const currentIndex = Math.min(code.length, ONLINE_CODE_LENGTH - 1);
  document.querySelectorAll(CODE_PAGE_SELECTORS.tile).forEach((tileElem, index) => {
    const character = code[index] ?? '';
    tileElem.replaceChildren(character);
    tileElem.classList.toggle(CODE_TILE_CLASS_NAMES.filled, character !== '');
    tileElem.classList.toggle(CODE_TILE_CLASS_NAMES.current, index === currentIndex);
    tileElem.classList.toggle(CODE_TILE_CLASS_NAMES.caret, index === code.length);
  });
  document.querySelector(CODE_PAGE_SELECTORS.submitButton)
    ?.setAttribute('aria-disabled', String(!isCompleteCode(code)));
};

/**
 * Puts in the field the code that the player typed or pasted, its caret at its end, and shows it.
 * @param {string} text - What the player typed or pasted.
 */
const setCode = (text) => {
  const inputElem = getInput();
  const code = readTypedCode(text);
  inputElem.value = code;
  inputElem.setSelectionRange(code.length, code.length);
  renderCode(code);
  setText({ selector: CODE_PAGE_SELECTORS.message, text: '' });
};

/**
 * Reads the code again after each change of the field.
 * @param {InputEvent} event - The change.
 */
const onCodeInput = (event) => {
  setCode(event.target.value);
};

/**
 * Opens the game of a complete code, which the button or Enter sends.
 * @param {SubmitEvent} event - The submission of the form.
 */
const onCodeSubmit = (event) => {
  event.preventDefault();
  const code = readTypedCode(getInput().value);
  if (!isCompleteCode(code)) {
    getInput().focus();
    return;
  }

  goTo(getPlayPath(code));
};

/**
 * Reads the clipboard, which the browser may refuse.
 * @returns {Promise<string|null>} Its text, or `null` when the browser did not let the page
 *   read it.
 */
const readClipboard = async () => {
  try {
    return await navigator.clipboard.readText();
  } catch {
    return null;
  }
};

/**
 * Puts the code of the clipboard in the field. When the browser refuses, or when the clipboard
 * holds no character of a code, the field keeps what it holds and a message says why.
 */
const onPasteClick = async () => {
  const text = await readClipboard();
  if (text === null) {
    setText({ selector: CODE_PAGE_SELECTORS.message, text: PASTE_FAILED_MESSAGE });
    return;
  }
  if (readTypedCode(text) === '') {
    setText({ selector: CODE_PAGE_SELECTORS.message, text: NO_CODE_IN_CLIPBOARD_MESSAGE });
    return;
  }

  setCode(text);
  getInput().focus();
};

/**
 * Fills the header, listens to the field, the paste button and the form, and shows what the field
 * holds, such as a code that the browser kept on a return to the page. The paste button shows only
 * where the browser lets a page read the clipboard.
 */
const startCodePage = () => {
  startHeader();
  const inputElem = getInput();
  if (!inputElem) return;

  inputElem.addEventListener('input', onCodeInput);
  document.querySelector(CODE_PAGE_SELECTORS.form)?.addEventListener('submit', onCodeSubmit);
  const pasteElem = document.querySelector(CODE_PAGE_SELECTORS.pasteButton);
  if (pasteElem) {
    pasteElem.hidden = typeof navigator.clipboard?.readText !== 'function';
    pasteElem.addEventListener('click', onPasteClick);
  }
  setCode(inputElem.value);
};

document.addEventListener('DOMContentLoaded', startCodePage);
