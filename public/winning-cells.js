import { LINE_DIRECTIONS } from './constants.js';

/**
 * Tells whether a value is a natural number, as the index of a row or a column.
 * @param {unknown} value - The value to check.
 * @returns {boolean} `true` for an integer of 0 or more.
 */
const isNaturalNumber = (value) => Number.isInteger(value) && value >= 0;

/**
 * Tells whether a value is the position of a cell, as `winningCells` gives it.
 * @param {unknown} cell - An item of the `winningCells` of a game status.
 * @returns {boolean} `true` for an object whose `row` and `column` are natural numbers.
 */
const isCellPosition = (cell) => {
  const isObject = typeof cell === 'object' && cell !== null;
  return isObject && isNaturalNumber(cell.row) && isNaturalNumber(cell.column);
};

/**
 * Tells whether a value is the position of a cell of a board.
 * @param {object} params
 * @param {Array<Array<string|number>>} params.board - The rows of the board, top row first.
 * @param {unknown} params.cell - An item of the `winningCells` of a game status.
 * @returns {boolean} `true` for a cell position whose row and column lie on the board.
 */
const isBoardCell = ({ board, cell }) => {
  if (!isCellPosition(cell)) return false;

  const row = board[cell.row];
  const isColumnOnRow = Array.isArray(row) && cell.column < row.length;
  return isColumnOnRow;
};

/**
 * Reads the cells of the line that won a game.
 * @param {object} [game] - The game status.
 * @returns {Array<{ row: number, column: number }>} The `winningCells` of the game, top row first,
 *   without the items that are no cell position or lie outside its board. The list is empty when
 *   the game has no winning cells or no board.
 */
export const getWinningCells = (game) => {
  const winningCells = game?.winningCells;
  const board = game?.board;
  const canReadCells = Array.isArray(winningCells) && Array.isArray(board);
  if (!canReadCells) return [];

  return winningCells.filter((cell) => isBoardCell({ board, cell }));
};

/**
 * Finds the place of a cell in the list of the cells that won, so that their rings appear one
 * after the other.
 * @param {object} params
 * @param {Array<{ row: number, column: number }>} [params.winningCells] - The cells that won,
 *   from `getWinningCells`.
 * @param {number} params.rowIndex - The index of the row, from 0 for the top one.
 * @param {number} params.columnIndex - The index of the column, from 0 for the left one.
 * @returns {number} The index of the cell in the list, `-1` when the list does not hold it or is
 *   no list.
 */
export const getWinningCellIndex = ({ winningCells = [], rowIndex, columnIndex } = {}) => {
  if (!Array.isArray(winningCells)) return -1;

  return winningCells.findIndex((cell) => {
    const isSameCell = cell?.row === rowIndex && cell?.column === columnIndex;
    return isSameCell;
  });
};

/**
 * Tells whether a cell of the board belongs to the line that won.
 * @param {object} params
 * @param {Array<{ row: number, column: number }>} [params.winningCells] - The cells that won,
 *   from `getWinningCells`.
 * @param {number} params.rowIndex - The index of the row, from 0 for the top one.
 * @param {number} params.columnIndex - The index of the column, from 0 for the left one.
 * @returns {boolean} `true` when the list holds the cell, `false` without a list.
 */
export const isWinningCell = ({ winningCells = [], rowIndex, columnIndex } = {}) => (
  getWinningCellIndex({ winningCells, rowIndex, columnIndex }) !== -1
);

/**
 * Orders two cells of a line from its left end, or from its bottom end for a vertical line.
 * @param {{ row: number, column: number }} cell - A cell, top row first.
 * @param {{ row: number, column: number }} otherCell - Another cell.
 * @returns {number} A negative number when `cell` comes first, positive when it comes after.
 */
const compareFromLineStart = (cell, otherCell) => (
  cell.column - otherCell.column || otherCell.row - cell.row
);

/**
 * Names the direction of a line from its steps.
 * @param {object} params
 * @param {number} params.rowStep - The rows from one cell of the line to the next: -1, 0 or 1.
 * @param {number} params.columnStep - The columns from one cell to the next: 0 or 1.
 * @returns {string} A direction of `LINE_DIRECTIONS`.
 */
const getLineDirection = ({ rowStep, columnStep }) => {
  if (columnStep === 0) return LINE_DIRECTIONS.vertical;
  if (rowStep === 0) return LINE_DIRECTIONS.horizontal;
  return LINE_DIRECTIONS.diagonal;
};

/**
 * Finds the straight line that the winning cells of a game make, to describe it from one end to
 * the other.
 * @param {Array<{ row: number, column: number }>} [winningCells] - The cells that won, from
 *   `getWinningCells`, in any order.
 * @returns {{
 *   direction: string,
 *   start: { row: number, column: number },
 *   end: { row: number, column: number },
 *   length: number,
 * } | null} The direction of `LINE_DIRECTIONS`, the cells at both ends, from the left one (the
 *   bottom one for a vertical line), and the number of cells. `null` for fewer than two cells, or
 *   for cells that make no single line of adjacent cells, such as two lines won at once.
 * @example getWinningLine([{ row: 5, column: 3 }, { row: 4, column: 4 }, { row: 3, column: 5 },
 *   { row: 2, column: 6 }]) // { direction: 'diagonal', start: { row: 5, column: 3 }, ... }
 */
export const getWinningLine = (winningCells) => {
  const hasLine = Array.isArray(winningCells) && winningCells.length > 1;
  if (!hasLine) return null;

  const cells = [...winningCells].sort(compareFromLineStart);
  const start = cells[0];
  const end = cells[cells.length - 1];
  const rowStep = Math.sign(end.row - start.row);
  const columnStep = Math.sign(end.column - start.column);
  const isSameCell = rowStep === 0 && columnStep === 0;
  if (isSameCell) return null;

  const isOneLine = cells.every((cell, index) => {
    const isNextCell = cell.row === start.row + index * rowStep
      && cell.column === start.column + index * columnStep;
    return isNextCell;
  });
  if (!isOneLine) return null;

  return {
    direction: getLineDirection({ rowStep, columnStep }),
    start,
    end,
    length: cells.length,
  };
};
