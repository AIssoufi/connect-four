import { describe, it, expect } from 'vitest';
import {
  countPlayedTokens, countPlayerTokens, findLastMoveCell, getBoardKey, getCellClassName,
  getColumnTabIndex, getDroppedCell, getLandingRowIndex, getNextColumnIndex, getNextPlayer,
  getPlayerColorName, getPluralText, getPositionNumber, getStatusPlayers, getTokensLeft,
  getTokensPerPlayer, hasOwnKey, isBoardSize, isColumnFull, isDrawableBoard, isGameOver,
  isGameStatus,
} from './utils.js';

const PLAYERS = ['red', 'yellow'];

/** A board of 2 rows and 3 columns, top row first, whose first column is full. */
const BOARD = [
  ['red', 0, 0],
  ['yellow', 'red', 0],
];

const GAME = {
  id: 'abc',
  players: PLAYERS,
  lastPlayerWhoPlayed: 'red',
  winner: 'no winner',
  state: 'playing',
  board: BOARD,
};

describe('hasOwnKey', () => {
  const table = { red: 'rouge', empty: undefined };

  it('finds an own key, even with an undefined value', () => {
    expect(hasOwnKey({ table, key: 'red' })).toBe(true);
    expect(hasOwnKey({ table, key: 'empty' })).toBe(true);
  });

  it('finds an own number key from its number', () => {
    expect(hasOwnKey({ table: { 400: 'Refusé.' }, key: 400 })).toBe(true);
  });

  it.each(['yellow', '', 'toString', '__proto__', 'constructor', undefined, null, 0])(
    'finds no own key %o',
    (key) => {
      expect(hasOwnKey({ table, key })).toBe(false);
    },
  );

  it.each([undefined, null])('finds no key in the missing table %o', (missingTable) => {
    expect(hasOwnKey({ table: missingTable, key: 'toString' })).toBe(false);
    expect(hasOwnKey({ table: missingTable, key: 'red' })).toBe(false);
  });
});

describe('getPlayerColorName', () => {
  it('names the color of each player', () => {
    expect(getPlayerColorName('red')).toBe('rouge');
    expect(getPlayerColorName('yellow')).toBe('jaune');
  });

  it('returns null for a value that is no known player', () => {
    expect(getPlayerColorName('blue')).toBeNull();
    expect(getPlayerColorName('')).toBeNull();
    expect(getPlayerColorName('toString')).toBeNull();
    expect(getPlayerColorName(undefined)).toBeNull();
    expect(getPlayerColorName(null)).toBeNull();
    expect(getPlayerColorName(0)).toBeNull();
  });
});

describe('isDrawableBoard', () => {
  it('accepts rows of the same length', () => {
    expect(isDrawableBoard(BOARD)).toBe(true);
    expect(isDrawableBoard([[0]])).toBe(true);
  });

  it('refuses a missing, empty or ragged board', () => {
    expect(isDrawableBoard(undefined)).toBe(false);
    expect(isDrawableBoard(null)).toBe(false);
    expect(isDrawableBoard('board')).toBe(false);
    expect(isDrawableBoard([])).toBe(false);
    expect(isDrawableBoard([[]])).toBe(false);
    expect(isDrawableBoard([[0, 0], [0]])).toBe(false);
    expect(isDrawableBoard([[0, 0], 'row'])).toBe(false);
    expect(isDrawableBoard(['row'])).toBe(false);
  });
});

describe('isBoardSize', () => {
  it('tells whether the drawn board has the size of the board', () => {
    expect(isBoardSize({ board: BOARD, rowCount: 2, columnCount: 3 })).toBe(true);
    expect(isBoardSize({ board: BOARD, rowCount: 1, columnCount: 3 })).toBe(false);
    expect(isBoardSize({ board: BOARD, rowCount: 2, columnCount: 4 })).toBe(false);
  });

  it('refuses a page with nothing drawn yet', () => {
    expect(isBoardSize({ board: BOARD, rowCount: 0, columnCount: 0 })).toBe(false);
    expect(isBoardSize({ board: BOARD, rowCount: 2, columnCount: undefined })).toBe(false);
  });

  it('refuses a board the page cannot draw', () => {
    expect(isBoardSize({ board: [], rowCount: 0, columnCount: 0 })).toBe(false);
    expect(isBoardSize({ board: undefined, rowCount: 0, columnCount: 0 })).toBe(false);
  });
});

describe('isGameStatus', () => {
  it('accepts a game status of the API', () => {
    expect(isGameStatus(GAME)).toBe(true);
  });

  it('refuses an error body, a missing field or another value', () => {
    expect(isGameStatus({ message: 'No game has this id.' })).toBe(false);
    expect(isGameStatus({ ...GAME, id: '' })).toBe(false);
    expect(isGameStatus({ ...GAME, id: 3 })).toBe(false);
    expect(isGameStatus({ ...GAME, players: undefined })).toBe(false);
    expect(isGameStatus({ ...GAME, state: null })).toBe(false);
    expect(isGameStatus({ ...GAME, board: [] })).toBe(false);
    expect(isGameStatus(undefined)).toBe(false);
    expect(isGameStatus(null)).toBe(false);
    expect(isGameStatus('game')).toBe(false);
  });
});

describe('getNextPlayer', () => {
  it('returns the player who did not make the last move', () => {
    expect(getNextPlayer({ players: PLAYERS, lastPlayerWhoPlayed: 'red' })).toBe('yellow');
    expect(getNextPlayer({ players: PLAYERS, lastPlayerWhoPlayed: 'yellow' })).toBe('red');
  });

  it('returns the first player before the first move', () => {
    expect(getNextPlayer({ players: PLAYERS, lastPlayerWhoPlayed: 'nobody' })).toBe('red');
    expect(getNextPlayer({ players: PLAYERS })).toBe('red');
  });

  it('returns null without any other player', () => {
    expect(getNextPlayer({ players: [], lastPlayerWhoPlayed: 'red' })).toBeNull();
    expect(getNextPlayer({ players: ['red'], lastPlayerWhoPlayed: 'red' })).toBeNull();
    expect(getNextPlayer({ players: 'red', lastPlayerWhoPlayed: 'yellow' })).toBeNull();
    expect(getNextPlayer({})).toBeNull();
    expect(getNextPlayer()).toBeNull();
  });
});

describe('isGameOver', () => {
  it('tells a game being played from a won or drawn one', () => {
    expect(isGameOver(GAME)).toBe(false);
    expect(isGameOver({ ...GAME, state: 'won' })).toBe(true);
    expect(isGameOver({ ...GAME, state: 'draw' })).toBe(true);
  });

  it('treats a missing game or an unknown state as over, so that no move is sent', () => {
    expect(isGameOver({ ...GAME, state: 'paused' })).toBe(true);
    expect(isGameOver(undefined)).toBe(true);
    expect(isGameOver(null)).toBe(true);
  });
});

describe('isColumnFull', () => {
  it('tells a full column from one with a free cell', () => {
    expect(isColumnFull({ board: BOARD, columnIndex: 0 })).toBe(true);
    expect(isColumnFull({ board: BOARD, columnIndex: 1 })).toBe(false);
    expect(isColumnFull({ board: BOARD, columnIndex: 2 })).toBe(false);
  });

  it('treats a column outside the board as full, so that no move is sent', () => {
    expect(isColumnFull({ board: BOARD, columnIndex: 3 })).toBe(true);
    expect(isColumnFull({ board: BOARD, columnIndex: -1 })).toBe(true);
    expect(isColumnFull({ board: BOARD, columnIndex: 1.5 })).toBe(true);
    expect(isColumnFull({ board: BOARD, columnIndex: NaN })).toBe(true);
    expect(isColumnFull({ board: BOARD, columnIndex: undefined })).toBe(true);
    expect(isColumnFull({ board: [], columnIndex: 0 })).toBe(true);
    expect(isColumnFull({ board: undefined, columnIndex: 0 })).toBe(true);
  });
});

describe('getPositionNumber', () => {
  it('numbers the rows and the columns from 1', () => {
    expect(getPositionNumber(0)).toBe(1);
    expect(getPositionNumber(6)).toBe(7);
  });

  it('returns ? for an index that is not a natural number', () => {
    expect(getPositionNumber(-1)).toBe('?');
    expect(getPositionNumber(1.5)).toBe('?');
    expect(getPositionNumber(NaN)).toBe('?');
    expect(getPositionNumber('2')).toBe('?');
    expect(getPositionNumber(undefined)).toBe('?');
    expect(getPositionNumber(null)).toBe('?');
  });
});

describe('getCellClassName', () => {
  it('adds the class of the token of a player', () => {
    expect(getCellClassName('red')).toBe('cell red-token');
    expect(getCellClassName('yellow')).toBe('cell yellow-token');
  });

  it('draws an empty cell for an empty or unknown value', () => {
    expect(getCellClassName(0)).toBe('cell');
    expect(getCellClassName('blue')).toBe('cell');
    expect(getCellClassName('toString')).toBe('cell');
    expect(getCellClassName(undefined)).toBe('cell');
    expect(getCellClassName(null)).toBe('cell');
  });
});

describe('getBoardKey', () => {
  it('changes only when a cell changes', () => {
    const sameBoard = BOARD.map((row) => [...row]);
    const nextBoard = [['red', 'yellow', 0], ['yellow', 'red', 0]];

    expect(getBoardKey(sameBoard)).toBe(getBoardKey(BOARD));
    expect(getBoardKey(nextBoard)).not.toBe(getBoardKey(BOARD));
  });

  it('returns an empty key for a missing board', () => {
    expect(getBoardKey(undefined)).toBe('');
  });
});

describe('getNextColumnIndex', () => {
  const columnCount = 7;

  it('moves to the previous and the next column', () => {
    expect(getNextColumnIndex({ key: 'ArrowLeft', currentIndex: 3, columnCount })).toBe(2);
    expect(getNextColumnIndex({ key: 'ArrowRight', currentIndex: 3, columnCount })).toBe(4);
  });

  it('wraps around at both ends', () => {
    expect(getNextColumnIndex({ key: 'ArrowLeft', currentIndex: 0, columnCount })).toBe(6);
    expect(getNextColumnIndex({ key: 'ArrowRight', currentIndex: 6, columnCount })).toBe(0);
  });

  it('jumps to the first and the last column', () => {
    expect(getNextColumnIndex({ key: 'Home', currentIndex: 4, columnCount })).toBe(0);
    expect(getNextColumnIndex({ key: 'End', currentIndex: 1, columnCount })).toBe(6);
  });

  it('ignores the keys that do not move the focus', () => {
    expect(getNextColumnIndex({ key: 'Enter', currentIndex: 3, columnCount })).toBeNull();
    expect(getNextColumnIndex({ key: 'ArrowUp', currentIndex: 3, columnCount })).toBeNull();
    expect(getNextColumnIndex({ key: undefined, currentIndex: 3, columnCount })).toBeNull();
  });

  it('starts from the first column when the current index is out of range or missing', () => {
    expect(getNextColumnIndex({ key: 'ArrowRight', currentIndex: 7, columnCount })).toBe(1);
    expect(getNextColumnIndex({ key: 'ArrowRight', currentIndex: -1, columnCount })).toBe(1);
    expect(getNextColumnIndex({ key: 'ArrowRight', currentIndex: 1.5, columnCount })).toBe(1);
    expect(getNextColumnIndex({ key: 'ArrowLeft', currentIndex: undefined, columnCount })).toBe(6);
  });

  it('stays on a single column', () => {
    expect(getNextColumnIndex({ key: 'ArrowRight', currentIndex: 0, columnCount: 1 })).toBe(0);
    expect(getNextColumnIndex({ key: 'ArrowLeft', currentIndex: 0, columnCount: 1 })).toBe(0);
  });

  it('returns null when there is no column', () => {
    expect(getNextColumnIndex({ key: 'ArrowRight', currentIndex: 0, columnCount: 0 })).toBeNull();
    expect(getNextColumnIndex({ key: 'ArrowRight', currentIndex: 0, columnCount: -2 })).toBeNull();
    expect(getNextColumnIndex({ key: 'ArrowRight', currentIndex: 0, columnCount: NaN })).toBeNull();
    expect(getNextColumnIndex({ key: 'Home', currentIndex: 0 })).toBeNull();
  });
});

describe('getColumnTabIndex', () => {
  it('lets the Tab key reach the focused column only', () => {
    expect(getColumnTabIndex({ columnIndex: 0, focusedIndex: 0 })).toBe(0);
    expect(getColumnTabIndex({ columnIndex: 2, focusedIndex: 2 })).toBe(0);
    expect(getColumnTabIndex({ columnIndex: 3, focusedIndex: 2 })).toBe(-1);
  });

  it('skips every column when an index is missing or invalid', () => {
    expect(getColumnTabIndex({ columnIndex: 0 })).toBe(-1);
    expect(getColumnTabIndex({})).toBe(-1);
    expect(getColumnTabIndex({ columnIndex: NaN, focusedIndex: NaN })).toBe(-1);
    expect(getColumnTabIndex({ columnIndex: 0, focusedIndex: NaN })).toBe(-1);
    expect(getColumnTabIndex({ columnIndex: -1, focusedIndex: -1 })).toBe(-1);
    expect(getColumnTabIndex({ columnIndex: 1.5, focusedIndex: 1.5 })).toBe(-1);
  });
});

/** A board of 6 rows and 7 columns, the size of a real game, with no token. */
const EMPTY_GAME_BOARD = Array.from({ length: 6 }, () => Array(7).fill(0));

describe('countPlayerTokens', () => {
  it('counts the tokens of one player', () => {
    expect(countPlayerTokens({ board: BOARD, player: 'red' })).toBe(2);
    expect(countPlayerTokens({ board: BOARD, player: 'yellow' })).toBe(1);
  });

  it('counts nothing for a value that is no known player', () => {
    expect(countPlayerTokens({ board: [[0, 'blue', 'toString']], player: 'blue' })).toBe(0);
    expect(countPlayerTokens({ board: [[0, 0]], player: 0 })).toBe(0);
    expect(countPlayerTokens({ board: BOARD, player: undefined })).toBe(0);
  });

  it('counts nothing on a board that is no list of rows', () => {
    expect(countPlayerTokens({ board: undefined, player: 'red' })).toBe(0);
    expect(countPlayerTokens({ board: 'red', player: 'red' })).toBe(0);
  });
});

describe('countPlayedTokens', () => {
  it('counts the tokens of both players', () => {
    expect(countPlayedTokens(BOARD)).toBe(3);
    expect(countPlayedTokens(EMPTY_GAME_BOARD)).toBe(0);
  });

  it('skips the values that are no known player', () => {
    expect(countPlayedTokens([['red', 'blue', 'toString', null, 'yellow']])).toBe(2);
  });

  it('counts nothing on a board that is no list of rows', () => {
    expect(countPlayedTokens(undefined)).toBe(0);
    expect(countPlayedTokens(null)).toBe(0);
    expect(countPlayedTokens({ length: 2 })).toBe(0);
  });
});

describe('getTokensPerPlayer', () => {
  it('gives each player half the cells', () => {
    expect(getTokensPerPlayer(EMPTY_GAME_BOARD)).toBe(21);
    expect(getTokensPerPlayer(BOARD)).toBe(3);
  });

  it('rounds down for an odd number of cells', () => {
    expect(getTokensPerPlayer([[0, 0, 0]])).toBe(1);
  });

  it('gives no token on a board the page cannot draw', () => {
    expect(getTokensPerPlayer([])).toBe(0);
    expect(getTokensPerPlayer([[0, 0], [0]])).toBe(0);
    expect(getTokensPerPlayer(undefined)).toBe(0);
  });
});

describe('getTokensLeft', () => {
  it('takes the tokens on the board from the tokens a player starts with', () => {
    expect(getTokensLeft({ board: BOARD, player: 'red' })).toBe(1);
    expect(getTokensLeft({ board: BOARD, player: 'yellow' })).toBe(2);
    expect(getTokensLeft({ board: EMPTY_GAME_BOARD, player: 'red' })).toBe(21);
  });

  it('never goes below 0', () => {
    expect(getTokensLeft({ board: [['red', 'red', 'red']], player: 'red' })).toBe(0);
  });

  it('gives no token on a board the page cannot draw', () => {
    expect(getTokensLeft({ board: undefined, player: 'red' })).toBe(0);
  });
});

describe('getLandingRowIndex', () => {
  it('finds the lowest free cell of a column', () => {
    expect(getLandingRowIndex({ board: BOARD, columnIndex: 1 })).toBe(0);
    expect(getLandingRowIndex({ board: BOARD, columnIndex: 2 })).toBe(1);
  });

  it('finds no cell in a full column', () => {
    expect(getLandingRowIndex({ board: BOARD, columnIndex: 0 })).toBeNull();
  });

  it.each([
    ['out of the board', 3],
    ['negative', -1],
    ['not an integer', 1.5],
    ['a string', '1'],
    ['missing', undefined],
    ['null', null],
  ])('finds no cell for a column that is %s', (_case, columnIndex) => {
    expect(getLandingRowIndex({ board: BOARD, columnIndex })).toBeNull();
  });

  it('finds no cell on a board that is no list of rows', () => {
    expect(getLandingRowIndex({ board: undefined, columnIndex: 0 })).toBeNull();
  });
});

describe('getPluralText', () => {
  const TEXTS = { one: 'jeton', other: 'jetons' };

  it('writes 0 and 1 in the singular, as French does', () => {
    expect(getPluralText({ texts: TEXTS, count: 0 })).toBe('jeton');
    expect(getPluralText({ texts: TEXTS, count: 1 })).toBe('jeton');
  });

  it('writes 2 and more in the plural', () => {
    expect(getPluralText({ texts: TEXTS, count: 2 })).toBe('jetons');
    expect(getPluralText({ texts: TEXTS, count: 21 })).toBe('jetons');
  });

  it('falls back on the other text for a category the texts do not give', () => {
    expect(getPluralText({ texts: TEXTS, count: 1000000 })).toBe('jetons');
    expect(getPluralText({ texts: { other: 'jetons' }, count: 1 })).toBe('jetons');
  });
});

describe('getDroppedCell', () => {
  it('finds the cell that one move filled', () => {
    const board = [['red', 'yellow', 0], ['yellow', 'red', 0]];

    expect(getDroppedCell({ previousBoard: BOARD, board }))
      .toEqual({ rowIndex: 0, columnIndex: 1 });
  });

  it('finds no cell when the board did not change, or lost its tokens', () => {
    expect(getDroppedCell({ previousBoard: BOARD, board: BOARD })).toBeNull();
    expect(getDroppedCell({ previousBoard: BOARD, board: [[0, 0, 0], [0, 0, 0]] })).toBeNull();
  });

  it('finds no cell when more than one cell was filled', () => {
    const board = [['red', 'yellow', 'red'], ['yellow', 'red', 0]];

    expect(getDroppedCell({ previousBoard: BOARD, board })).toBeNull();
  });

  it('finds no cell without a board of the same size before', () => {
    expect(getDroppedCell({ previousBoard: undefined, board: BOARD })).toBeNull();
    expect(getDroppedCell({ previousBoard: [['red', 0]], board: BOARD })).toBeNull();
  });

  it('reads a value that is no known player as an empty cell', () => {
    const previousBoard = [['blue', 0], [0, 0]];

    expect(getDroppedCell({ previousBoard, board: [['red', 0], [0, 0]] }))
      .toEqual({ rowIndex: 0, columnIndex: 0 });
  });
});

describe('findLastMoveCell', () => {
  /** The game once yellow played in the last column, on the turn of red. */
  const AFTER_YELLOW = { ...GAME, board: [['red', 0, 0], ['yellow', 'red', 'yellow']] };

  /** The cell of that token of yellow. */
  const YELLOW_CELL = { rowIndex: 1, columnIndex: 2 };

  it('finds the token that the other side added', () => {
    expect(findLastMoveCell({ previousGame: GAME, game: AFTER_YELLOW, seat: 'yellow' }))
      .toEqual(YELLOW_CELL);
  });

  it('finds none for a token of the player', () => {
    expect(findLastMoveCell({ previousGame: GAME, game: AFTER_YELLOW, seat: 'red' })).toBeNull();
  });

  it('keeps the cell outlined before while the board does not change', () => {
    expect(findLastMoveCell({
      previousGame: AFTER_YELLOW, game: { ...AFTER_YELLOW }, seat: 'yellow', previousCell: YELLOW_CELL,
    })).toEqual(YELLOW_CELL);
    expect(findLastMoveCell({ previousGame: AFTER_YELLOW, game: AFTER_YELLOW, seat: 'yellow' }))
      .toBeNull();
  });

  it('finds none without a game before, such as after a reload', () => {
    expect(findLastMoveCell({ game: AFTER_YELLOW, seat: 'yellow', previousCell: YELLOW_CELL }))
      .toBeNull();
    expect(findLastMoveCell({ previousGame: null, game: AFTER_YELLOW, seat: 'yellow' })).toBeNull();
  });

  it('finds none once the game is over, where the rings of the line take over', () => {
    const wonGame = { ...AFTER_YELLOW, state: 'won', winner: 'yellow' };

    expect(findLastMoveCell({ previousGame: GAME, game: wonGame, seat: 'yellow' })).toBeNull();
    const drawnGame = { ...AFTER_YELLOW, state: 'draw' };
    expect(findLastMoveCell({
      previousGame: AFTER_YELLOW, game: drawnGame, seat: 'yellow', previousCell: YELLOW_CELL,
    })).toBeNull();
  });

  it('finds none for another game, or a board that changed by more than one token', () => {
    const emptyGame = { ...GAME, board: [[0, 0, 0], [0, 0, 0]] };

    expect(findLastMoveCell({
      previousGame: { ...GAME, id: 'other' }, game: AFTER_YELLOW, seat: 'yellow',
    })).toBeNull();
    expect(findLastMoveCell({
      previousGame: emptyGame, game: AFTER_YELLOW, seat: 'yellow', previousCell: YELLOW_CELL,
    })).toBeNull();
    expect(findLastMoveCell({
      previousGame: AFTER_YELLOW, game: emptyGame, seat: 'yellow', previousCell: YELLOW_CELL,
    })).toBeNull();
  });

  it('compares games without an id by their boards alone, as an online game', () => {
    const onlineGame = { state: 'playing', board: GAME.board };

    expect(findLastMoveCell({
      previousGame: onlineGame, game: { ...onlineGame, board: AFTER_YELLOW.board }, seat: 'yellow',
    })).toEqual(YELLOW_CELL);
  });

  it.each([
    ['no game', undefined],
    ['a game without a board', { state: 'playing' }],
    ['a board of another size', { ...GAME, board: [['yellow', 0], [0, 0]] }],
  ])('finds none for %s', (name, game) => {
    expect(findLastMoveCell({ previousGame: GAME, game, seat: 'yellow' })).toBeNull();
  });

  it('finds none for a seat that is no player', () => {
    expect(findLastMoveCell({ previousGame: GAME, game: AFTER_YELLOW, seat: undefined }))
      .toBeNull();
  });
});

describe('getStatusPlayers', () => {
  const PLAYING_GAME = {
    players: PLAYERS, lastPlayerWhoPlayed: 'red', winner: 'no winner', state: 'playing',
  };

  it('names the player whose turn it is', () => {
    expect(getStatusPlayers(PLAYING_GAME)).toEqual(['yellow']);
  });

  it('names the winner', () => {
    expect(getStatusPlayers({ ...PLAYING_GAME, state: 'won', winner: 'red' })).toEqual(['red']);
  });

  it('names both players of a draw', () => {
    expect(getStatusPlayers({ ...PLAYING_GAME, state: 'draw' })).toEqual(['red', 'yellow']);
  });

  it('skips the values that are no known player', () => {
    expect(getStatusPlayers({ ...PLAYING_GAME, state: 'won', winner: 'no winner' })).toEqual([]);
    expect(getStatusPlayers({ ...PLAYING_GAME, state: 'draw', players: ['red', 'blue'] })).toEqual(['red']);
    expect(getStatusPlayers({ ...PLAYING_GAME, players: ['blue', 'green'] })).toEqual([]);
  });

  it('names nobody for a game it cannot describe', () => {
    expect(getStatusPlayers({ ...PLAYING_GAME, state: 'paused' })).toEqual([]);
    expect(getStatusPlayers({ ...PLAYING_GAME, state: 'draw', players: undefined })).toEqual([]);
    expect(getStatusPlayers(undefined)).toEqual([]);
    expect(getStatusPlayers(null)).toEqual([]);
  });
});
