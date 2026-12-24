import { isBrowserDataOpen } from './browser-storage.js';
import { startComputerSetup } from './computer-setup.js';
import { watchErasing } from './erasing-watch.js';
import { startHeader } from './header.js';
import { watchNicknameField } from './nickname-field.js';
import { ONLINE_SELECTORS } from './online-constants.js';
import { cleanNickname, readNickname, saveNickname } from './seat-store.js';

/**
 * Puts the nickname that this device kept in the field, or empties the field when the device kept
 * none. The field stays as it is when it holds that nickname already, such as with a space that
 * the player just typed, and when the browser blocks the storage, which keeps nothing to show.
 */
const showKeptNickname = () => {
  const nicknameElem = document.querySelector(ONLINE_SELECTORS.nicknameInput);
  if (!isBrowserDataOpen()) return;

  const nickname = readNickname();
  const isShown = nickname !== '' && cleanNickname(nicknameElem.value) === nickname;
  if (!isShown) nicknameElem.value = nickname;
};

/**
 * Keeps the nickname as the player types it, for the online game that they create or join next.
 * @param {InputEvent} event - The change of the field.
 */
const onNicknameInput = (event) => {
  saveNickname({ nickname: event.target.value });
};

/**
 * Fills the nickname in again at the end of a load: after a reload or the Back button, the browser
 * puts back by itself the text that the field held, which the player may have erased since. A page
 * that comes from the cache of the browser is left alone, since `watchErasing` and
 * `watchNicknameField` look after it.
 * @param {PageTransitionEvent} event - The page shown.
 */
const onPageShow = (event) => {
  if (!event.persisted) showKeptNickname();
};

/**
 * Fills the header, lets « Contre l’ordinateur » open the setup of a game against the computer,
 * fills in the nickname that this device kept, and keeps the one that the player types.
 */
const startHomePage = () => {
  watchErasing();
  startHeader();
  startComputerSetup();
  const nicknameElem = document.querySelector(ONLINE_SELECTORS.nicknameInput);
  if (!nicknameElem) return;

  showKeptNickname();
  nicknameElem.addEventListener('input', onNicknameInput);
  window.addEventListener('pageshow', onPageShow);
  watchNicknameField();
};

document.addEventListener('DOMContentLoaded', startHomePage);
