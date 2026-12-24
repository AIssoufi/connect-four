import { getPageStorage, isBrowserDataOpen } from './browser-storage.js';
import { STORAGE_NAMES } from './constants.js';
import { watchKeptValue } from './erasing-watch.js';
import { ONLINE_SELECTORS, STORAGE_KEYS } from './online-constants.js';
import { cleanNickname, readNickname } from './seat-store.js';

/** @returns {HTMLInputElement|null} The field « Ton pseudo », `null` on a page without it. */
const getNicknameField = () => document.querySelector(ONLINE_SELECTORS.nicknameInput);

/**
 * Puts the nickname that the browser keeps now in the field, in place of the one that it kept
 * when the page went away. Another nickname, typed and not kept, stays: `watchTypedNickname`
 * replaces it after an erasing.
 * @param {object} change
 * @param {string} change.previousValue - The nickname kept when the page went away.
 * @param {string} change.value - The nickname kept now.
 */
const replaceShownNickname = ({ previousValue, value }) => {
  const nicknameElem = getNicknameField();
  if (!nicknameElem) return;

  const isPreviousShown = cleanNickname(nicknameElem.value) === previousValue;
  if (isPreviousShown) nicknameElem.value = value;
};

/** @returns {string|null} The erasing mark that the browser keeps, `null` for none. */
const readErasingMark = () => {
  try {
    return getPageStorage(STORAGE_NAMES.local)?.getItem(STORAGE_KEYS.erasingMark) ?? null;
  } catch {
    return null;
  }
};

/**
 * Finds the erasing mark, and places it when there is none.
 * @returns {string|null} The mark, `null` when the browser refuses to keep it.
 */
const ensureErasingMark = () => {
  const mark = readErasingMark();
  if (mark !== null) return mark;

  try {
    getPageStorage(STORAGE_NAMES.local)?.setItem(STORAGE_KEYS.erasingMark, String(Date.now()));
  } catch {
    // A full storage keeps no mark: the page cannot tell an erasing, and leaves its field alone.
  }
  return readErasingMark();
};

/**
 * @returns {boolean} Whether the player sees in the field something else than the nickname that
 *   the browser keeps, such as a nickname typed on an invitation without joining the game.
 */
const isUnkeptTextShown = () => {
  const nicknameElem = getNicknameField();
  const isFieldShown = nicknameElem !== null && nicknameElem.closest('[hidden]') === null;
  return isFieldShown && nicknameElem.value !== readNickname();
};

/**
 * Takes a text that the browser does not keep out of the field when Back shows the page from the
 * cache after an erasing, and puts the nickname kept since in its place. Nothing in the storage
 * tells that erasing by itself, since the text was never there, and it must never be. So the page
 * leaves a mark behind it, the time at which it was placed, and never the text. An erasing takes
 * the mark away with the rest, and the next one placed is another: a page that finds its own mark
 * knows that nothing was erased meanwhile. The mark is in `localStorage`, since an erasing in
 * another tab counts too. It stays there when the page comes back, since another page may have
 * left with the same one.
 */
const watchTypedNickname = () => {
  /** The mark in place when the page went away, `null` when its field held nothing to forget. */
  let markAtLeaving = null;

  window.addEventListener('pagehide', (event) => {
    const isTextAtStake = event.persisted && isUnkeptTextShown();
    markAtLeaving = isTextAtStake ? ensureErasingMark() : null;
  });
  window.addEventListener('pageshow', (event) => {
    const canTellErasing = event.persisted && markAtLeaving !== null && isBrowserDataOpen();
    if (!canTellErasing || readErasingMark() === markAtLeaving) return;

    const nicknameElem = getNicknameField();
    if (nicknameElem) nicknameElem.value = readNickname();
  });
};

/**
 * Keeps « Ton pseudo » in step with the nickname of the browser when Back shows the page from the
 * cache, on the home page and on an invitation. The page starts `watchErasing` first.
 */
export const watchNicknameField = () => {
  watchKeptValue({ readValue: readNickname, onChange: replaceShownNickname });
  watchTypedNickname();
};
