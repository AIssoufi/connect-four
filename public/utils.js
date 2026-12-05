import {
  CELL_CLASS_NAME, COLUMN_NAVIGATION_KEYS, EMPTY_CELL, GAME_STATES, PAGE_LOCALE, PLAYER_COLOR_NAMES,
  TAB_INDEX, UNKNOWN_POSITION_NUMBER,
} from './constants.js';

/**
 * Tells whether a table has its own entry for a key, so that an inherited key such as
 * `toString` or `__proto__` never reads as an entry.
 * @param {object} params
 * @param {object|null} [params.table] - The table, by key. A missing table has no entry.
 * @param {unknown} params.key - The key, often from the response of the API.
 * @returns {boolean} `true` when the table has its own entry for the key.
 * @example hasOwnKey({ table: { red: 'rouge' }, key: 'toString' }) // false
 */
export const hasOwnKey = ({ table, key }) => Object.prototype.hasOwnProperty.call(
  table ?? {},
  key,
);

/**
 * Names the color of a player.
 * @param {string} player - The id of a player, such as `red`.
 * @returns {string|null} The name of the player's color, or `null` for any value that is no
 *   known player, including inherited keys such as `toString`.
 * @example getPlayerColorName('yellow') // 'jaune'
 */
export const getPlayerColorName = (player) => {
  const isKnownPlayer = hasOwnKey({ table: PLAYER_COLOR_NAMES, key: player });
  return isKnownPlayer ? PLAYER_COLOR_NAMES[player] : null;
};

/**
 * Tells whether a value is a board the page can draw: a non-empty list of rows of the same
 * non-zero length.
 * @param {unknown} board - The board of a game status, top row first.
 * @returns {boolean} `true` when the page can draw the board.
 */
export const isDrawableBoard = (board) => {
  const hasRows = Array.isArray(board) && board.length > 0 && Array.isArray(board[0]);
  if (!hasRows) {
    return false;
  }

  const columnCount = board[0].length;
  const isRowOfBoard = (row) => Array.isArray(row) && row.length === columnCount;
  return columnCount > 0 && board.every(isRowOfBoard);
};

/**
 * Tells whether the board drawn on the page has the size of a board, so that its cells can be
 * updated in place rather than drawn again.
 * @param {object} params
 * @param {Array<Array<string|number>>} params.board - The board to draw, top row first.
 * @param {number} params.rowCount - The number of rows drawn.
 * @param {number} params.columnCount - The number of cells in the first row drawn.
 * @returns {boolean} `true` when the board has as many rows and columns as the drawn one.
 */
export const isBoardSize = ({ board, rowCount, columnCount }) => isDrawableBoard(board)
  && board.length === rowCount && board[0].length === columnCount;

/**
 * Tells whether a response of the API is a game status the page can show.
 * @param {unknown} game - The parsed body of a response.
 * @returns {boolean} `true` for an object with an id, a list of players, a state and a board
 *   the page can draw.
 */
export const isGameStatus = (game) => {
  const isObject = typeof game === 'object' && game !== null;
  if (!isObject) {
    return false;
  }

  const hasId = typeof game.id === 'string' && game.id !== '';
  const hasPlayers = Array.isArray(game.players);
  const hasState = typeof game.state === 'string';
  return hasId && hasPlayers && hasState && isDrawableBoard(game.board);
};

/**
 * Finds the player whose turn it is: the first player who did not make the last move.
 * @param {object} [params]
 * @param {string[]} [params.players] - The ids of the players, red first.
 * @param {string} [params.lastPlayerWhoPlayed] - The player who made the last move, or
 *   `nobody`.
 * @returns {string|null} The id of the next player, or `null` without any other player.
 * @example getNextPlayer({ players: ['red', 'yellow'], lastPlayerWhoPlayed: 'red' }) // 'yellow'
 */
export const getNextPlayer = ({ players, lastPlayerWhoPlayed } = {}) => {
  if (!Array.isArray(players)) {
    return null;
  }

  return players.find((player) => player !== lastPlayerWhoPlayed) ?? null;
};

/**
 * Tells whether a game is over, won or drawn, so that no move can be played.
 * @param {object} game - The game status.
 * @returns {boolean} `true` unless the game is being played.
 */
export const isGameOver = (game) => game?.state !== GAME_STATES.playing;

/**
 * Tells whether a column has no free cell left.
 * @param {object} params
 * @param {Array<Array<string|number>>} params.board - The board, top row first.
 * @param {number} params.columnIndex - The index of the column, from 0 for the left one.
 * @returns {boolean} `true` when the top cell of the column holds a token, or when the board
 *   has no such column.
 */
export const isColumnFull = ({ board, columnIndex }) => {
  const topRow = Array.isArray(board) ? board[0] : undefined;
  const isInBoard = Array.isArray(topRow) && Number.isInteger(columnIndex)
    && columnIndex >= 0 && columnIndex < topRow.length;
  if (!isInBoard) {
    return true;
  }

  const isTopCellTaken = topRow[columnIndex] !== EMPTY_CELL;
  return isTopCellTaken;
};

/**
 * Turns the index of a row or a column into the number a player reads.
 * @param {number} index - The index of the row or the column, from 0 for the top or left one.
 * @returns {number|string} The index plus one, or `?` when the index is not a natural number.
 * @example getPositionNumber(0) // 1
 */
export const getPositionNumber = (index) => {
  const isValidIndex = Number.isInteger(index) && index >= 0;
  return isValidIndex ? index + 1 : UNKNOWN_POSITION_NUMBER;
};

/**
 * Finds the column button to focus after a key press, wrapping around at both ends.
 * @param {object} params
 * @param {string} params.key - The `key` of the keyboard event.
 * @param {number} params.currentIndex - The index of the focused button. The first column stands
 *   in for a missing index or one out of range.
 * @param {number} params.columnCount - The number of column buttons.
 * @returns {number|null} The index of the button to focus, or `null` when the key does not move
 *   the focus or there is no button.
 * @example getNextColumnIndex({ key: 'ArrowRight', currentIndex: 6, columnCount: 7 }) // 0
 */
export const getNextColumnIndex = ({ key, currentIndex, columnCount }) => {
  const hasColumns = Number.isInteger(columnCount) && columnCount > 0;
  if (!hasColumns) {
    return null;
  }

  const isValidIndex = Number.isInteger(currentIndex)
    && currentIndex >= 0 && currentIndex < columnCount;
  const fromIndex = isValidIndex ? currentIndex : 0;
  const lastIndex = columnCount - 1;

  switch (key) {
    case COLUMN_NAVIGATION_KEYS.previous:
      return fromIndex === 0 ? lastIndex : fromIndex - 1;
    case COLUMN_NAVIGATION_KEYS.next:
      return fromIndex === lastIndex ? 0 : fromIndex + 1;
    case COLUMN_NAVIGATION_KEYS.first:
      return 0;
    case COLUMN_NAVIGATION_KEYS.last:
      return lastIndex;
    default:
      return null;
  }
};

/**
 * Gives a column button the `tabindex` that lets the Tab key reach only the focused column.
 * @param {object} params
 * @param {number} params.columnIndex - The index of the button.
 * @param {number} params.focusedIndex - The index of the focused column.
 * @returns {number} `0` for the focused column, `-1` for the others and for a missing or invalid
 *   index.
 * @example getColumnTabIndex({ columnIndex: 2, focusedIndex: 2 }) // 0
 */
export const getColumnTabIndex = ({ columnIndex, focusedIndex }) => {
  const isFocusedColumn = Number.isInteger(columnIndex) && columnIndex >= 0
    && columnIndex === focusedIndex;
  return isFocusedColumn ? TAB_INDEX.reachable : TAB_INDEX.skipped;
};

/**
 * Builds the class names of a cell of the board.
 * @param {string|number} token - The cell value: a player id, or `0` when empty.
 * @returns {string} The cell classes, plus the class of the player's token, such as `red-token`.
 *   Any value that is no known player draws an empty cell.
 */
export const getCellClassName = (token) => {
  const hasToken = getPlayerColorName(token) !== null;
  return hasToken ? `${CELL_CLASS_NAME} ${token}-token` : CELL_CLASS_NAME;
};

/**
 * Turns a board into a key that changes only when one of its cells changes.
 * @param {Array<Array<string|number>>} board - The board, top row first.
 * @returns {string} The key, to compare with the key of the board drawn last.
 */
export const getBoardKey = (board) => JSON.stringify(board) ?? '';

/**
 * Counts the tokens of a player on a board.
 * @param {object} params
 * @param {Array<Array<string|number>>} params.board - The board, top row first.
 * @param {string} params.player - The id of the player, such as `red`.
 * @returns {number} The number of cells that hold the player's token, `0` for a board that is no
 *   list of rows or for a value that is no known player.
 */
export const countPlayerTokens = ({ board, player }) => {
  const canCount = Array.isArray(board) && getPlayerColorName(player) !== null;
  if (!canCount) return 0;

  return board.flat().filter((token) => token === player).length;
};

/**
 * Counts the tokens of both players on a board: the moves played so far.
 * @param {Array<Array<string|number>>} board - The board, top row first.
 * @returns {number} The number of cells that hold the token of a known player, `0` for a board
 *   that is no list of rows.
 */
export const countPlayedTokens = (board) => {
  if (!Array.isArray(board)) return 0;

  return board.flat().filter((token) => getPlayerColorName(token) !== null).length;
};

/**
 * Finds how many tokens each player starts with: together they fill the board.
 * @param {Array<Array<string|number>>} board - The board, top row first.
 * @returns {number} Half the cells of the board, rounded down, `0` for a board the page cannot
 *   draw.
 */
export const getTokensPerPlayer = (board) => {
  if (!isDrawableBoard(board)) return 0;

  return Math.floor((board.length * board[0].length) / 2);
};

/**
 * Finds how many tokens a player has left.
 * @param {object} params
 * @param {Array<Array<string|number>>} params.board - The board, top row first.
 * @param {string} params.player - The id of the player, such as `red`.
 * @returns {number} The tokens the player started with, less those on the board, never below 0.
 */
export const getTokensLeft = ({ board, player }) => Math.max(
  0,
  getTokensPerPlayer(board) - countPlayerTokens({ board, player }),
);

/**
 * Finds the row where a token dropped in a column lands: the lowest free cell of the column.
 * @param {object} params
 * @param {Array<Array<string|number>>} params.board - The board, top row first.
 * @param {number} params.columnIndex - The index of the column, from 0 for the left one.
 * @returns {number|null} The index of the row, from 0 for the top one, or `null` when the column
 *   is full or not on the board.
 * @example getLandingRowIndex({ board: [[0, 0], ['red', 0]], columnIndex: 0 }) // 0
 */
export const getLandingRowIndex = ({ board, columnIndex }) => {
  if (isColumnFull({ board, columnIndex })) return null;

  const rowIndex = board.findLastIndex((row) => row[columnIndex] === EMPTY_CELL);
  return rowIndex === -1 ? null : rowIndex;
};

/** Picks the plural form of a count as the page language writes it, such as `one` for 0 and 1. */
const PLURAL_RULES = new Intl.PluralRules(PAGE_LOCALE);

/**
 * Picks the text of a count in its plural form.
 * @param {object} params
 * @param {{ one: string, other: string }} params.texts - The text of each plural category.
 * @param {number} params.count - The count.
 * @returns {string} The text of the category of the count, or the `other` one when the language
 *   has a category the texts do not give, such as `many`.
 * @example getPluralText({ texts: { one: 'jeton', other: 'jetons' }, count: 0 }) // 'jeton'
 */
export const getPluralText = ({ texts, count }) => {
  const category = PLURAL_RULES.select(count);
  return hasOwnKey({ table: texts, key: category }) ? texts[category] : texts.other;
};

/**
 * Finds the cell of the token that one move added to a board, so that the page lets it fall.
 * @param {object} params
 * @param {Array<Array<string|number>>} [params.previousBoard] - The board before, top row first.
 * @param {Array<Array<string|number>>} params.board - The board after.
 * @returns {{ rowIndex: number, columnIndex: number } | null} The cell that held no token and
 *   now holds one, or `null` when no cell or more than one did, or when the two boards do not
 *   have the same size, as for a new game.
 */
export const getDroppedCell = ({ previousBoard, board }) => {
  const isSameSize = isDrawableBoard(previousBoard) && isBoardSize({
    board, rowCount: previousBoard.length, columnCount: previousBoard[0].length,
  });
  if (!isSameSize) return null;

  const droppedCells = board.flatMap((row, rowIndex) => row.flatMap((token, columnIndex) => {
    const wasEmpty = getPlayerColorName(previousBoard[rowIndex][columnIndex]) === null;
    const isFilled = getPlayerColorName(token) !== null;
    return wasEmpty && isFilled ? [{ rowIndex, columnIndex }] : [];
  }));
  return droppedCells.length === 1 ? droppedCells[0] : null;
};

/**
 * Finds the token that the other side played last, the computer or the online opponent, which
 * the board outlines until the next move.
 * @param {object} params
 * @param {object} [params.previousGame] - The game shown before, none for the first one, such as
 *   after a reload.
 * @param {object} params.game - The game shown now, with its `board` and its `state`.
 * @param {string} params.seat - The color of the other side, such as `yellow`.
 * @param {{ rowIndex: number, columnIndex: number } | null} [params.previousCell] - The cell
 *   outlined before, which a board that did not change keeps.
 * @returns {{ rowIndex: number, columnIndex: number } | null} The cell of the token that the
 *   other side added, the cell outlined before when the board did not change, or `null`: once the
 *   game is over, for a move of the player, for another game, or for a board that changed by more
 *   than one token.
 * @example findLastMoveCell({ previousGame, game, seat: 'yellow' })
 *   // { rowIndex: 5, columnIndex: 3 }, when yellow just played there
 */
export const findLastMoveCell = ({
  previousGame, game, seat, previousCell = null,
}) => {
  const isSameGame = Boolean(previousGame) && previousGame.id === game?.id;
  if (!isSameGame || isGameOver(game)) return null;

  const droppedCell = getDroppedCell({ previousBoard: previousGame.board, board: game.board });
  if (!droppedCell) {
    const isSameBoard = getBoardKey(previousGame.board) === getBoardKey(game.board);
    return isSameBoard ? previousCell : null;
  }

  const token = game.board[droppedCell.rowIndex][droppedCell.columnIndex];
  return token === seat ? droppedCell : null;
};

/**
 * Finds the players that the status of a game names: the one whose turn it is, the winner, or
 * both players of a draw.
 * @param {object} [game] - The game status, with its `state`, `players`, `lastPlayerWhoPlayed`
 *   and `winner`.
 * @returns {string[]} The ids of the players, without any value that is no known player, empty
 *   for a game the page cannot describe.
 * @example getStatusPlayers({ state: 'won', winner: 'yellow' }) // ['yellow']
 */
export const getStatusPlayers = (game) => {
  const isKnownPlayer = (player) => getPlayerColorName(player) !== null;

  switch (game?.state) {
    case GAME_STATES.playing:
      return [getNextPlayer(game)].filter(isKnownPlayer);
    case GAME_STATES.won:
      return [game.winner].filter(isKnownPlayer);
    case GAME_STATES.draw:
      return Array.isArray(game.players) ? game.players.filter(isKnownPlayer) : [];
    default:
      return [];
  }
};
