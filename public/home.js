import { isBrowserDataOpen } from './browser-storage.js';
import { COMPUTER_SELECTORS } from './computer-constants.js';
import { isOpenElsewhereClick, startComputerSetup } from './computer-setup.js';
import { LINK_OPENING_BUTTONS } from './constants.js';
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
 * Keeps the nickname as the player types it, for the game that they start or join next.
 * @param {InputEvent} event - The change of the field.
 */
const onNicknameInput = (event) => {
  saveNickname({ nickname: event.target.value });
};

/**
 * Keeps the nickname that the field shows when the player starts a game, online or against the
 * computer, for the next page, which reads it from the storage. The browser may not keep it any
 * more: an erasing in another tab empties the storage and leaves the field of this page as it is.
 * Until the player starts a game, such a text is neither kept nor sent.
 */
const keepShownNickname = () => {
  const nicknameElem = document.querySelector(ONLINE_SELECTORS.nicknameInput);
  if (nicknameElem) saveNickname({ nickname: nicknameElem.value });
};

/**
 * Tells whether a click on a mode opens its link, in this tab or in another one. The right button
 * opens a menu, and with Alt, Chromium downloads the link and Firefox does nothing: no game starts.
 * @param {MouseEvent} event - The click, which the browser also sends for the Enter key.
 * @returns {boolean} `true` for the main and the middle buttons, without Alt.
 */
const isLinkOpeningClick = (event) => LINK_OPENING_BUTTONS.includes(event.button) && !event.altKey;

/**
 * Keeps the nickname shown when a click opens « À distance », whose page creates a game.
 * @param {MouseEvent} event - The click.
 */
const onOnlineModeClick = (event) => {
  if (isLinkOpeningClick(event)) keepShownNickname();
};

/**
 * Keeps the nickname shown when a click opens « Contre l’ordinateur » in another tab or window,
 * whose page starts a game at once. A plain click opens the setup in this page instead, and the
 * nickname waits for « Lancer la partie ».
 * @param {MouseEvent} event - The click.
 */
const onComputerModeClick = (event) => {
  const isGameStarted = isLinkOpeningClick(event) && isOpenElsewhereClick(event);
  if (isGameStarted) keepShownNickname();
};

/**
 * Listens to every click on the link of a mode, the middle button included.
 * @param {object} params
 * @param {string} params.selector - The selector of the link, which a page may not have.
 * @param {(event: MouseEvent) => void} params.onClick - What a click runs.
 */
const listenToModeClicks = ({ selector, onClick }) => {
  const modeElem = document.querySelector(selector);
  modeElem?.addEventListener('click', onClick);
  modeElem?.addEventListener('auxclick', onClick);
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
 * fills in the nickname that this device kept, and keeps the one that the player types, or that the
 * field shows when they start a game, online or against the computer.
 */
const startHomePage = () => {
  watchErasing();
  startHeader();
  startComputerSetup({ onStart: keepShownNickname });
  const nicknameElem = document.querySelector(ONLINE_SELECTORS.nicknameInput);
  if (!nicknameElem) return;

  showKeptNickname();
  nicknameElem.addEventListener('input', onNicknameInput);
  listenToModeClicks({ selector: ONLINE_SELECTORS.onlineMode, onClick: onOnlineModeClick });
  listenToModeClicks({ selector: COMPUTER_SELECTORS.setupOpener, onClick: onComputerModeClick });
  window.addEventListener('pageshow', onPageShow);
  watchNicknameField();
};

document.addEventListener('DOMContentLoaded', startHomePage);
