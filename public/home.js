import { startComputerSetup } from './computer-setup.js';
import { startHeader } from './header.js';
import { showKeptNickname } from './nickname-field.js';
import { ONLINE_SELECTORS } from './online-constants.js';
import { saveNickname } from './seat-store.js';

/**
 * Keeps the nickname as the player types it, for the online game that they create or join next.
 * @param {InputEvent} event - The change of the field.
 */
const onNicknameInput = (event) => {
  saveNickname({ nickname: event.target.value });
};

/**
 * Fills the header, lets « Contre l’ordinateur » open the setup of a game against the computer,
 * fills in the nickname that this device kept, and keeps the one that the player types. The field
 * is filled in again each time the browser shows the page: a page that comes back with the Back
 * button would hold the nickname that the player erased meanwhile on the privacy page.
 */
const startHomePage = () => {
  startHeader();
  startComputerSetup();
  const nicknameElem = document.querySelector(ONLINE_SELECTORS.nicknameInput);
  if (!nicknameElem) return;

  showKeptNickname();
  nicknameElem.addEventListener('input', onNicknameInput);
  window.addEventListener('pageshow', showKeptNickname);
};

document.addEventListener('DOMContentLoaded', startHomePage);
