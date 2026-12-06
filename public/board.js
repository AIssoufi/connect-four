import {
  AIM_CLASS_NAMES, COLUMN_PICKER_CLASS_NAME, CURRENT_PLAYER_CLASS_PREFIX,
  DROPPING_CELL_CLASS_NAME, LAST_MOVE_CELL_CLASS_NAME, PICKER_TOKEN_CLASS_NAME, PLAYER_COLOR_NAMES,
  ROW_CLASS_NAME, SELECTORS, STYLE_PROPERTIES, TOKEN_CLASS_NAME, VISUALLY_HIDDEN_CLASS_NAME,
  WINNING_CELL_CLASS_NAME,
} from './constants.js';
import { getFocusedColumnIndex } from './keyboard.js';
import { getCellLabel, getColumnLabel } from './texts.js';
import {
  getBoardKey, getCellClassName, getColumnTabIndex, getDroppedCell, getLandingRowIndex,
  getNextPlayer, isBoardSize, isColumnFull, isGameOver,
} from './utils.js';
import { getWinningCellIndex } from './winning-cells.js';

/** The key of the board drawn last, from `getBoardKey`. */
let drawnBoardKey;

/** The board drawn last, top row first, to find the token that the next board adds. */
let drawnBoard;

/**
 * Draws the rows and the cells of an empty board, once per board size. Each cell holds its token,
 * hidden while the cell is empty, and a hidden text that a screen reader reads.
 * @param {object} params
 * @param {HTMLElement} params.boardElem - The element of the board.
 * @param {number} params.rowCount - The number of rows.
 * @param {number} params.columnCount - The number of cells in each row.
 */
const buildBoard = ({ boardElem, rowCount, columnCount }) => {
  const rowElems = Array.from({ length: rowCount }, (row, rowIndex) => {
    const rowElem = document.createElement('div');
    rowElem.className = ROW_CLASS_NAME;
    rowElem.setAttribute('role', 'row');

    for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
      const cellElem = document.createElement('div');
      const tokenElem = document.createElement('span');
      const labelElem = document.createElement('span');
      cellElem.setAttribute('role', 'cell');
      cellElem.dataset.row = rowIndex;
      cellElem.dataset.column = columnIndex;
      tokenElem.className = TOKEN_CLASS_NAME;
      tokenElem.setAttribute('aria-hidden', 'true');
      labelElem.className = VISUALLY_HIDDEN_CLASS_NAME;
      cellElem.append(tokenElem, labelElem);
      rowElem.appendChild(cellElem);
    }

    return rowElem;
  });

  boardElem.replaceChildren(...rowElems);
};

/**
 * Finds the element of a cell of the board drawn on the page.
 * @param {object} params
 * @param {HTMLElement} params.boardElem - The element of the board.
 * @param {number} params.rowIndex - The index of the row, from 0 for the top one.
 * @param {number} params.columnIndex - The index of the column, from 0 for the left one.
 * @returns {HTMLElement|undefined} The cell, or `undefined` when the board has no such cell.
 */
const getCellElem = ({ boardElem, rowIndex, columnIndex }) => (
  boardElem.children[rowIndex]?.children[columnIndex]
);

/**
 * Shows the tokens of a board, marks the ones of the line that won, and lets the token just played
 * fall into its cell. The cells are updated in place, and nothing changes when the board is the
 * one drawn last, so that a screen reader keeps its place in the board: the winning cells come
 * with the move that changes the board.
 * @param {object} params
 * @param {Array<Array<string|number>>} params.board - The board, top row first.
 * @param {Array<{ row: number, column: number }>} params.winningCells - The cells that won, from
 *   `getWinningCells`, empty while nobody won.
 */
export const renderBoard = ({ board, winningCells }) => {
  const boardKey = getBoardKey(board);
  if (boardKey === drawnBoardKey) {
    return;
  }

  const boardElem = document.querySelector(SELECTORS.board);
  const isDrawnAtSize = isBoardSize({
    board,
    rowCount: boardElem.children.length,
    columnCount: boardElem.firstElementChild?.children.length,
  });
  if (!isDrawnAtSize) {
    buildBoard({ boardElem, rowCount: board.length, columnCount: board[0].length });
  }

  board.forEach((row, rowIndex) => {
    row.forEach((token, columnIndex) => {
      const cellElem = getCellElem({ boardElem, rowIndex, columnIndex });
      cellElem.className = getCellClassName(token);
      const winIndex = getWinningCellIndex({ winningCells, rowIndex, columnIndex });
      const isWinning = winIndex !== -1;
      cellElem.classList.toggle(WINNING_CELL_CLASS_NAME, isWinning);
      cellElem.style.setProperty(STYLE_PROPERTIES.winIndex, Math.max(winIndex, 0));
      cellElem.querySelector(SELECTORS.cellLabel).textContent = getCellLabel({
        rowIndex, columnIndex, token, isWinning,
      });
    });
  });

  const droppedCell = isDrawnAtSize ? getDroppedCell({ previousBoard: drawnBoard, board }) : null;
  if (droppedCell) {
    const cellElem = getCellElem({ boardElem, ...droppedCell });
    cellElem.style.setProperty(STYLE_PROPERTIES.dropRows, droppedCell.rowIndex);
    cellElem.classList.add(DROPPING_CELL_CLASS_NAME);
  }

  drawnBoardKey = boardKey;
  drawnBoard = board;
};

/**
 * Marks with a dashed outline the token played last, by either player of a local game, by the
 * computer or by the online opponent, so that the player sees where it went; the outline of any
 * other cell goes.
 * Call it after `renderBoard`, which redraws the classes of the cells of a new board.
 * @param {{ rowIndex: number, columnIndex: number } | null} cell - The cell of that token, top
 *   row first, or `null` to mark none, such as on the turn of the other side or once the game is
 *   over.
 */
export const renderLastMoveOutline = (cell) => {
  const boardElem = document.querySelector(SELECTORS.board);
  if (!boardElem) return;

  const markedElem = cell ? getCellElem({ boardElem, ...cell }) : undefined;
  boardElem.querySelectorAll(`.${LAST_MOVE_CELL_CLASS_NAME}`).forEach((cellElem) => {
    if (cellElem !== markedElem) cellElem.classList.remove(LAST_MOVE_CELL_CLASS_NAME);
  });
  markedElem?.classList.add(LAST_MOVE_CELL_CLASS_NAME);
};

/**
 * Draws one button per column, with a placeholder token, where a click, Enter or Space drops a
 * token. A click on the control panel finds the column from the `data-column` attribute. Only
 * the focused column is in the Tab order: the arrow keys move between the others.
 * @param {object} params
 * @param {HTMLElement} params.panelElem - The control panel.
 * @param {number} params.columnCount - The number of columns of the board.
 */
const buildColumnPickers = ({ panelElem, columnCount }) => {
  const focusedIndex = getFocusedColumnIndex(columnCount);

  const pickerElems = Array.from({ length: columnCount }, (column, columnIndex) => {
    const pickerElem = document.createElement('button');
    const tokenElem = document.createElement('span');
    pickerElem.type = 'button';
    pickerElem.className = COLUMN_PICKER_CLASS_NAME;
    pickerElem.dataset.column = columnIndex;
    const tabIndex = getColumnTabIndex({ columnIndex, focusedIndex });
    pickerElem.setAttribute('tabindex', tabIndex);
    tokenElem.className = PICKER_TOKEN_CLASS_NAME;
    pickerElem.appendChild(tokenElem);
    return pickerElem;
  });

  panelElem.replaceChildren(...pickerElems);
};

/**
 * Updates the column pickers in place: a full column, or every column once the game is over, is
 * marked disabled, and the play area takes the colors of the player whose turn it is. In an online
 * game, every column is also disabled while the opponent plays.
 * @param {object} params
 * @param {object} params.game - The game status.
 * @param {string} [params.seat] - The seat of this page in an online game, such as `yellow`; none
 *   in a local game, where the page plays both colors.
 */
export const renderControlPanel = ({ game, seat }) => {
  const panelElem = document.querySelector(SELECTORS.controlPanel);
  const columnCount = game.board[0].length;
  if (panelElem.children.length !== columnCount) {
    buildColumnPickers({ panelElem, columnCount });
  }

  const isOver = isGameOver(game);
  const nextPlayer = getNextPlayer(game);
  const canPlay = !isOver && nextPlayer !== null;
  const isOpponentTurn = seat !== undefined && nextPlayer !== seat;
  const canPagePlay = canPlay && !isOpponentTurn;
  const playAreaElem = document.querySelector(SELECTORS.playArea);
  Object.keys(PLAYER_COLOR_NAMES).forEach((player) => {
    const isCurrentPlayer = canPlay && player === nextPlayer;
    playAreaElem?.classList.toggle(`${CURRENT_PLAYER_CLASS_PREFIX}${player}`, isCurrentPlayer);
  });
  panelElem.setAttribute('aria-disabled', String(!canPagePlay));

  Array.from(panelElem.children).forEach((pickerElem, columnIndex) => {
    const isFull = isColumnFull({ board: game.board, columnIndex });
    pickerElem.setAttribute('aria-label', getColumnLabel({ columnIndex, isFull }));
    const isPickerDisabled = !canPagePlay || isFull;
    pickerElem.setAttribute('aria-disabled', String(isPickerDisabled));
  });
};

/**
 * Shows where the next token goes when a player aims at a column, with the mouse, the keyboard or
 * a first tap: the token of the player to play over the column, a light band behind it, and a
 * dashed ring in the cell where the token would land. Nothing shows once the game is over, for a
 * full column, or without a column. While the mouse or the pen aims at the column, the cursor
 * over the board is a pointer (P1).
 * @param {object} params
 * @param {object} [params.game] - The game status shown on the page.
 * @param {number|null} params.columnIndex - The index of the column aimed at, or `null`.
 * @param {boolean} [params.isPointerAim] - Whether the mouse or the pen aims at that column, on a
 *   turn of the page.
 */
export const renderAim = ({ game, columnIndex, isPointerAim = false }) => {
  const boardElem = document.querySelector(SELECTORS.board);
  const pickerElems = Array.from(document.querySelector(SELECTORS.controlPanel).children);
  const canPlay = !isGameOver(game) && getNextPlayer(game) !== null;
  const landingRowIndex = canPlay ? getLandingRowIndex({ board: game.board, columnIndex }) : null;
  const hasAim = landingRowIndex !== null;

  pickerElems.forEach((pickerElem, index) => {
    const isAimed = hasAim && index === columnIndex;
    pickerElem.classList.toggle(AIM_CLASS_NAMES.picker, isAimed);
  });
  boardElem.querySelectorAll(`.${AIM_CLASS_NAMES.landingCell}`).forEach((cellElem) => {
    cellElem.classList.remove(AIM_CLASS_NAMES.landingCell);
  });
  boardElem.classList.toggle(AIM_CLASS_NAMES.board, hasAim);
  boardElem.classList.toggle(AIM_CLASS_NAMES.pointerBoard, hasAim && isPointerAim === true);
  if (!hasAim) {
    return;
  }

  boardElem.style.setProperty(STYLE_PROPERTIES.aimColumn, columnIndex);
  getCellElem({ boardElem, rowIndex: landingRowIndex, columnIndex })
    ?.classList.add(AIM_CLASS_NAMES.landingCell);
};
