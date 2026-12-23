import { isBrowserDataOpen } from './browser-storage.js';
import { ONLINE_SELECTORS } from './online-constants.js';
import { cleanNickname, readNickname } from './seat-store.js';

/**
 * Puts the nickname that this device kept in the field of the page, or empties the field when the
 * device kept none, such as after the player erased it on the privacy page. The field stays as it
 * is when it holds that nickname already, and when the browser blocks the storage: nothing can have
 * been erased then.
 */
export const showKeptNickname = () => {
  const inputElem = document.querySelector(ONLINE_SELECTORS.nicknameInput);
  if (!inputElem || !isBrowserDataOpen()) return;

  const nickname = readNickname();
  const isShown = nickname !== '' && cleanNickname(inputElem.value) === nickname;
  if (!isShown) inputElem.value = nickname;
};
