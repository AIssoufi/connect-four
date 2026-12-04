// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it,
} from 'vitest';
import { DRAW_DETAIL_TEXT, SELECTORS } from './constants.js';
import { renderStatus } from './status.js';

const PLAYERS = ['red', 'yellow'];

/** A game of 2 rows and 2 columns where red played once. */
const PLAYING_GAME = {
  players: PLAYERS,
  lastPlayerWhoPlayed: 'red',
  winner: 'no winner',
  state: 'playing',
  board: [[0, 0], ['red', 0]],
};

/** The same board once red won down the first column. */
const WON_GAME = {
  ...PLAYING_GAME,
  winner: 'red',
  state: 'won',
  board: [['red', 0], ['red', 'yellow']],
  winningCells: [{ row: 0, column: 0 }, { row: 1, column: 0 }],
};

/** @returns {string[]} The class names of the tokens drawn before the status. */
const getStatusTokenClassNames = () => Array.from(
  document.querySelector(SELECTORS.statusTokens).children,
  (tokenElem) => tokenElem.className,
);

/**
 * @param {string} selector - The selector of an element of the status.
 * @returns {string} Its text.
 */
const getText = (selector) => document.querySelector(selector).textContent;

beforeEach(() => {
  document.body.removeAttribute('data-state');
  document.body.innerHTML = '<p id="move-number"></p><h1><span id="status-tokens"></span>'
    + '<span id="game-status"></span></h1><p id="game-detail"></p>';
});

describe('renderStatus', () => {
  it('numbers the next move and names the player to play, with their token', () => {
    renderStatus({ game: PLAYING_GAME });

    expect(document.body.getAttribute('data-state')).toBe('playing');
    expect(getText(SELECTORS.moveNumber)).toBe('Coup n°\u00a02');
    expect(getText(SELECTORS.status)).toBe('Au tour de jaune');
    expect(getText(SELECTORS.detail)).toBe('');
    expect(getStatusTokenClassNames()).toEqual(['token status-token yellow-token']);
  });

  it('names the winner and the line that won', () => {
    renderStatus({ game: WON_GAME });

    expect(document.body.getAttribute('data-state')).toBe('won');
    expect(getText(SELECTORS.moveNumber)).toBe('Partie terminée · 3 coups');
    expect(getText(SELECTORS.status)).toBe('Rouge a gagné');
    expect(getText(SELECTORS.detail)).not.toBe('');
    expect(getStatusTokenClassNames()).toEqual(['token status-token red-token']);
  });

  it('draws the tokens of both players for a draw, and says why', () => {
    renderStatus({
      game: { ...PLAYING_GAME, state: 'draw', board: [['red', 'yellow'], ['yellow', 'red']] },
    });

    expect(getText(SELECTORS.detail)).toBe(DRAW_DETAIL_TEXT);
    expect(getStatusTokenClassNames()).toEqual([
      'token status-token red-token', 'token status-token yellow-token',
    ]);
  });

  it('shows the status it is given instead of the color of the player', () => {
    renderStatus({ game: PLAYING_GAME, statusText: 'Karim réfléchit' });

    expect(getText(SELECTORS.status)).toBe('Karim réfléchit');
    expect(getText(SELECTORS.moveNumber)).toBe('Coup n°\u00a02');
    expect(getStatusTokenClassNames()).toEqual(['token status-token yellow-token']);
  });

  it('shows the eyebrow and the detail it is given, such as for a win by forfeit', () => {
    renderStatus({
      game: { ...WON_GAME, winningCells: [] },
      statusText: 'Karim a quitté la partie',
      moveNumberText: 'Partie terminée',
      detailText: 'Tu gagnes par abandon.',
    });

    expect(getText(SELECTORS.moveNumber)).toBe('Partie terminée');
    expect(getText(SELECTORS.status)).toBe('Karim a quitté la partie');
    expect(getText(SELECTORS.detail)).toBe('Tu gagnes par abandon.');
    expect(document.body.getAttribute('data-state')).toBe('won');
  });

  it('writes an empty detail it is given', () => {
    renderStatus({ game: WON_GAME, detailText: '' });

    expect(getText(SELECTORS.detail)).toBe('');
  });

  it('keeps the tokens drawn while they name the same players', () => {
    renderStatus({ game: PLAYING_GAME });
    const tokenElem = document.querySelector(SELECTORS.statusTokens).firstElementChild;

    renderStatus({ game: { ...PLAYING_GAME, board: [['yellow', 0], ['red', 'red']] } });

    expect(document.querySelector(SELECTORS.statusTokens).firstElementChild).toBe(tokenElem);
  });

  it.each([
    ['an unknown state', { ...PLAYING_GAME, state: 'paused' }],
    ['no game', undefined],
  ])('shows nothing for %s', (_case, game) => {
    renderStatus({ game: PLAYING_GAME });

    renderStatus({ game });

    expect(document.body.hasAttribute('data-state')).toBe(false);
    expect(getText(SELECTORS.moveNumber)).toBe('');
    expect(getText(SELECTORS.status)).toBe('');
    expect(getStatusTokenClassNames()).toEqual([]);
  });

  it('draws no token for a winner it does not know', () => {
    renderStatus({ game: { ...WON_GAME, winner: 'green' } });

    expect(getText(SELECTORS.status)).toBe('');
    expect(getText(SELECTORS.detail)).toBe('');
    expect(getStatusTokenClassNames()).toEqual([]);
  });

  it('does not fail on a page without the status', () => {
    document.body.innerHTML = '';

    expect(() => renderStatus({ game: PLAYING_GAME })).not.toThrow();
  });
});
