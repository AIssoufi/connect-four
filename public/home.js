import { ONLINE_SELECTORS } from './online-constants.js';
import { readNickname, saveNickname } from './seat-store.js';

/**
 * Keeps the nickname as the player types it, for the online game that they create or join next.
 * @param {InputEvent} event - The change of the field.
 */
const onNicknameInput = (event) => {
  saveNickname({ nickname: event.target.value });
};

/** Fills in the nickname that this device kept, and keeps the one that the player types. */
const startHomePage = () => {
  const nicknameElem = document.querySelector(ONLINE_SELECTORS.nicknameInput);
  if (!nicknameElem) return;

  nicknameElem.value = readNickname();
  nicknameElem.addEventListener('input', onNicknameInput);
};

document.addEventListener('DOMContentLoaded', startHomePage);
