import {
  ALIGNED_COUNT_NAMES, CELL_LABEL, CHIP_LINE_TEXT, COLUMN_LABEL, DRAW_DETAIL_TEXT, DRAW_TEXT,
  EMPTY_CELL_NAME, FULL_COLUMN_LABEL, FULL_COLUMN_MESSAGE, GAME_OVER_MESSAGE, GAME_OVER_TEXTS,
  GAME_STATES, LINE_DIRECTION_NAMES, LOCAL_MOVE_LINE_TEXT, MOVE_NUMBER_TEXT, MOVE_TEXT, PAGE_LOCALE,
  PLAYER_CARD_LABEL, PLAYER_CARD_TURN_LABEL, PLAYER_CARD_WINNER_LABEL, TOKENS_LEFT_TEXTS,
  TOUCH_AIM_HINT_TEXT, TOUCH_HINT_TEXT, TURN_PILL_TEXT, TURN_TEXT, WIN_CELLS_TEXT, WIN_LINE_TEXT,
  WIN_TEXT, WINNER_PILL_TEXT, WINNING_CELL_LABEL, WINNING_CELL_NAME,
} from './constants.js';
import {
  countPlayedTokens, getNextPlayer, getPlayerColorName, getPluralText, getPositionNumber,
  hasOwnKey, isColumnFull, isGameOver,
} from './utils.js';
import { getWinningCells, getWinningLine } from './winning-cells.js';

/** Matches a placeholder of a text template, such as `{color}`, and captures its name. */
const PLACEHOLDER_PATTERN = /\{(\w+)\}/g;

/** Joins the items of a list as the page language writes them, such as `a, b et c`. */
const LIST_FORMAT = new Intl.ListFormat(PAGE_LOCALE, { style: 'long', type: 'conjunction' });

/**
 * Writes a text from its template, so that the page copy stays in `constants.js`.
 * @param {object} params
 * @param {string} params.template - The text, with placeholders such as `{color}`.
 * @param {object|null} [params.values] - The value of each placeholder, by name.
 * @returns {string} The text. A placeholder without a value stays as it is.
 * @example fillText({ template: 'Au tour de {color}.', values: { color: 'rouge' } })
 *   // 'Au tour de rouge.'
 */
export const fillText = ({ template, values }) => template.replace(
  PLACEHOLDER_PATTERN,
  (placeholder, name) => {
    const hasValue = hasOwnKey({ table: values, key: name }) && values[name] !== undefined;
    return hasValue ? String(values[name]) : placeholder;
  },
);

/**
 * Writes the name of a color with a capital letter, to start a sentence.
 * @param {string} colorName - The name of a color, such as `rouge`.
 * @returns {string} The name, capitalized.
 */
export const capitalize = (colorName) => `${colorName[0].toUpperCase()}${colorName.slice(1)}`;

/**
 * Names a cell of the board as the texts under the status write it.
 * @param {{ row: number, column: number }} cell - The cell, top row first.
 * @returns {string} The name, with the row and the column numbered from 1.
 * @example getCellName({ row: 5, column: 3 }) // 'ligne 6 colonne 4'
 */
const getCellName = ({ row, column }) => fillText({
  template: WINNING_CELL_NAME,
  values: { row: getPositionNumber(row), column: getPositionNumber(column) },
});

/**
 * Describes the tokens that won a game, under the name of the winner.
 * @param {Array<{ row: number, column: number }>} winningCells - The cells that won, top row
 *   first, from `getWinningCells`.
 * @returns {string} The line, its direction and its two ends, or the list of the cells when they
 *   make more than one line, or an empty text without cells.
 * @example getWinDetail(winningCells) // a diagonal from the bottom of the fourth column
 *   // 'Quatre jetons alignés en diagonale, de la ligne 6 colonne 4 à la ligne 3 colonne 7.'
 */
const getWinDetail = (winningCells) => {
  if (winningCells.length === 0) return '';

  const line = getWinningLine(winningCells);
  if (!line) {
    const cellNames = winningCells.map(getCellName);
    return fillText({ template: WIN_CELLS_TEXT, values: { cells: LIST_FORMAT.format(cellNames) } });
  }

  const isNamedCount = hasOwnKey({ table: ALIGNED_COUNT_NAMES, key: line.length });
  return fillText({
    template: WIN_LINE_TEXT,
    values: {
      count: isNamedCount ? ALIGNED_COUNT_NAMES[line.length] : line.length,
      direction: LINE_DIRECTION_NAMES[line.direction],
      start: getCellName(line.start),
      end: getCellName(line.end),
    },
  });
};

/**
 * Writes the move that put a token in a cell, for screen readers: who played, then the column and
 * the row of the cell.
 * @param {object} params
 * @param {Array<Array<string|number>>} [params.board] - The board after the move, top row first.
 * @param {number} params.rowIndex - The index of the row of the cell, from 0 for the top one.
 * @param {number} params.columnIndex - The index of the column of the cell, from 0 for the left
 *   one.
 * @returns {string} The move, empty when the cell holds no token of a known player.
 * @example getMoveText({ board, rowIndex: 5, columnIndex: 3 }) // a red token in that cell
 *   // 'Rouge a joué colonne 4, ligne 6.'
 */
export const getMoveText = ({ board, rowIndex, columnIndex }) => {
  const colorName = getPlayerColorName(board?.[rowIndex]?.[columnIndex]);
  if (!colorName) return '';

  return fillText({
    template: MOVE_TEXT,
    values: {
      color: capitalize(colorName),
      column: getPositionNumber(columnIndex),
      row: getPositionNumber(rowIndex),
    },
  });
};

/**
 * Writes the state of a game, as the title of the page: whose turn it is, who won, or a draw.
 * @param {object} game - The game status, with its `state`, `players`, `lastPlayerWhoPlayed` and
 *   `winner`.
 * @returns {string} The text to show, empty for a game the page cannot describe.
 * @example getStatusText({ state: 'won', winner: 'red' }) // 'Rouge a gagné'
 */
export const getStatusText = (game) => {
  switch (game?.state) {
    case GAME_STATES.playing: {
      const colorName = getPlayerColorName(getNextPlayer(game));
      return colorName ? fillText({ template: TURN_TEXT, values: { color: colorName } }) : '';
    }
    case GAME_STATES.won: {
      const colorName = getPlayerColorName(game.winner);
      return colorName ? fillText({ template: WIN_TEXT, values: { color: capitalize(colorName) } }) : '';
    }
    case GAME_STATES.draw:
      return DRAW_TEXT;
    default:
      return '';
  }
};

/**
 * Writes the line under the state of a game once it is over: which tokens won, or why it is a
 * draw.
 * @param {object} game - The game status, with its `state`, `winner`, `board` and
 *   `winningCells`.
 * @returns {string} The text to show, empty while the game is played or when the page cannot
 *   describe it.
 * @example getStatusDetail({ state: 'draw' })
 *   // 'Le plateau est plein, personne n’a aligné quatre jetons.'
 */
export const getStatusDetail = (game) => {
  switch (game?.state) {
    case GAME_STATES.won:
      return getPlayerColorName(game.winner) ? getWinDetail(getWinningCells(game)) : '';
    case GAME_STATES.draw:
      return DRAW_DETAIL_TEXT;
    default:
      return '';
  }
};

/**
 * Writes the line above the state of a game: the number of the move to play, or the number of
 * moves of a game that is over.
 * @param {object} game - The game status, with its `state` and `board`.
 * @returns {string} The text to show, empty for a game the page cannot describe.
 * @example getMoveNumberText({ state: 'playing', board }) // with 7 tokens on the board
 *   // 'Coup n° 8'
 */
export const getMoveNumberText = (game) => {
  const playedCount = countPlayedTokens(game?.board);

  switch (game?.state) {
    case GAME_STATES.playing:
      return fillText({ template: MOVE_NUMBER_TEXT, values: { number: playedCount + 1 } });
    case GAME_STATES.won:
    case GAME_STATES.draw:
      return fillText({
        template: getPluralText({ texts: GAME_OVER_TEXTS, count: playedCount }),
        values: { count: playedCount },
      });
    default:
      return '';
  }
};

/**
 * Picks the name of a player card from the role of the player in the game.
 * @param {object} params
 * @param {boolean} params.isTurn - Whether the player plays next.
 * @param {boolean} params.isWinner - Whether the player won.
 * @returns {string} The template of the name, from the constants.
 */
const getPlayerCardLabelTemplate = ({ isTurn, isWinner }) => {
  if (isWinner) return PLAYER_CARD_WINNER_LABEL;
  if (isTurn) return PLAYER_CARD_TURN_LABEL;
  return PLAYER_CARD_LABEL;
};

/**
 * Picks the pill of a player card from the role of the player in the game.
 * @param {object} params
 * @param {boolean} params.isTurn - Whether the player plays next.
 * @param {boolean} params.isWinner - Whether the player won.
 * @returns {string} The text of the pill, empty for a player who neither plays nor won.
 */
const getPlayerPillText = ({ isTurn, isWinner }) => {
  if (isWinner) return WINNER_PILL_TEXT;
  if (isTurn) return TURN_PILL_TEXT;
  return '';
};

/**
 * Writes the tokens that a player has left, as every player card and chip says them (M3).
 * @param {number} tokensLeft - The tokens left.
 * @returns {string} The text, such as `17 jetons`.
 * @example getTokensLeftText(1) // '1 jeton'
 */
export const getTokensLeftText = (tokensLeft) => fillText({
  template: getPluralText({ texts: TOKENS_LEFT_TEXTS, count: tokensLeft }),
  values: { count: tokensLeft },
});

/**
 * Writes the line of a player chip of a narrow screen: its pill, then the tokens left.
 * @param {object} params
 * @param {string} [params.pill] - The pill, such as `À toi`; empty or missing for none.
 * @param {string} params.tokens - The tokens left, from `getTokensLeftText`.
 * @returns {string} The line, such as `À toi · 18 jetons`, or the tokens alone without a pill.
 * @example getChipLine({ pill: 'Moyen', tokens: '17 jetons' }) // 'Moyen · 17 jetons'
 */
export const getChipLine = ({ pill, tokens }) => (pill
  ? fillText({ template: CHIP_LINE_TEXT, values: { pill, tokens } })
  : tokens);

/**
 * Writes the line under the status of a local game that says where the last token went (J3).
 * @param {object} params
 * @param {string} params.player - The player who played it, such as `red`.
 * @param {number|null} params.columnIndex - Its column, from 0; `null` for none.
 * @returns {string} The line, empty without a column or for a value that is no known player.
 * @example getLocalMoveLine({ player: 'red', columnIndex: 4 }) // 'Rouge a joué en colonne 5.'
 */
export const getLocalMoveLine = ({ player, columnIndex }) => {
  const colorName = getPlayerColorName(player);
  const hasColumn = Number.isInteger(columnIndex) && columnIndex >= 0;
  if (!colorName || !hasColumn) return '';

  return fillText({
    template: LOCAL_MOVE_LINE_TEXT,
    values: { color: capitalize(colorName), column: getPositionNumber(columnIndex) },
  });
};

/**
 * Writes the line under the board of a touch screen, the same in the three modes: how to play,
 * then, once a first tap aimed at a column, that a second tap on it plays (R2, T3).
 * @param {number|null} [columnIndex] - The column that a tap aimed at, from 0; `null` for none.
 * @returns {string} The line, the one before any tap for a value that is no column.
 * @example getTouchHint(2) // 'Touche encore la colonne 3 pour lâcher ton jeton.'
 */
export const getTouchHint = (columnIndex) => {
  const hasColumn = Number.isInteger(columnIndex) && columnIndex >= 0;
  if (!hasColumn) return TOUCH_HINT_TEXT;

  return fillText({
    template: TOUCH_AIM_HINT_TEXT,
    values: { number: getPositionNumber(columnIndex) },
  });
};

/**
 * Writes the texts of the card of a player.
 * @param {object} params
 * @param {string} params.player - The id of the player, such as `red`.
 * @param {number} params.tokensLeft - The tokens the player has left.
 * @param {boolean} [params.isTurn] - Whether the player plays next.
 * @param {boolean} [params.isWinner] - Whether the player won.
 * @returns {{ name: string, label: string, pill: string, tokens: string, chipLine: string }}
 *   The name of the player, the name of the card for screen readers, its pill, its tokens left,
 *   and the line of the chip of a narrow screen. Every text is empty for a value that is no known
 *   player.
 * @example getPlayerCardTexts({ player: 'yellow', tokensLeft: 18, isTurn: true })
 *   // { name: 'Jaune', label: 'Joueur jaune, à son tour', pill: 'À toi',
 *   //   tokens: '18 jetons', chipLine: 'À toi · 18 jetons' }
 */
export const getPlayerCardTexts = ({
  player, tokensLeft, isTurn = false, isWinner = false,
}) => {
  const colorName = getPlayerColorName(player);
  if (!colorName) {
    return {
      name: '', label: '', pill: '', tokens: '', chipLine: '',
    };
  }

  const pill = getPlayerPillText({ isTurn, isWinner });
  const tokens = getTokensLeftText(tokensLeft);

  return {
    name: capitalize(colorName),
    label: fillText({
      template: getPlayerCardLabelTemplate({ isTurn, isWinner }),
      values: { color: colorName },
    }),
    pill,
    tokens,
    chipLine: getChipLine({ pill, tokens }),
  };
};

/**
 * Builds the name of a column of the control panel, which says when the column is full.
 * @param {object} params
 * @param {number} params.columnIndex - The index of the column, from 0 for the left one.
 * @param {boolean} params.isFull - Whether the column has no free cell left.
 * @returns {string} The name, with the column numbered from 1.
 * @example getColumnLabel({ columnIndex: 2, isFull: true }) // 'Colonne 3 pleine'
 */
export const getColumnLabel = ({ columnIndex, isFull }) => {
  const template = isFull ? FULL_COLUMN_LABEL : COLUMN_LABEL;
  return fillText({ template, values: { number: getPositionNumber(columnIndex) } });
};

/**
 * Finds why the page refuses a move before sending it: the game is over or the column is full.
 * @param {object} params
 * @param {object} params.game - The game status.
 * @param {number} params.columnIndex - The index of the column, from 0 for the left one.
 * @returns {string|null} The message to show, or `null` when the move can be sent.
 * @example getMoveRefusal({ game, columnIndex: 2 }) // 'La colonne 3 est pleine.'
 */
export const getMoveRefusal = ({ game, columnIndex }) => {
  if (isGameOver(game)) {
    return GAME_OVER_MESSAGE;
  }

  if (isColumnFull({ board: game.board, columnIndex })) {
    return fillText({
      template: FULL_COLUMN_MESSAGE,
      values: { number: getPositionNumber(columnIndex) },
    });
  }

  return null;
};

/**
 * Builds the text that a screen reader reads for a cell of the board.
 * @param {object} params
 * @param {number} params.rowIndex - The index of the row, from 0 for the top one.
 * @param {number} params.columnIndex - The index of the column, from 0 for the left one.
 * @param {string|number} params.token - The cell value: a player id, or `0` when empty.
 * @param {boolean} [params.isWinning] - Whether the cell belongs to the line that won.
 * @returns {string} The row and the column, numbered from 1, then the color of the token, and
 *   that it is a winning token when `isWinning` is `true` for a token of a player. A value that
 *   is no known player reads as an empty cell, as the board draws it, and `?` stands for a
 *   missing or invalid row or column.
 * @example getCellLabel({ rowIndex: 2, columnIndex: 1, token: 'red' })
 *   // 'Ligne 3, colonne 2 : rouge'
 * @example getCellLabel({ rowIndex: 2, columnIndex: 0, token: 'red', isWinning: true })
 *   // 'Ligne 3, colonne 1 : rouge, jeton gagnant'
 */
export const getCellLabel = ({
  rowIndex, columnIndex, token, isWinning = false,
}) => {
  const colorName = getPlayerColorName(token);
  const isWinningToken = isWinning === true && colorName !== null;

  return fillText({
    template: isWinningToken ? WINNING_CELL_LABEL : CELL_LABEL,
    values: {
      row: getPositionNumber(rowIndex),
      column: getPositionNumber(columnIndex),
      content: colorName ?? EMPTY_CELL_NAME,
    },
  });
};
