import { describe, it, expect } from 'vitest';
import {
  fillText, getCellLabel, getChipLine, getColumnLabel, getLocalMoveLine, getMoveNumberText,
  getMoveRefusal, getMoveText, getPlayerCardTexts, getStatusDetail, getStatusText,
  getTokensLeftText, getTouchHint,
} from './texts.js';
import { DRAW_DETAIL_TEXT, DRAW_TEXT, GAME_OVER_MESSAGE } from './constants.js';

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

/** The number of rows and of columns of the board of a real game. */
const ROW_COUNT = 6;
const COLUMN_COUNT = 7;

/** A game that red won, on a board of the size of a real game. */
const WON_GAME = {
  ...GAME,
  state: 'won',
  winner: 'red',
  board: Array.from({ length: ROW_COUNT }, () => Array(COLUMN_COUNT).fill(0)),
};

describe('fillText', () => {
  it('puts each value in its placeholder', () => {
    const values = { number: 3, color: 'rouge' };

    expect(fillText({ template: 'Colonne {number} : {color}', values })).toBe('Colonne 3 : rouge');
  });

  it('keeps a placeholder that has no value', () => {
    expect(fillText({ template: 'Au tour de {color}.', values: {} })).toBe('Au tour de {color}.');
    expect(fillText({ template: 'Au tour de {color}.', values: { color: undefined } }))
      .toBe('Au tour de {color}.');
    expect(fillText({ template: 'Au tour de {color}.', values: undefined }))
      .toBe('Au tour de {color}.');
    expect(fillText({ template: 'Au tour de {color}.', values: null })).toBe('Au tour de {color}.');
    expect(fillText({ template: '{toString}', values: {} })).toBe('{toString}');
  });

  it('writes 0, and leaves a text without placeholder as it is', () => {
    expect(fillText({ template: 'Colonne {number}', values: { number: 0 } })).toBe('Colonne 0');
    expect(fillText({ template: 'Match nul.', values: { color: 'rouge' } })).toBe('Match nul.');
    expect(fillText({ template: '', values: {} })).toBe('');
  });
});

describe('getMoveText', () => {
  it('names the player, then the column and the row of the cell, numbered from 1', () => {
    expect(getMoveText({ board: BOARD, rowIndex: 1, columnIndex: 1 }))
      .toBe('Rouge a joué en colonne 2, ligne 2.');
    expect(getMoveText({ board: BOARD, rowIndex: 1, columnIndex: 0 }))
      .toBe('Jaune a joué en colonne 1, ligne 2.');
  });

  it('names the bottom row of a real board as row 6', () => {
    const board = WON_GAME.board.map((row) => [...row]);
    board[ROW_COUNT - 1][3] = 'red';

    expect(getMoveText({ board, rowIndex: ROW_COUNT - 1, columnIndex: 3 }))
      .toBe('Rouge a joué en colonne 4, ligne 6.');
  });

  it.each([
    ['an empty cell', { board: BOARD, rowIndex: 0, columnIndex: 2 }],
    ['a token of an unknown player', { board: [['green']], rowIndex: 0, columnIndex: 0 }],
    ['a row out of the board', { board: BOARD, rowIndex: 2, columnIndex: 0 }],
    ['a column out of the board', { board: BOARD, rowIndex: 0, columnIndex: 3 }],
    ['a negative index', { board: BOARD, rowIndex: -1, columnIndex: 0 }],
    ['a missing board', { rowIndex: 0, columnIndex: 0 }],
    ['a board that is no list of rows', { board: 'red', rowIndex: 0, columnIndex: 0 }],
  ])('writes nothing for %s', (name, params) => {
    expect(getMoveText(params)).toBe('');
  });
});

describe('getStatusText', () => {
  it('says whose turn it is', () => {
    expect(getStatusText(GAME)).toBe('Au tour de jaune');
    expect(getStatusText({ ...GAME, lastPlayerWhoPlayed: 'nobody' })).toBe('Au tour de rouge');
  });

  it('says who won, without the winning cells', () => {
    expect(getStatusText({ ...GAME, state: 'won', winner: 'red' })).toBe('Rouge a gagné');
    expect(getStatusText({ ...WON_GAME, winner: 'yellow', winningCells: [{ row: 5, column: 0 }] }))
      .toBe('Jaune a gagné');
  });

  it('says that the game is a draw', () => {
    expect(getStatusText({ ...GAME, state: 'draw' })).toBe(DRAW_TEXT);
  });

  it('returns an empty text for a game it cannot describe', () => {
    expect(getStatusText({ ...GAME, state: 'won', winner: 'no winner' })).toBe('');
    expect(getStatusText({ ...GAME, players: ['blue', 'green'] })).toBe('');
    expect(getStatusText({ ...GAME, players: undefined })).toBe('');
    expect(getStatusText({ ...GAME, state: 'paused' })).toBe('');
    expect(getStatusText(undefined)).toBe('');
    expect(getStatusText(null)).toBe('');
  });
});

describe('getStatusDetail', () => {
  it('describes a diagonal line from its left end, rows and columns numbered from 1', () => {
    const winningCells = [
      { row: 2, column: 6 }, { row: 3, column: 5 }, { row: 4, column: 4 }, { row: 5, column: 3 },
    ];

    expect(getStatusDetail({ ...WON_GAME, winner: 'yellow', winningCells }))
      .toBe('Quatre jetons alignés en diagonale, de la ligne 6 colonne 4 à la ligne 3 colonne 7.');
  });

  it('describes a vertical line from its bottom end', () => {
    const winningCells = [2, 3, 4, 5].map((row) => ({ row, column: 0 }));

    expect(getStatusDetail({ ...WON_GAME, winningCells }))
      .toBe('Quatre jetons alignés à la verticale, de la ligne 6 colonne 1 à la ligne 3 colonne 1.');
  });

  it('counts the tokens of a longer horizontal line', () => {
    const winningCells = [0, 1, 2, 3, 4].map((column) => ({ row: 5, column }));

    expect(getStatusDetail({ ...WON_GAME, winner: 'yellow', winningCells }))
      .toBe('Cinq jetons alignés à l’horizontale, de la ligne 6 colonne 1 à la ligne 6 colonne 5.');
  });

  it('lists the cells of two lines won at once', () => {
    const winningCells = [
      { row: 2, column: 3 }, { row: 3, column: 3 }, { row: 4, column: 3 },
      { row: 5, column: 0 }, { row: 5, column: 1 }, { row: 5, column: 2 }, { row: 5, column: 3 },
    ];

    expect(getStatusDetail({ ...WON_GAME, winningCells })).toBe(
      'Jetons gagnants\u00a0: ligne 3 colonne 4, ligne 4 colonne 4, ligne 5 colonne 4, ligne 6 colonne 1, ligne 6 colonne 2, ligne 6 colonne 3 et ligne 6 colonne 4.',
    );
  });

  it('lists the only cell of the winning cells that is a cell of the board', () => {
    const winningCells = [
      { row: 5, column: 6 }, { row: 6, column: 0 }, { row: 0, column: 7 }, { row: -1, column: 0 },
      { row: 1.5, column: 0 }, { row: '1', column: 0 }, { row: Number.NaN, column: 0 },
      { row: 1 }, null, 'ligne 1', [1, 2],
    ];

    expect(getStatusDetail({ ...WON_GAME, winningCells })).toBe('Jetons gagnants\u00a0: ligne 6 colonne 7.');
  });

  it.each([
    ['empty', []],
    ['missing', undefined],
    ['null', null],
    ['not a list', { row: 0, column: 0 }],
    ['a list without cell position', [null, { row: -1, column: 0 }]],
    ['outside the board', [{ row: 6, column: 0 }]],
  ])('says nothing of the line when the winning cells are %s', (_case, winningCells) => {
    expect(getStatusDetail({ ...WON_GAME, winningCells })).toBe('');
  });

  it('says why a draw is a draw', () => {
    expect(getStatusDetail({ ...GAME, state: 'draw' })).toBe(DRAW_DETAIL_TEXT);
  });

  it('says nothing while the game is played, or for a game it cannot describe', () => {
    expect(getStatusDetail(GAME)).toBe('');
    expect(getStatusDetail({ ...WON_GAME, winner: 'blue' })).toBe('');
    expect(getStatusDetail({ ...GAME, state: 'paused' })).toBe('');
    expect(getStatusDetail(undefined)).toBe('');
    expect(getStatusDetail(null)).toBe('');
  });
});

describe('getMoveNumberText', () => {
  it('numbers the move to play from the tokens on the board', () => {
    expect(getMoveNumberText(GAME)).toBe('Coup n°\u00a04');
    expect(getMoveNumberText({ ...WON_GAME, state: 'playing' })).toBe('Coup n°\u00a01');
  });

  it('counts the moves of a game that is over', () => {
    expect(getMoveNumberText({ ...GAME, state: 'won' })).toBe('Partie terminée · 3 coups');
    expect(getMoveNumberText({ ...GAME, state: 'draw' })).toBe('Partie terminée · 3 coups');
  });

  it('writes one move, and no move, in the singular', () => {
    expect(getMoveNumberText({ ...GAME, state: 'won', board: [['red', 0]] }))
      .toBe('Partie terminée · 1 coup');
    expect(getMoveNumberText({ ...WON_GAME })).toBe('Partie terminée · 0 coup');
  });

  it('counts only the tokens of known players, and reads a missing board as empty', () => {
    expect(getMoveNumberText({ ...GAME, board: [['blue', 'toString', 'red']] }))
      .toBe('Coup n°\u00a02');
    expect(getMoveNumberText({ ...GAME, board: undefined })).toBe('Coup n°\u00a01');
  });

  it('returns an empty text for a game it cannot describe', () => {
    expect(getMoveNumberText({ ...GAME, state: 'paused' })).toBe('');
    expect(getMoveNumberText(undefined)).toBe('');
    expect(getMoveNumberText(null)).toBe('');
  });
});

describe('getTokensLeftText', () => {
  it.each([
    [17, '17 jetons'],
    [2, '2 jetons'],
    [1, '1 jeton'],
    [0, '0 jeton'],
  ])('writes %s tokens left as every card says them (M3)', (tokensLeft, text) => {
    expect(getTokensLeftText(tokensLeft)).toBe(text);
  });
});

describe('getChipLine', () => {
  it('writes the pill, then the tokens left', () => {
    expect(getChipLine({ pill: 'À toi', tokens: '18 jetons' })).toBe('À toi · 18 jetons');
  });

  it.each([
    ['an empty pill', ''],
    ['no pill', undefined],
  ])('writes the tokens alone for %s', (_case, pill) => {
    expect(getChipLine({ pill, tokens: '17 jetons' })).toBe('17 jetons');
  });
});

describe('getTouchHint', () => {
  /** The line before any tap, the same in the three modes (T3). */
  const HINT = 'Touche une colonne pour viser, puis touche-la encore pour jouer.';

  it.each([
    [0, 'Touche encore la colonne 1 pour lâcher ton jeton.'],
    [6, 'Touche encore la colonne 7 pour lâcher ton jeton.'],
  ])('tells to tap column index %s again once a tap aimed at it', (columnIndex, line) => {
    expect(getTouchHint(columnIndex)).toBe(line);
  });

  it.each([
    ['no column', null],
    ['no value', undefined],
    ['a column that is no integer', 1.5],
    ['a negative column', -1],
    ['a column given as text', '2'],
    ['a column that is not a number', Number.NaN],
  ])('says how to play for %s', (_case, columnIndex) => {
    expect(getTouchHint(columnIndex)).toBe(HINT);
  });
});

describe('getLocalMoveLine', () => {
  it.each([
    ['red', 4, 'Rouge a joué en colonne 5.'],
    ['yellow', 0, 'Jaune a joué en colonne 1.'],
  ])('names the move of %s in column index %s (J3, screen 01)', (player, columnIndex, line) => {
    expect(getLocalMoveLine({ player, columnIndex })).toBe(line);
  });

  it.each([
    ['no column', 'red', null],
    ['a column that is no integer', 'red', 1.5],
    ['a negative column', 'red', -1],
    ['a column given as text', 'red', '2'],
    ['an unknown player', 'green', 2],
    ['no player', undefined, 2],
  ])('writes nothing for %s', (_case, player, columnIndex) => {
    expect(getLocalMoveLine({ player, columnIndex })).toBe('');
  });
});

describe('getPlayerCardTexts', () => {
  it('writes the card of the player to play, and its chip', () => {
    expect(getPlayerCardTexts({ player: 'yellow', tokensLeft: 18, isTurn: true })).toEqual({
      name: 'Jaune',
      label: 'Joueur jaune, à son tour',
      pill: 'À toi',
      tokens: '18 jetons',
      chipLine: 'À toi · 18 jetons',
    });
  });

  it('writes the card of a player who waits', () => {
    expect(getPlayerCardTexts({ player: 'red', tokensLeft: 17 })).toEqual({
      name: 'Rouge',
      label: 'Joueur rouge',
      pill: '',
      tokens: '17 jetons',
      chipLine: '17 jetons',
    });
  });

  it('writes the card of the winner, even if it was its turn', () => {
    expect(getPlayerCardTexts({
      player: 'yellow', tokensLeft: 14, isTurn: true, isWinner: true,
    })).toEqual({
      name: 'Jaune',
      label: 'Joueur jaune, victoire',
      pill: 'Victoire',
      tokens: '14 jetons',
      chipLine: 'Victoire · 14 jetons',
    });
  });

  it('writes one token, and no token, in the singular', () => {
    expect(getPlayerCardTexts({ player: 'red', tokensLeft: 1 }).tokens).toBe('1 jeton');
    expect(getPlayerCardTexts({ player: 'red', tokensLeft: 0 }).chipLine).toBe('0 jeton');
  });

  it.each([
    ['an unknown color', 'blue'],
    ['an inherited key', 'toString'],
    ['missing', undefined],
  ])('writes nothing for a player that is %s', (_case, player) => {
    expect(getPlayerCardTexts({ player, tokensLeft: 3, isTurn: true })).toEqual({
      name: '', label: '', pill: '', tokens: '', chipLine: '',
    });
  });
});

describe('getColumnLabel', () => {
  it('names a column, and says when it is full', () => {
    expect(getColumnLabel({ columnIndex: 2, isFull: false })).toBe('Colonne 3');
    expect(getColumnLabel({ columnIndex: 2, isFull: true })).toBe('Colonne 3 pleine');
  });

  it('writes ? for an invalid column', () => {
    expect(getColumnLabel({ columnIndex: undefined, isFull: false })).toBe('Colonne ?');
  });
});

describe('getMoveRefusal', () => {
  it('accepts a move in a column with a free cell', () => {
    expect(getMoveRefusal({ game: GAME, columnIndex: 1 })).toBeNull();
  });

  it('refuses a move in a full column', () => {
    expect(getMoveRefusal({ game: GAME, columnIndex: 0 })).toBe('La colonne 1 est pleine.');
  });

  it('refuses any move once the game is over', () => {
    expect(getMoveRefusal({ game: { ...GAME, state: 'won' }, columnIndex: 1 }))
      .toBe(GAME_OVER_MESSAGE);
    expect(getMoveRefusal({ game: { ...GAME, state: 'draw' }, columnIndex: 1 }))
      .toBe(GAME_OVER_MESSAGE);
    expect(getMoveRefusal({ game: undefined, columnIndex: 1 })).toBe(GAME_OVER_MESSAGE);
  });

  it('refuses a move in a column outside the board', () => {
    expect(getMoveRefusal({ game: GAME, columnIndex: 3 })).toBe('La colonne 4 est pleine.');
    expect(getMoveRefusal({ game: GAME, columnIndex: undefined })).toBe('La colonne ? est pleine.');
  });
});

describe('getCellLabel', () => {
  it('numbers the row and the column from 1, then names the color of the token', () => {
    expect(getCellLabel({ rowIndex: 2, columnIndex: 1, token: 'red' }))
      .toBe('Ligne 3, colonne 2\u00a0: rouge');
  });

  it('labels the corners of the board', () => {
    expect(getCellLabel({ rowIndex: 0, columnIndex: 0, token: 0 }))
      .toBe('Ligne 1, colonne 1\u00a0: vide');
    expect(getCellLabel({ rowIndex: 5, columnIndex: 6, token: 'yellow' }))
      .toBe('Ligne 6, colonne 7\u00a0: jaune');
  });

  it('reads a value that is no known player as an empty cell, as the board draws it', () => {
    expect(getCellLabel({ rowIndex: 0, columnIndex: 0, token: 'blue' }))
      .toBe('Ligne 1, colonne 1\u00a0: vide');
    expect(getCellLabel({ rowIndex: 0, columnIndex: 0, token: 'toString' }))
      .toBe('Ligne 1, colonne 1\u00a0: vide');
    expect(getCellLabel({ rowIndex: 0, columnIndex: 0, token: undefined }))
      .toBe('Ligne 1, colonne 1\u00a0: vide');
    expect(getCellLabel({ rowIndex: 0, columnIndex: 0, token: null }))
      .toBe('Ligne 1, colonne 1\u00a0: vide');
  });

  it('says that a token of the line that won is a winning token', () => {
    expect(getCellLabel({
      rowIndex: 2, columnIndex: 0, token: 'red', isWinning: true,
    })).toBe('Ligne 3, colonne 1\u00a0: rouge, jeton gagnant');
    expect(getCellLabel({
      rowIndex: 5, columnIndex: 6, token: 'yellow', isWinning: true,
    })).toBe('Ligne 6, colonne 7\u00a0: jaune, jeton gagnant');
  });

  it.each([
    ['false', false],
    ['missing', undefined],
    ['the string true', 'true'],
    ['1', 1],
  ])('reads a plain token when the winning flag is %s', (_case, isWinning) => {
    expect(getCellLabel({
      rowIndex: 2, columnIndex: 0, token: 'red', isWinning,
    })).toBe('Ligne 3, colonne 1\u00a0: rouge');
  });

  it('never calls an empty or unknown cell a winning token', () => {
    expect(getCellLabel({
      rowIndex: 0, columnIndex: 0, token: 0, isWinning: true,
    })).toBe('Ligne 1, colonne 1\u00a0: vide');
    expect(getCellLabel({
      rowIndex: 0, columnIndex: 0, token: 'blue', isWinning: true,
    })).toBe('Ligne 1, colonne 1\u00a0: vide');
  });

  it('writes ? for a missing or invalid row or column', () => {
    expect(getCellLabel({ token: 'red' })).toBe('Ligne ?, colonne ?\u00a0: rouge');
    expect(getCellLabel({ token: 'red', isWinning: true }))
      .toBe('Ligne ?, colonne ?\u00a0: rouge, jeton gagnant');
    expect(getCellLabel({ rowIndex: -1, columnIndex: 1.5, token: 'red' }))
      .toBe('Ligne ?, colonne ?\u00a0: rouge');
  });
});
