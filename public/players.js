import {
  GAME_STATES, PLAYER_CARD_CLASS_NAMES, SELECTORS, STYLE_PROPERTIES,
} from './constants.js';
import { setText } from './dom.js';
import { getPlayerCardTexts } from './texts.js';
import {
  getNextPlayer, getTokensLeft, getTokensPerPlayer, isGameOver,
} from './utils.js';

/**
 * Shows the card of each player from the texts that a function writes for it. Each card names its
 * player with its `data-player` attribute.
 * @param {object} params
 * @param {object} params.game - The game status.
 * @param {(cardState: { player: string, tokensLeft: number, isTurn: boolean,
 *   isWinner: boolean }) => object} params.getTexts - Writes the texts of a card, as
 *   `getPlayerCardTexts` does. The texts of an online card also say whether the card is the one
 *   of the player, else of the opponent, and whether its player is online; those of a game
 *   against the computer say whether the card is the computer's.
 * @param {Document|Element|ShadowRoot} [params.root] - Where the cards are: the page by default,
 *   or a part of it, such as a state of the page of the components.
 */
export const renderCardsFromTexts = ({ game, getTexts, root = document }) => {
  const nextPlayer = isGameOver(game) ? null : getNextPlayer(game);
  const tokensPerPlayer = getTokensPerPlayer(game?.board);

  root.querySelectorAll(SELECTORS.playerCard).forEach((cardElem) => {
    const { player } = cardElem.dataset;
    const isTurn = player === nextPlayer;
    const isWinner = game?.state === GAME_STATES.won && player === game.winner;
    const tokensLeft = getTokensLeft({ board: game?.board, player });
    const texts = getTexts({
      player, tokensLeft, isTurn, isWinner,
    });

    cardElem.setAttribute('aria-label', texts.label);
    cardElem.classList.toggle(PLAYER_CARD_CLASS_NAMES.turn, isTurn);
    cardElem.classList.toggle(PLAYER_CARD_CLASS_NAMES.winner, isWinner);
    cardElem.classList.toggle(PLAYER_CARD_CLASS_NAMES.offline, texts.isOnline === false);
    cardElem.classList.toggle(PLAYER_CARD_CLASS_NAMES.computer, texts.isComputer === true);
    cardElem.classList.toggle(PLAYER_CARD_CLASS_NAMES.opponent, texts.isYou === false);
    setText({ root: cardElem, selector: SELECTORS.playerName, text: texts.name });
    setText({ root: cardElem, selector: SELECTORS.playerTokens, text: texts.tokens });
    setText({ root: cardElem, selector: SELECTORS.playerChipLine, text: texts.chipLine });
    setText({ root: cardElem, selector: SELECTORS.playerPill, text: texts.pill });
    setText({
      root: cardElem, selector: SELECTORS.playerPresence, text: texts.presence ?? '',
    });

    const tokensLeftRatio = tokensPerPlayer > 0 ? tokensLeft / tokensPerPlayer : 0;
    cardElem.querySelector(SELECTORS.tokensBarFill)
      ?.style.setProperty(STYLE_PROPERTIES.tokensLeftRatio, tokensLeftRatio);
  });
};

/**
 * Shows the card of each player of a local game: its color, the tokens it has left, and whether
 * it plays next or won.
 * @param {object} game - The game status that the API returned.
 */
export const renderPlayerCards = (game) => renderCardsFromTexts({
  game, getTexts: getPlayerCardTexts,
});
