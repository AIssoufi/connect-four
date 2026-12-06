// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it,
} from 'vitest';
import { PLAYER_CARD_CLASS_NAMES, SELECTORS, STYLE_PROPERTIES } from './constants.js';
import { renderCardsFromTexts, renderPlayerCards } from './players.js';

const PLAYERS = ['red', 'yellow'];

/** A game of 2 rows and 3 columns, 3 tokens each, where red played once. */
const PLAYING_GAME = {
  players: PLAYERS,
  lastPlayerWhoPlayed: 'red',
  winner: 'no winner',
  state: 'playing',
  board: [[0, 0, 0], ['red', 0, 0]],
};

/**
 * Builds the markup of a player card.
 * @param {string} player - The id of its player.
 * @returns {string} The HTML of the card.
 */
const buildCardHtml = (player) => `<section data-player="${player}">`
  + '<span class="player-pill-text"></span><p class="player-name"></p>'
  + '<p class="player-tokens"></p><p class="player-chip-line"></p>'
  + '<div class="tokens-bar"><div class="tokens-bar-fill"></div></div></section>';

/**
 * Reads a player card.
 * @param {string} player - The id of its player.
 * @returns {object} Its name, its state classes, its texts and the share of tokens left.
 */
const readCard = (player) => {
  const cardElem = document.querySelector(`[data-player="${player}"]`);
  const readText = (selector) => cardElem.querySelector(selector).textContent;
  return {
    label: cardElem.getAttribute('aria-label'),
    classes: Object.values(PLAYER_CARD_CLASS_NAMES)
      .filter((className) => cardElem.classList.contains(className)),
    name: readText(SELECTORS.playerName),
    tokens: readText(SELECTORS.playerTokens),
    chipLine: readText(SELECTORS.playerChipLine),
    pill: readText(SELECTORS.playerPill),
    ratio: cardElem.querySelector(SELECTORS.tokensBarFill).style
      .getPropertyValue(STYLE_PROPERTIES.tokensLeftRatio),
  };
};

beforeEach(() => {
  document.body.innerHTML = PLAYERS.map(buildCardHtml).join('');
});

describe('renderPlayerCards', () => {
  it('shows the tokens left of each player, and marks the one who plays next', () => {
    renderPlayerCards(PLAYING_GAME);

    expect(readCard('red')).toEqual({
      label: 'Joueur rouge',
      classes: [],
      name: 'Rouge',
      tokens: '2 jetons',
      chipLine: '2 jetons',
      pill: '',
      ratio: String(2 / 3),
    });
    expect(readCard('yellow')).toMatchObject({
      label: 'Joueur jaune, à son tour',
      classes: [PLAYER_CARD_CLASS_NAMES.turn],
      pill: 'À toi',
      ratio: '1',
    });
  });

  it('marks the winner, and nobody to play', () => {
    renderPlayerCards({
      ...PLAYING_GAME, state: 'won', winner: 'red', board: [['red', 0, 0], ['red', 'yellow', 0]],
    });

    expect(readCard('red')).toMatchObject({
      label: 'Joueur rouge, victoire', classes: [PLAYER_CARD_CLASS_NAMES.winner], pill: 'Victoire',
    });
    expect(readCard('yellow')).toMatchObject({ classes: [], pill: '' });
  });

  it('takes the turn and the win back from a card once they end', () => {
    renderPlayerCards(PLAYING_GAME);

    renderPlayerCards({ ...PLAYING_GAME, state: 'draw' });

    expect(readCard('yellow').classes).toEqual([]);
  });

  it('writes the singular for no token left, as French does', () => {
    renderPlayerCards({ ...PLAYING_GAME, board: [['red', 0], ['red', 0]] });

    expect(readCard('red')).toMatchObject({ tokens: '0 jeton', ratio: '0' });
    expect(readCard('yellow')).toMatchObject({ tokens: '2 jetons' });
  });

  it('leaves a card of an unknown player empty', () => {
    document.body.innerHTML = buildCardHtml('green');

    renderPlayerCards(PLAYING_GAME);

    expect(readCard('green')).toMatchObject({ classes: [], name: '', tokens: '' });
  });

  it.each([
    ['no game', undefined],
    ['a board that is no list of rows', { ...PLAYING_GAME, board: 'full' }],
  ])('shows no token left for %s', (_case, game) => {
    renderPlayerCards(game);

    expect(readCard('red')).toMatchObject({ tokens: '0 jeton', ratio: '0' });
  });

  it('does not fail on a card without a bar', () => {
    document.querySelector(SELECTORS.tokensBarFill).remove();

    expect(() => renderPlayerCards(PLAYING_GAME)).not.toThrow();
  });
});

describe('renderCardsFromTexts', () => {
  /**
   * Writes the texts of a card where yellow is the computer.
   * @param {{ player: string }} cardState - The state of the card.
   * @returns {object} Its texts.
   */
  const getTexts = ({ player }) => ({
    name: player === 'yellow' ? 'Ordinateur' : 'Toi',
    label: player,
    pill: '',
    tokens: '',
    chipLine: '',
    isComputer: player === 'yellow',
  });

  it('marks the card of the computer, and only that one', () => {
    renderCardsFromTexts({ game: PLAYING_GAME, getTexts });

    expect(readCard('yellow').classes).toContain(PLAYER_CARD_CLASS_NAMES.computer);
    expect(readCard('red').classes).not.toContain(PLAYER_CARD_CLASS_NAMES.computer);
  });

  it('takes the mark away when the computer changes sides', () => {
    renderCardsFromTexts({ game: PLAYING_GAME, getTexts });
    renderCardsFromTexts({
      game: PLAYING_GAME,
      getTexts: (cardState) => ({ ...getTexts(cardState), isComputer: cardState.player === 'red' }),
    });

    expect(readCard('yellow').classes).not.toContain(PLAYER_CARD_CLASS_NAMES.computer);
    expect(readCard('red').classes).toContain(PLAYER_CARD_CLASS_NAMES.computer);
  });

  it('marks no card whose texts do not say', () => {
    renderCardsFromTexts({
      game: PLAYING_GAME,
      getTexts: (cardState) => ({ ...getTexts(cardState), isComputer: 'yes' }),
    });

    expect(readCard('yellow').classes).not.toContain(PLAYER_CARD_CLASS_NAMES.computer);
  });

  it('fills only the cards of the part of the page that it is given', () => {
    const boxElem = document.createElement('div');
    boxElem.innerHTML = buildCardHtml('yellow');

    renderCardsFromTexts({ game: PLAYING_GAME, getTexts, root: boxElem });

    expect(boxElem.querySelector(SELECTORS.playerName).textContent).toBe('Ordinateur');
    expect(readCard('yellow').name).toBe('');
  });
});
