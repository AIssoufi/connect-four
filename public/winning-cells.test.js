import { describe, it, expect } from 'vitest';
import {
  getWinningCellIndex, getWinningCells, getWinningLine, isWinningCell,
} from './winning-cells.js';

/** A board of 2 rows and 3 columns, top row first, whose first column is full. */
const BOARD = [
  ['red', 0, 0],
  ['yellow', 'red', 0],
];

const GAME = {
  id: 'abc',
  players: ['red', 'yellow'],
  lastPlayerWhoPlayed: 'red',
  winner: 'no winner',
  state: 'playing',
  board: BOARD,
};

describe('getWinningCells', () => {
  const WINNING_CELLS = [{ row: 0, column: 0 }, { row: 1, column: 0 }];

  it('reads the winning cells of a game', () => {
    expect(getWinningCells({ ...GAME, state: 'won', winningCells: WINNING_CELLS }))
      .toEqual(WINNING_CELLS);
    expect(getWinningCells({ ...GAME, winningCells: [] })).toEqual([]);
  });

  it('keeps the cells of the edges of the board', () => {
    const winningCells = [{ row: 0, column: 0 }, { row: 1, column: 2 }];

    expect(getWinningCells({ ...GAME, winningCells })).toEqual(winningCells);
  });

  it('drops the items that are no cell position', () => {
    const winningCells = [
      { row: 0, column: 0 }, { row: -1, column: 0 }, { row: 0, column: 1.5 },
      { row: '1', column: 0 }, { row: Number.NaN, column: 0 }, { column: 0 }, null, undefined,
      'ligne 1', [0, 0],
    ];

    expect(getWinningCells({ ...GAME, winningCells })).toEqual([{ row: 0, column: 0 }]);
  });

  it('drops the cells one past the last row or the last column of the board', () => {
    const winningCells = [{ row: 2, column: 0 }, { row: 0, column: 3 }, { row: 1, column: 2 }];

    expect(getWinningCells({ ...GAME, winningCells })).toEqual([{ row: 1, column: 2 }]);
  });

  it('returns an empty list for a game without a board', () => {
    expect(getWinningCells({ winningCells: WINNING_CELLS })).toEqual([]);
    expect(getWinningCells({ ...GAME, board: null, winningCells: WINNING_CELLS })).toEqual([]);
    expect(getWinningCells({ ...GAME, board: 'board', winningCells: WINNING_CELLS })).toEqual([]);
  });

  it('returns an empty list for a game without winning cells', () => {
    expect(getWinningCells(GAME)).toEqual([]);
    expect(getWinningCells({ ...GAME, winningCells: null })).toEqual([]);
    expect(getWinningCells({ ...GAME, winningCells: { row: 0, column: 0 } })).toEqual([]);
    expect(getWinningCells({ ...GAME, winningCells: 'none' })).toEqual([]);
    expect(getWinningCells(undefined)).toEqual([]);
    expect(getWinningCells(null)).toEqual([]);
  });
});

describe('isWinningCell', () => {
  const winningCells = [{ row: 2, column: 0 }, { row: 3, column: 1 }];

  it('finds a cell of the winning cells', () => {
    expect(isWinningCell({ winningCells, rowIndex: 2, columnIndex: 0 })).toBe(true);
    expect(isWinningCell({ winningCells, rowIndex: 3, columnIndex: 1 })).toBe(true);
  });

  it('does not take a cell that shares only its row or its column', () => {
    expect(isWinningCell({ winningCells, rowIndex: 2, columnIndex: 1 })).toBe(false);
    expect(isWinningCell({ winningCells, rowIndex: 3, columnIndex: 0 })).toBe(false);
    expect(isWinningCell({ winningCells, rowIndex: '2', columnIndex: 0 })).toBe(false);
  });

  it('finds no cell in an empty list', () => {
    expect(isWinningCell({ winningCells: [], rowIndex: 0, columnIndex: 0 })).toBe(false);
  });

  it('finds no cell without a list', () => {
    expect(isWinningCell({ rowIndex: 0, columnIndex: 0 })).toBe(false);
    expect(isWinningCell()).toBe(false);
  });
});

describe('getWinningCellIndex', () => {
  const winningCells = [{ row: 0, column: 2 }, { row: 1, column: 1 }];

  it('finds the place of a cell in the list', () => {
    expect(getWinningCellIndex({ winningCells, rowIndex: 0, columnIndex: 2 })).toBe(0);
    expect(getWinningCellIndex({ winningCells, rowIndex: 1, columnIndex: 1 })).toBe(1);
  });

  it('gives -1 for a cell the list does not hold', () => {
    expect(getWinningCellIndex({ winningCells, rowIndex: 1, columnIndex: 2 })).toBe(-1);
  });

  it('gives -1 without a list, or for a list of other values', () => {
    expect(getWinningCellIndex({ rowIndex: 0, columnIndex: 0 })).toBe(-1);
    expect(getWinningCellIndex({ winningCells: null, rowIndex: 0, columnIndex: 0 })).toBe(-1);
    expect(getWinningCellIndex({ winningCells: [null, 'a'], rowIndex: 0, columnIndex: 0 })).toBe(-1);
    expect(getWinningCellIndex()).toBe(-1);
  });
});

describe('getWinningLine', () => {
  it('finds a rising diagonal from its left end', () => {
    const winningCells = [
      { row: 2, column: 6 }, { row: 3, column: 5 }, { row: 4, column: 4 }, { row: 5, column: 3 },
    ];

    expect(getWinningLine(winningCells)).toEqual({
      direction: 'diagonal', start: { row: 5, column: 3 }, end: { row: 2, column: 6 }, length: 4,
    });
  });

  it('finds a falling diagonal from its left end', () => {
    const winningCells = [0, 1, 2, 3].map((index) => ({ row: index + 1, column: index }));

    expect(getWinningLine(winningCells)).toEqual({
      direction: 'diagonal', start: { row: 1, column: 0 }, end: { row: 4, column: 3 }, length: 4,
    });
  });

  it('finds a vertical line from its bottom end', () => {
    const winningCells = [2, 3, 4, 5].map((row) => ({ row, column: 6 }));

    expect(getWinningLine(winningCells)).toEqual({
      direction: 'vertical', start: { row: 5, column: 6 }, end: { row: 2, column: 6 }, length: 4,
    });
  });

  it('finds a horizontal line of seven', () => {
    const winningCells = [6, 5, 4, 3, 2, 1, 0].map((column) => ({ row: 5, column }));

    expect(getWinningLine(winningCells)).toEqual({
      direction: 'horizontal', start: { row: 5, column: 0 }, end: { row: 5, column: 6 }, length: 7,
    });
  });

  it('finds no line in two lines won at once', () => {
    const winningCells = [
      { row: 2, column: 3 }, { row: 3, column: 3 }, { row: 4, column: 3 },
      { row: 5, column: 0 }, { row: 5, column: 1 }, { row: 5, column: 2 }, { row: 5, column: 3 },
    ];

    expect(getWinningLine(winningCells)).toBeNull();
  });

  it('finds no line in cells that are not next to each other', () => {
    expect(getWinningLine([{ row: 5, column: 0 }, { row: 5, column: 2 }])).toBeNull();
    expect(getWinningLine([{ row: 5, column: 0 }, { row: 3, column: 1 }])).toBeNull();
  });

  it('finds no line in the same cell twice', () => {
    expect(getWinningLine([{ row: 5, column: 0 }, { row: 5, column: 0 }])).toBeNull();
  });

  it.each([
    ['empty', []],
    ['a single cell', [{ row: 5, column: 0 }]],
    ['missing', undefined],
    ['null', null],
    ['not a list', { row: 5, column: 0 }],
  ])('finds no line when the cells are %s', (_case, winningCells) => {
    expect(getWinningLine(winningCells)).toBeNull();
  });
});
