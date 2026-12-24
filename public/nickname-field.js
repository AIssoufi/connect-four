import { watchKeptValue } from './erasing-watch.js';
import { ONLINE_SELECTORS } from './online-constants.js';
import { cleanNickname, readNickname } from './seat-store.js';

/**
 * Puts the nickname that the browser keeps now in the field, in place of the one that it kept
 * when the page went away. Another nickname, typed and not kept, stays.
 * @param {object} change
 * @param {string} change.previousValue - The nickname kept when the page went away.
 * @param {string} change.value - The nickname kept now.
 */
const replaceShownNickname = ({ previousValue, value }) => {
  const nicknameElem = document.querySelector(ONLINE_SELECTORS.nicknameInput);
  if (!nicknameElem) return;

  const isPreviousShown = cleanNickname(nicknameElem.value) === previousValue;
  if (isPreviousShown) nicknameElem.value = value;
};

/**
 * Keeps « Ton pseudo » in step with the nickname of the browser when Back shows the page from the
 * cache, on the home page and on an invitation. The page starts `watchErasing` first.
 */
export const watchNicknameField = () => {
  watchKeptValue({ readValue: readNickname, onChange: replaceShownNickname });
};
