import { startComputerSetup } from './computer-setup.js';
import { ONLINE_SELECTORS } from './online-constants.js';
import { startRules } from './rules-dialog.js';
import { readNickname, saveNickname } from './seat-store.js';

/**
 * Keeps the nickname as the player types it, for the online game that they create or join next.
 * @param {InputEvent} event - The change of the field.
 */
const onNicknameInput = (event) => {
  saveNickname({ nickname: event.target.value });
};

/**
 * Lets « Première fois ? Voir comment jouer » open the rules and « Contre l’ordinateur » the setup
 * of a game against the computer, fills in the nickname that this device kept, and keeps the one
 * that the player types.
 */
const startHomePage = () => {
  startRules();
  startComputerSetup();
  const nicknameElem = document.querySelector(ONLINE_SELECTORS.nicknameInput);
  if (!nicknameElem) return;

  nicknameElem.value = readNickname();
  nicknameElem.addEventListener('input', onNicknameInput);
};

document.addEventListener('DOMContentLoaded', startHomePage);
