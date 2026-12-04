import {
  GAME_STATE_ATTRIBUTE, GAME_STATES, PLAYER_TOKEN_CLASS_SUFFIX, SELECTORS, STATUS_TOKEN_CLASS_NAME,
} from './constants.js';
import { setText } from './dom.js';
import { getMoveNumberText, getStatusDetail, getStatusText } from './texts.js';
import { getStatusPlayers } from './utils.js';

/**
 * Draws the tokens before the status, one per player it names, unless they are drawn already.
 * @param {string[]} players - The ids of the players, such as `['red', 'yellow']` for a draw.
 */
const renderStatusTokens = (players) => {
  const tokensElem = document.querySelector(SELECTORS.statusTokens);
  const playersKey = players.join(' ');
  if (!tokensElem || tokensElem.dataset.players === playersKey) return;

  const tokenElems = players.map((player) => {
    const tokenElem = document.createElement('span');
    tokenElem.className = `${STATUS_TOKEN_CLASS_NAME} ${player}${PLAYER_TOKEN_CLASS_SUFFIX}`;
    return tokenElem;
  });
  tokensElem.replaceChildren(...tokenElems);
  tokensElem.dataset.players = playersKey;
};

/**
 * Shows the state of a game above the board: the move number, the tokens of the players it
 * names, whose turn it is or the result, and how the game ended. The state also goes on the
 * `data-state` attribute of the body, which the stylesheet reads; an unknown state removes it.
 * @param {object} params
 * @param {object} params.game - The game status that the API returned.
 * @param {string} [params.statusText] - The status to show instead of the one of `getStatusText`,
 *   such as the name of a player of an online game.
 * @param {string} [params.moveNumberText] - The line above the status to show instead of the one
 *   of `getMoveNumberText`, such as for an online game that a player quit.
 * @param {string} [params.detailText] - The line under the status to show instead of the one of
 *   `getStatusDetail`.
 */
export const renderStatus = ({
  game,
  statusText = getStatusText(game),
  moveNumberText = getMoveNumberText(game),
  detailText = getStatusDetail(game),
}) => {
  const isKnownState = Object.values(GAME_STATES).includes(game?.state);
  if (isKnownState) {
    document.body.setAttribute(GAME_STATE_ATTRIBUTE, game.state);
  } else {
    document.body.removeAttribute(GAME_STATE_ATTRIBUTE);
  }
  setText({ selector: SELECTORS.moveNumber, text: moveNumberText });
  renderStatusTokens(getStatusPlayers(game));
  setText({ selector: SELECTORS.status, text: statusText });
  setText({ selector: SELECTORS.detail, text: detailText });
};
