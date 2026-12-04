import {
  AIM_CLASS_NAMES, BOARD_PICTURE_CLASS_NAMES, BOARD_PICTURE_TOKENS, COLUMN_PICKER_CLASS_NAME,
  CURRENT_PLAYER_CLASS_PREFIX, EMPTY_CELL, PICKER_TOKEN_CLASS_NAME,
  ROW_CLASS_NAME, STYLE_PROPERTIES, TOKEN_CLASS_NAME, WINNING_CELL_CLASS_NAME,
} from './constants.js';
import { getCellClassName, getPlayerColorName } from './utils.js';
import { getWinningCellIndex } from './winning-cells.js';

/**
 * Creates an element with its class names.
 * @param {object} params
 * @param {string} params.tagName - The tag of the element.
 * @param {string} params.className - Its class names.
 * @returns {HTMLElement} The element.
 */
const createElem = ({ tagName, className }) => {
  const elem = document.createElement(tagName);
  elem.className = className;
  return elem;
};

/**
 * Reads a board written as text, one string per row: `R` and `Y` are tokens, any other
 * character an empty cell.
 * @param {unknown} rows - The rows, top row first.
 * @returns {Array<Array<string|number>>} The board, as the API writes it; empty for rows that are
 *   no array of strings.
 */
export const readBoardPicture = (rows) => {
  const isTextBoard = Array.isArray(rows) && rows.every((row) => typeof row === 'string');
  if (!isTextBoard) return [];

  return rows.map((row) => [...row].map((character) => (
    BOARD_PICTURE_TOKENS[character] ?? EMPTY_CELL
  )));
};

/**
 * Draws the strip over the board: a dashed circle per column, and the token of the player over
 * the column aimed at.
 * @param {object} params
 * @param {number} params.columnCount - The number of columns.
 * @param {number|undefined} params.aimColumn - The column aimed at, none by default.
 * @returns {HTMLElement} The strip.
 */
const buildStrip = ({ columnCount, aimColumn }) => {
  const stripElem = createElem({ tagName: 'div', className: BOARD_PICTURE_CLASS_NAMES.strip });
  const pickerElems = Array.from({ length: columnCount }, (column, columnIndex) => {
    const pickerElem = createElem({ tagName: 'span', className: COLUMN_PICKER_CLASS_NAME });
    pickerElem.classList.toggle(AIM_CLASS_NAMES.picker, columnIndex === aimColumn);
    pickerElem.append(createElem({ tagName: 'span', className: PICKER_TOKEN_CLASS_NAME }));
    return pickerElem;
  });
  stripElem.append(...pickerElems);
  return stripElem;
};

/**
 * Draws a board, still and hidden from screen readers, with the classes of the board of the
 * game: its tokens, the column aimed at and the cell where the token would land, and the line
 * that won, its rings appearing one after the other. Its width comes from the stylesheet.
 * @param {object} [params]
 * @param {string[]} [params.rows] - The board as text, top row first, from `readBoardPicture`.
 * @param {string} [params.player] - The player who aims, such as `red`, for the color of the
 *   strip and of the landing cell.
 * @param {number} [params.aimColumn] - The column aimed at, from 0.
 * @param {{ row: number, column: number }} [params.landingCell] - The cell where the token of the
 *   column aimed at would land.
 * @param {Array<{ row: number, column: number }>} [params.winningCells] - The line that won, in
 *   the order its rings appear.
 * @returns {HTMLElement} The picture, with its strip and its board.
 */
export const buildBoardPicture = ({
  rows, player, aimColumn, landingCell, winningCells = [],
} = {}) => {
  const board = readBoardPicture(rows);
  const columnCount = Math.max(0, ...board.map((row) => row.length));
  const pictureElem = createElem({ tagName: 'div', className: BOARD_PICTURE_CLASS_NAMES.picture });
  pictureElem.setAttribute('aria-hidden', 'true');
  if (getPlayerColorName(player) !== null) {
    pictureElem.classList.add(`${CURRENT_PLAYER_CLASS_PREFIX}${player}`);
  }

  const boardElem = createElem({ tagName: 'div', className: BOARD_PICTURE_CLASS_NAMES.board });
  const hasAim = Number.isInteger(aimColumn) && aimColumn >= 0 && aimColumn < columnCount;
  if (hasAim) {
    boardElem.classList.add(AIM_CLASS_NAMES.board);
    boardElem.style.setProperty(STYLE_PROPERTIES.aimColumn, aimColumn);
  }

  const rowElems = board.map((row, rowIndex) => {
    const rowElem = createElem({ tagName: 'div', className: ROW_CLASS_NAME });
    row.forEach((token, columnIndex) => {
      const cellElem = createElem({ tagName: 'span', className: getCellClassName(token) });
      const winIndex = getWinningCellIndex({ winningCells, rowIndex, columnIndex });
      if (winIndex !== -1) {
        cellElem.classList.add(WINNING_CELL_CLASS_NAME);
        cellElem.style.setProperty(STYLE_PROPERTIES.winIndex, winIndex);
      }
      const isLandingCell = landingCell?.row === rowIndex && landingCell?.column === columnIndex;
      cellElem.classList.toggle(AIM_CLASS_NAMES.landingCell, isLandingCell);
      cellElem.append(createElem({ tagName: 'span', className: TOKEN_CLASS_NAME }));
      rowElem.append(cellElem);
    });
    return rowElem;
  });
  boardElem.append(...rowElems);

  const stripElem = buildStrip({ columnCount, aimColumn: hasAim ? aimColumn : undefined });
  pictureElem.append(stripElem, boardElem);
  return pictureElem;
};
