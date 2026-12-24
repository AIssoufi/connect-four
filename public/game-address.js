import { GAME_ADDRESS_PARAMS, GAME_ID_PATTERN, GAME_NOT_FOUND_CODE } from './constants.js';
import { isGameOver } from './utils.js';
import { isReturnVisit } from './visit.js';

/**
 * Keeps the game of the page in its address, after the `#`, so that the Back and the Forward
 * buttons find it again. The browser never sends this part of the address to the server, and
 * nothing is added to what it stores. The address of the last game replaces the one before.
 * @param {object} params
 * @param {string} params.gameId - The id of the game.
 * @param {string} [params.you] - The color of the player against the computer, such as `red`; none
 *   for a game where both players share the screen.
 * @example keepGameInAddress({ gameId: 'abc', you: 'red' }) // '…/computer?…#game=abc&you=red'
 */
export const keepGameInAddress = ({ gameId, you }) => {
  const params = new URLSearchParams({ [GAME_ADDRESS_PARAMS.gameId]: gameId });
  if (you) params.set(GAME_ADDRESS_PARAMS.you, you);
  window.history.replaceState(window.history.state, '', `#${params}`);
};

/** Takes the game out of the address of the page, which then starts another one. */
export const forgetGameInAddress = () => {
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, '', `${pathname}${search}`);
};

/**
 * Reads the game that the page shows again: the one of its address, when the player came back with
 * the Back or the Forward button. A link, the address or a reload start a new game, whatever the
 * address holds.
 * @param {object} [params]
 * @param {string} [params.hash] - The address from its `#`, that of the page by default.
 * @param {Performance} [params.timings] - The timings of the browser, those of the page by default.
 * @returns {{ gameId: string, you: string|null } | null} The id of the game and the color of the
 *   player, not checked, or `null` for a page that starts a new game.
 * @example readGameToResume({ hash: '#game=abc&you=red' }) // { gameId: 'abc', you: 'red' }
 */
export const readGameToResume = ({ hash = window.location.hash, timings } = {}) => {
  if (!isReturnVisit(timings)) return null;

  const params = new URLSearchParams(hash.slice(1));
  const gameId = params.get(GAME_ADDRESS_PARAMS.gameId) ?? '';
  if (!GAME_ID_PATTERN.test(gameId)) return null;

  return { gameId, you: params.get(GAME_ADDRESS_PARAMS.you) };
};

/**
 * Tells whether the game that the player comes back to cannot go on, so that the page starts a new
 * one: it is over, or the server deleted it. A server that does not answer says nothing about it.
 * @param {object} [result] - The result of `requestGame`.
 * @returns {boolean} Whether the page should start a new game.
 * @example isGameGone({ error: '…', code: 'game_not_found' }) // true
 */
export const isGameGone = (result) => {
  const isDeleted = result?.code === GAME_NOT_FOUND_CODE;
  const isFinished = result?.game !== undefined && isGameOver(result.game);
  return isDeleted || isFinished;
};
