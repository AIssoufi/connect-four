// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it,
} from 'vitest';
import { PLAYER_CARD_CLASS_NAMES, SELECTORS } from './constants.js';
import { renderOnlinePlayerCards } from './online-players.js';
import { renderPlayerCards } from './players.js';

const PLAYERS = ['red', 'yellow'];

/** A game of 2 rows and 3 columns, 3 tokens each, where red played once. */
const PLAYING_GAME = {
  players: PLAYERS,
  lastPlayerWhoPlayed: 'red',
  winner: 'no winner',
  state: 'playing',
  board: [[0, 0, 0], ['red', 0, 0]],
};

describe('renderOnlinePlayerCards', () => {
  const ONLINE_PLAYERS = {
    red: { nickname: 'Issoufi', online: true },
    yellow: { nickname: 'Karim', online: false },
  };

  /**
   * Builds the markup of a player card of the online page, with its presence.
   * @param {string} player - The id of its player.
   * @returns {string} The HTML of the card.
   */
  const buildOnlineCardHtml = (player) => `<section data-player="${player}">`
    + '<span class="player-pill-text"></span><p class="player-name"></p>'
    + '<p class="player-tokens"></p><p class="player-chip-line"></p>'
    + '<p class="player-presence"></p></section>';

  /**
   * Reads what the online page adds to a card.
   * @param {string} player - The id of its player.
   * @returns {object} Its name, its tokens and the line of its chip, its presence, and whether it
   *   is marked as the opponent's and offline.
   */
  const readOnlineCard = (player) => {
    const cardElem = document.querySelector(`[data-player="${player}"]`);
    return {
      label: cardElem.getAttribute('aria-label'),
      name: cardElem.querySelector(SELECTORS.playerName).textContent,
      tokens: cardElem.querySelector(SELECTORS.playerTokens).textContent,
      chipLine: cardElem.querySelector(SELECTORS.playerChipLine).textContent,
      isOpponent: cardElem.classList.contains(PLAYER_CARD_CLASS_NAMES.opponent),
      presence: cardElem.querySelector(SELECTORS.playerPresence).textContent,
      isOffline: cardElem.classList.contains(PLAYER_CARD_CLASS_NAMES.offline),
    };
  };

  beforeEach(() => {
    document.body.innerHTML = PLAYERS.map(buildOnlineCardHtml).join('');
  });

  it('names the players by their nickname, and marks the card of the player of the page', () => {
    renderOnlinePlayerCards({ game: PLAYING_GAME, you: 'red', players: ONLINE_PLAYERS });

    expect(readOnlineCard('red')).toEqual({
      label: 'Issoufi, toi, rouge',
      name: 'Issoufi',
      tokens: 'Toi · 2 jetons',
      chipLine: 'Toi · 2 jetons',
      isOpponent: false,
      presence: 'En ligne',
      isOffline: false,
    });
    expect(readOnlineCard('yellow')).toEqual({
      label: 'Karim, jaune, à son tour, hors ligne',
      name: 'Karim',
      tokens: '3 jetons',
      chipLine: '3 jetons',
      isOpponent: true,
      presence: 'Hors ligne',
      isOffline: true,
    });
    expect(document.body.textContent).not.toContain('(toi)');
  });

  it('names a player without a nickname by their color', () => {
    renderOnlinePlayerCards({ game: PLAYING_GAME, you: 'yellow', players: undefined });

    expect(readOnlineCard('red')).toMatchObject({ name: 'Rouge', presence: 'Hors ligne' });
    expect(readOnlineCard('yellow')).toMatchObject({ name: 'Jaune', isOpponent: false });
    expect(readOnlineCard('red')).toMatchObject({ isOpponent: true, chipLine: '2 jetons' });
  });

  it('fills only the cards of the part of the page that it is given', () => {
    const boxElem = document.createElement('div');
    boxElem.innerHTML = buildOnlineCardHtml('yellow');

    renderOnlinePlayerCards({
      game: PLAYING_GAME, you: 'red', players: ONLINE_PLAYERS, root: boxElem,
    });

    expect(boxElem.querySelector(SELECTORS.playerName).textContent).toBe('Karim');
    expect(readOnlineCard('yellow').name).toBe('');
  });

  it('leaves the cards of the local game without a presence', () => {
    renderPlayerCards(PLAYING_GAME);

    expect(readOnlineCard('red')).toMatchObject({
      presence: '', isOpponent: false, isOffline: false,
    });
  });
});
