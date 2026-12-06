import { getOnlinePlayerCardTexts } from './online-texts.js';
import { renderCardsFromTexts } from './players.js';

/**
 * Shows the card of each player of an online game: its nickname, « Toi · 17 jetons » on the card
 * of the player, the tokens it has left, whether it plays next or won, and whether it is online.
 * @param {object} params
 * @param {object} params.game - The game of the `state` message.
 * @param {string} params.you - The seat of the player of the page.
 * @param {object} [params.players] - The players of the game, from the `state` message.
 * @param {Document|Element|ShadowRoot} [params.root] - Where the cards are, as in
 *   `renderCardsFromTexts`: the page by default.
 */
export const renderOnlinePlayerCards = ({
  game, you, players, root,
}) => renderCardsFromTexts({
  game,
  getTexts: ({ player, ...cardState }) => getOnlinePlayerCardTexts({
    seat: player, you, players, ...cardState,
  }),
  root,
});
