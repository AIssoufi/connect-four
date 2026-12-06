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
  document.body.innerHTML = '<p id="move-number"></p><p id="last-move"></p>'
    + '<h1><span id="status-tokens"></span><span id="game-status"></span></h1>'
    + '<p id="game-detail"></p>';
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

describe('renderStatus, the last move for screen readers', () => {
  /** The game of `PLAYING_GAME` once yellow played in the second column. */
  const AFTER_YELLOW = {
    ...PLAYING_GAME, lastPlayerWhoPlayed: 'yellow', board: [[0, 0], ['red', 'yellow']],
  };
  /** A new game, with an empty board. */
  const NEW_GAME = { ...PLAYING_GAME, lastPlayerWhoPlayed: null, board: [[0, 0], [0, 0]] };

  /**
   * Records the changes of the line of the last move, as a screen reader hears them.
   * @returns {MutationRecord[]} The list that fills up with each change.
   */
  const watchLastMove = () => {
    const records = [];
    new MutationObserver((mutations) => records.push(...mutations)).observe(
      document.querySelector(SELECTORS.lastMove),
      { childList: true, characterData: true, subtree: true },
    );
    return records;
  };

  /**
   * Waits for the observers to run, as they run after the code that changed the page.
   * @returns {Promise<void>} Resolves once they ran.
   */
  const flushObservers = () => Promise.resolve();

  it('writes nothing for the first game that the page shows, whatever its board', () => {
    renderStatus({ game: AFTER_YELLOW });

    expect(getText(SELECTORS.lastMove)).toBe('');
  });

  it('writes the first move of a game, then the status', () => {
    renderStatus({ game: NEW_GAME });

    renderStatus({ game: PLAYING_GAME });

    expect(getText(SELECTORS.lastMove)).toBe('Rouge a joué en colonne 1, ligne 2.');
    expect(getText(SELECTORS.status)).toBe('Au tour de jaune');
  });

  it('writes each move with its player', () => {
    renderStatus({ game: NEW_GAME });
    renderStatus({ game: PLAYING_GAME });

    renderStatus({ game: AFTER_YELLOW });

    expect(getText(SELECTORS.lastMove)).toBe('Jaune a joué en colonne 2, ligne 2.');
    expect(getText(SELECTORS.status)).toBe('Au tour de rouge');
  });

  it('writes the move that won before the winner', () => {
    renderStatus({ game: AFTER_YELLOW });

    renderStatus({ game: WON_GAME });

    expect(getText(SELECTORS.lastMove)).toBe('Rouge a joué en colonne 1, ligne 1.');
    expect(getText(SELECTORS.status)).toBe('Rouge a gagné');
  });

  it('writes the move that filled the board before the draw', () => {
    renderStatus({ game: { ...AFTER_YELLOW, board: [[0, 'red'], ['red', 'yellow']] } });

    renderStatus({
      game: { ...AFTER_YELLOW, state: 'draw', board: [['yellow', 'red'], ['red', 'yellow']] },
    });

    expect(getText(SELECTORS.lastMove)).toBe('Jaune a joué en colonne 1, ligne 1.');
    expect(getText(SELECTORS.detail)).toBe(DRAW_DETAIL_TEXT);
  });

  it('keeps the move, untouched, while the board does not change', async () => {
    renderStatus({ game: NEW_GAME });
    renderStatus({ game: PLAYING_GAME });
    const records = watchLastMove();

    renderStatus({ game: PLAYING_GAME, statusText: 'Karim est parti' });
    await flushObservers();

    expect(records).toEqual([]);
    expect(getText(SELECTORS.lastMove)).toBe('Rouge a joué en colonne 1, ligne 2.');
    expect(getText(SELECTORS.status)).toBe('Karim est parti');
  });

  it('changes the line once per move', async () => {
    renderStatus({ game: NEW_GAME });
    const records = watchLastMove();

    renderStatus({ game: PLAYING_GAME });
    renderStatus({ game: PLAYING_GAME });
    await flushObservers();

    expect(records).toHaveLength(1);
  });

  it.each([
    ['a new game', NEW_GAME],
    ['a board that gained two tokens', { ...WON_GAME, board: [['red', 'yellow'], ['red', 0]] }],
    ['a board of another size', { ...PLAYING_GAME, board: [[0, 0, 0], ['red', 0, 0]] }],
    ['a game without a board', { ...PLAYING_GAME, board: undefined }],
    ['no game', undefined],
  ])('clears the move for %s', (name, game) => {
    renderStatus({ game: NEW_GAME });
    renderStatus({ game: PLAYING_GAME });

    renderStatus({ game });

    expect(getText(SELECTORS.lastMove)).toBe('');
  });

  it('writes the move with the function it is given, with the cell that the move filled', () => {
    const cells = [];
    const describeMove = (cell) => {
      cells.push(cell);
      return 'Karim a joué.';
    };
    renderStatus({ game: NEW_GAME, describeMove });

    renderStatus({ game: PLAYING_GAME, describeMove });

    expect(cells).toEqual([{ board: PLAYING_GAME.board, rowIndex: 1, columnIndex: 0 }]);
    expect(getText(SELECTORS.lastMove)).toBe('Karim a joué.');
  });

  it('writes the next move once the board changed without one', () => {
    renderStatus({ game: PLAYING_GAME });
    renderStatus({ game: NEW_GAME });

    renderStatus({ game: { ...PLAYING_GAME, board: [[0, 0], [0, 'red']] } });

    expect(getText(SELECTORS.lastMove)).toBe('Rouge a joué en colonne 2, ligne 2.');
  });

  it('does not fail on a page without the line of the last move', () => {
    document.querySelector(SELECTORS.lastMove).remove();

    expect(() => renderStatus({ game: PLAYING_GAME })).not.toThrow();
    expect(getText(SELECTORS.status)).toBe('Au tour de jaune');
  });
});
