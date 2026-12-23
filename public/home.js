import { startComputerSetup } from './computer-setup.js';
import { startHeader } from './header.js';
import { onNicknameInput, showKeptNickname } from './nickname-field.js';
import { ONLINE_SELECTORS } from './online-constants.js';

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
