import {
  GAME_STATES, PLAYER_CARD_CLASS_NAMES, SELECTORS, STYLE_PROPERTIES,
} from './constants.js';
import { setText } from './dom.js';
import { getPlayerCardTexts } from './texts.js';
import {
  getNextPlayer, getTokensLeft, getTokensPerPlayer, isGameOver,
} from './utils.js';

/**
 * Shows the card of each player: its name, the tokens it has left, and whether it plays next or
 * won. Each card names its player with its `data-player` attribute.
 * @param {object} game - The game status that the API returned.
 */
export const renderPlayerCards = (game) => {
  const nextPlayer = isGameOver(game) ? null : getNextPlayer(game);
  const tokensPerPlayer = getTokensPerPlayer(game?.board);

  document.querySelectorAll(SELECTORS.playerCard).forEach((cardElem) => {
    const { player } = cardElem.dataset;
    const isTurn = player === nextPlayer;
    const isWinner = game?.state === GAME_STATES.won && player === game.winner;
    const tokensLeft = getTokensLeft({ board: game?.board, player });
    const texts = getPlayerCardTexts({
      player, tokensLeft, isTurn, isWinner,
    });

    cardElem.setAttribute('aria-label', texts.label);
    cardElem.classList.toggle(PLAYER_CARD_CLASS_NAMES.turn, isTurn);
    cardElem.classList.toggle(PLAYER_CARD_CLASS_NAMES.winner, isWinner);
    setText({ root: cardElem, selector: SELECTORS.playerName, text: texts.name });
    setText({ root: cardElem, selector: SELECTORS.playerTokens, text: texts.tokens });
    setText({ root: cardElem, selector: SELECTORS.playerChipLine, text: texts.chipLine });
    setText({ root: cardElem, selector: SELECTORS.playerPill, text: texts.pill });

    const tokensLeftRatio = tokensPerPlayer > 0 ? tokensLeft / tokensPerPlayer : 0;
    cardElem.querySelector(SELECTORS.tokensBarFill)
      ?.style.setProperty(STYLE_PROPERTIES.tokensLeftRatio, tokensLeftRatio);
  });
};
