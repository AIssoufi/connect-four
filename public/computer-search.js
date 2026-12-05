/**
 * The search of the computer player: the column that it plays in a board of the API, at one of
 * the levels of `COMPUTER_LEVELS`. A pure module with no import, which the Web Worker of the page
 * and Vitest load as it is.
 *
 * The board is two bitboards, one per player, in 49 bits: 7 columns of 6 cells and a sentinel
 * bit above each column, numbered from the bottom of the left column. The bitwise operators of
 * JavaScript work on 32 bits, so each bitboard is kept in two halves, bits 0 to 31 and bits 32
 * to 48, about 11 times as fast as a `BigInt` (decision 0019).
 *
 * The helpers of the search take their values one by one, not as one object, and read the
 * position from their closure: they run hundreds of thousands of times for one move.
 */

/** The number of columns of the board. */
const COLUMN_COUNT = 7;

/** The number of rows of the board. */
const ROW_COUNT = 6;

/** The bits of a column in a bitboard: its cells, then a sentinel bit that stays 0. */
const COLUMN_BITS = ROW_COUNT + 1;

/** The number of cells of the board, which is also the number of moves of a full game. */
const CELL_COUNT = COLUMN_COUNT * ROW_COUNT;

/** The number of bits of the low half of a bitboard. */
const HALF_BITS = 32;

/** The value of the high half of a bitboard, as a number: 2 to the 32. */
const HIGH_HALF_UNIT = 2 ** HALF_BITS;

/** The order in which the search tries the columns: center first, where more lines pass. */
const COLUMN_ORDER = [3, 2, 4, 1, 5, 0, 6];

/** The center column, whose tokens belong to the most lines. */
const CENTER_COLUMN = 3;

/** The number of tokens of a winning line. */
const LINE_LENGTH = 4;

/**
 * The distance in bits between two neighbor cells of a line, by direction: up a column, along a
 * rising diagonal, along a row, and along a falling diagonal.
 */
const LINE_SHIFTS = [1, COLUMN_BITS + 1, COLUMN_BITS, COLUMN_BITS - 1];

/** The steps of a line on the board, in columns and rows, in the order of `LINE_SHIFTS`. */
const LINE_STEPS = [
  { columnStep: 0, rowStep: 1 },
  { columnStep: 1, rowStep: 1 },
  { columnStep: 1, rowStep: 0 },
  { columnStep: 1, rowStep: -1 },
];

/** The ids of the two players, as the API names them. */
const PLAYER_IDS = ['red', 'yellow'];

/** The value of an empty cell in a board of the API. */
const EMPTY_CELL = 0;

/**
 * The score of a game won at the move about to be played, above any evaluation. The search takes
 * the number of moves played away from it, so that it prefers to win sooner and to lose later.
 */
const WIN_SCORE = 1_000_000;

/** Every score at least this high is a win that the search sees to its end. */
const SURE_WIN_SCORE = WIN_SCORE - CELL_COUNT;

/** The score of a full board, where nobody aligned four tokens. */
const DRAW_SCORE = 0;

/** What a window of four cells that a player can still fill is worth, by the tokens they hold. */
const WINDOW_WEIGHTS = [0, 1, 4, 16];

/** What each token in the center column is worth, on top of its windows. */
const CENTER_WEIGHT = 3;

/** How many positions the search visits between two readings of the clock. */
const CLOCK_INTERVAL = 1024;

/** The most positions that the transposition table keeps before the search empties it. */
const TABLE_LIMIT = 1_000_000;

/** What a score kept in the transposition table is: the score, at least it, or at most it. */
const BOUNDS = { exact: 0, lower: 1, upper: 2 };

/**
 * The ranges of the fields of an entry of the transposition table, packed in one number: its
 * score, moved up by `WIN_SCORE` so that it is never negative, its depth, its bound and its
 * column, which `NO_COLUMN` stands for when it has none.
 */
const ENTRY_RANGES = { depth: 64, bound: 4, column: 8 };

/** The column of an entry of the transposition table without a best column. */
const NO_COLUMN = COLUMN_COUNT;

/** The masks of a count of the bits of a 32-bit integer, by pairs, then by four, then by eight. */
const BIT_COUNT_MASKS = { pairs: 0x55555555, fours: 0x33333333, eights: 0x0F0F0F0F };

/** Adds up the four bytes of a 32-bit integer in its top byte, when multiplied by it. */
const BYTE_SUM_FACTOR = 0x01010101;

/** The shift that brings the top byte of a 32-bit integer down. */
const TOP_BYTE_SHIFT = 24;

/**
 * Finds the index of a cell in a bitboard.
 * @param {object} params
 * @param {number} params.columnIndex - The column, from 0 for the left one.
 * @param {number} params.rowFromBottom - The row, from 0 for the bottom one.
 * @returns {number} The index of its bit, from 0 to 47.
 */
const getCellBit = ({ columnIndex, rowFromBottom }) => columnIndex * COLUMN_BITS + rowFromBottom;

/** The bit of each cell in the low half of a bitboard, by the index of `getCellBit`. */
const LOW_BITS = Int32Array.from(
  { length: COLUMN_COUNT * COLUMN_BITS },
  (value, index) => (index < HALF_BITS ? 1 << index : 0),
);

/** The bit of each cell in the high half of a bitboard, by the index of `getCellBit`. */
const HIGH_BITS = Int32Array.from(
  { length: COLUMN_COUNT * COLUMN_BITS },
  (value, index) => (index < HALF_BITS ? 0 : 1 << (index - HALF_BITS)),
);

/**
 * Builds the bitboard of a list of cells.
 * @param {Array<{ columnIndex: number, rowFromBottom: number }>} cells - The cells.
 * @returns {{ low: number, high: number }} The two halves of the bitboard.
 */
const getCellsBits = (cells) => cells.reduce((bits, cell) => {
  const bit = getCellBit(cell);
  return { low: bits.low | LOW_BITS[bit], high: bits.high | HIGH_BITS[bit] };
}, { low: 0, high: 0 });

/**
 * Lists the cells of a line of four that starts in a cell, when it fits on the board.
 * @param {object} params
 * @param {number} params.columnIndex - The column of its first cell.
 * @param {number} params.rowFromBottom - The row of its first cell, from the bottom.
 * @param {{ columnStep: number, rowStep: number }} params.step - Its direction.
 * @returns {Array<{ columnIndex: number, rowFromBottom: number }>} Its four cells, or none when
 *   it leaves the board.
 */
const getWindowCells = ({ columnIndex, rowFromBottom, step }) => {
  const cells = Array.from({ length: LINE_LENGTH }, (value, index) => ({
    columnIndex: columnIndex + index * step.columnStep,
    rowFromBottom: rowFromBottom + index * step.rowStep,
  }));
  const isOnBoard = cells.every((cell) => cell.columnIndex >= 0 && cell.columnIndex < COLUMN_COUNT
    && cell.rowFromBottom >= 0 && cell.rowFromBottom < ROW_COUNT);
  return isOnBoard ? cells : [];
};

/** Every window of four cells in a line on the board, 69 of them, as bitboards. */
const WINDOWS = Array.from({ length: COLUMN_COUNT * ROW_COUNT }, (value, index) => ({
  columnIndex: Math.floor(index / ROW_COUNT),
  rowFromBottom: index % ROW_COUNT,
})).flatMap((start) => LINE_STEPS.map((step) => getWindowCells({ ...start, step })))
  .filter((cells) => cells.length === LINE_LENGTH)
  .map(getCellsBits);

/** The cells of the center column, as a bitboard. */
const CENTER_BITS = getCellsBits(Array.from(
  { length: ROW_COUNT },
  (value, rowFromBottom) => ({ columnIndex: CENTER_COLUMN, rowFromBottom }),
));

/**
 * Counts the bits set in a 32-bit integer.
 * @param {number} bits - The integer.
 * @returns {number} Its number of bits at 1, from 0 to 32.
 */
const countBits = (bits) => {
  const pairs = bits - ((bits >>> 1) & BIT_COUNT_MASKS.pairs);
  const fours = (pairs & BIT_COUNT_MASKS.fours) + ((pairs >>> 2) & BIT_COUNT_MASKS.fours);
  const eights = (fours + (fours >>> 4)) & BIT_COUNT_MASKS.eights;
  return Math.imul(eights, BYTE_SUM_FACTOR) >>> TOP_BYTE_SHIFT;
};

/**
 * Tells whether a bitboard holds four tokens in a line.
 * @param {number} low - The low half of the bitboard.
 * @param {number} high - Its high half.
 * @returns {boolean} `true` when four of its bits make a line in any direction.
 */
const hasLine = (low, high) => LINE_SHIFTS.some((shift) => {
  const pairsLow = low & ((low >>> shift) | (high << (HALF_BITS - shift)));
  const pairsHigh = high & (high >>> shift);
  const twoShifts = shift * 2;
  const foursLow = pairsLow & ((pairsLow >>> twoShifts) | (pairsHigh << (HALF_BITS - twoShifts)));
  const foursHigh = pairsHigh & (pairsHigh >>> twoShifts);
  return (foursLow | foursHigh) !== 0;
});

/**
 * Picks one item of a list at random.
 * @param {object} params
 * @param {Array<number>} params.items - The items, at least one.
 * @param {() => number} params.random - Draws a number from 0 included to 1 excluded.
 * @returns {number} One of the items.
 */
const pickOne = ({ items, random }) => items[Math.min(
  Math.floor(random() * items.length),
  items.length - 1,
)];

/**
 * Reads the tokens of one column of a board of the API, from the bottom.
 * @param {object} params
 * @param {Array<Array<string|number>>} params.board - The board, top row first.
 * @param {number} params.columnIndex - The column, from 0 for the left one.
 * @returns {Array<string>|null} The players of its tokens, bottom first, or `null` when a token
 *   floats over an empty cell.
 */
const readColumn = ({ board, columnIndex }) => {
  const cells = board.map((row) => row[columnIndex]).reverse();
  const height = cells.findIndex((cell) => cell === EMPTY_CELL);
  const tokens = height === -1 ? cells : cells.slice(0, height);
  const isSettled = cells.slice(tokens.length).every((cell) => cell === EMPTY_CELL);
  return isSettled ? tokens : null;
};

/**
 * Tells whether a board of the API has the size of the game and only known values.
 * @param {unknown} board - The board, top row first.
 * @returns {boolean} `true` for 6 rows of 7 cells, each empty or holding a token of a player.
 */
const isGameBoard = (board) => Array.isArray(board) && board.length === ROW_COUNT
  && board.every((row) => Array.isArray(row) && row.length === COLUMN_COUNT
    && row.every((cell) => cell === EMPTY_CELL || PLAYER_IDS.includes(cell)));

/**
 * Turns a board of the API into the bitboards of the search, from the side of the player to
 * play.
 * @param {object} params
 * @param {unknown} params.board - The board, top row first, as `GET /game/{gameId}/status`
 *   returns it.
 * @param {unknown} params.player - The player to play, `red` or `yellow`.
 * @returns {{ currentLow: number, currentHigh: number, maskLow: number, maskHigh: number,
 *   heights: number[], moveCount: number } | null} The tokens of the player to play and every
 *   token, each in two halves, the height of each column and the number of tokens; or `null` for
 *   a board that the search cannot play: not of the size of the game, with an unknown value, a
 *   token over an empty cell, more tokens of one player than the rules allow, a line of four
 *   already, or no free cell.
 */
export const readBoard = ({ board, player }) => {
  if (!isGameBoard(board) || !PLAYER_IDS.includes(player)) return null;

  const columns = Array.from({ length: COLUMN_COUNT }, (value, columnIndex) => (
    readColumn({ board, columnIndex })));
  if (columns.includes(null)) return null;

  const cellsOf = (owner) => columns.flatMap((tokens, columnIndex) => tokens.flatMap(
    (token, rowFromBottom) => (token === owner ? [{ columnIndex, rowFromBottom }] : []),
  ));
  const opponent = PLAYER_IDS.find((id) => id !== player);
  const current = getCellsBits(cellsOf(player));
  const other = getCellsBits(cellsOf(opponent));
  const heights = columns.map((tokens) => tokens.length);
  const moveCount = heights.reduce((sum, height) => sum + height, 0);
  const tokenGap = Math.abs(cellsOf(player).length - cellsOf(opponent).length);

  const isPlayable = tokenGap <= 1 && moveCount < CELL_COUNT
    && !hasLine(current.low, current.high) && !hasLine(other.low, other.high);
  if (!isPlayable) return null;

  return {
    currentLow: current.low,
    currentHigh: current.high,
    maskLow: current.low | other.low,
    maskHigh: current.high | other.high,
    heights,
    moveCount,
  };
};

/**
 * Packs an entry of the transposition table in one number.
 * @param {object} params
 * @param {number} params.score - The score of the position.
 * @param {number} params.depth - The depth that it was searched to.
 * @param {number} params.bound - Whether the score is exact, a lower or an upper bound, from
 *   `BOUNDS`.
 * @param {number} params.column - The best column found, or `NO_COLUMN`.
 * @returns {number} The entry.
 */
const packEntry = ({
  score, depth, bound, column,
}) => (((score + WIN_SCORE) * ENTRY_RANGES.depth + depth) * ENTRY_RANGES.bound + bound)
  * ENTRY_RANGES.column + column;

/**
 * Unpacks an entry of the transposition table.
 * @param {number} entry - The entry, from `packEntry`.
 * @returns {{ score: number, depth: number, bound: number, column: number }} Its fields.
 */
const unpackEntry = (entry) => {
  const column = entry % ENTRY_RANGES.column;
  const withBound = Math.floor(entry / ENTRY_RANGES.column);
  const bound = withBound % ENTRY_RANGES.bound;
  const withDepth = Math.floor(withBound / ENTRY_RANGES.bound);
  const depth = withDepth % ENTRY_RANGES.depth;
  const score = Math.floor(withDepth / ENTRY_RANGES.depth) - WIN_SCORE;
  return {
    score, depth, bound, column,
  };
};

/**
 * Sets up a search from a position: it plays and takes back moves on its own copy, and keeps a
 * transposition table for as long as it lives.
 * @param {object} params
 * @param {ReturnType<typeof readBoard>} params.position - The position, from `readBoard`.
 * @param {() => number} params.now - Reads a clock in milliseconds.
 * @returns {object} The searches of the position, described below.
 */
const createSearch = ({ position, now }) => {
  let {
    currentLow, currentHigh, maskLow, maskHigh, moveCount,
  } = position;
  const heights = Int8Array.from(position.heights);
  const table = new Map();
  let visitedCount = 0;
  let deadline = Infinity;
  let isOutOfTime = false;

  /** @param {number} column - A column. @returns {boolean} Whether it has a free cell. */
  const canPlay = (column) => heights[column] < ROW_COUNT;

  /** @param {number} column - A column with a free cell, where the player to play drops a token. */
  const play = (column) => {
    const bit = getCellBit({ columnIndex: column, rowFromBottom: heights[column] });
    currentLow ^= maskLow;
    currentHigh ^= maskHigh;
    maskLow |= LOW_BITS[bit];
    maskHigh |= HIGH_BITS[bit];
    heights[column] += 1;
    moveCount += 1;
  };

  /** @param {number} column - The column of the last token played, which leaves the board. */
  const undo = (column) => {
    heights[column] -= 1;
    const bit = getCellBit({ columnIndex: column, rowFromBottom: heights[column] });
    maskLow &= ~LOW_BITS[bit];
    maskHigh &= ~HIGH_BITS[bit];
    currentLow ^= maskLow;
    currentHigh ^= maskHigh;
    moveCount -= 1;
  };

  /**
   * @param {number} column - A column with a free cell.
   * @returns {boolean} Whether the player to play makes a line of four by dropping a token there.
   */
  const isWinningMove = (column) => {
    const bit = getCellBit({ columnIndex: column, rowFromBottom: heights[column] });
    return hasLine(currentLow | LOW_BITS[bit], currentHigh | HIGH_BITS[bit]);
  };

  /** @returns {number[]} The columns with a free cell, center first. */
  const getPlayableColumns = () => COLUMN_ORDER.filter(canPlay);

  /**
   * @param {number} column - A column with a free cell.
   * @returns {boolean} Whether the opponent can make a line of four at once once the player to
   *   play drops a token there.
   */
  const letsOpponentWin = (column) => {
    play(column);
    const canOpponentWin = getPlayableColumns().some(isWinningMove);
    undo(column);
    return canOpponentWin;
  };

  /**
   * Scores the position for the player to play, without looking ahead: the windows of four cells
   * that each player can still fill, by the tokens they hold there, and the center column.
   * @returns {number} The score, positive when the player to play stands better.
   */
  const evaluate = () => {
    const opponentLow = currentLow ^ maskLow;
    const opponentHigh = currentHigh ^ maskHigh;
    const windowScore = WINDOWS.reduce((score, window) => {
      const own = countBits(currentLow & window.low) + countBits(currentHigh & window.high);
      const other = countBits(opponentLow & window.low) + countBits(opponentHigh & window.high);
      if (other === 0) return score + WINDOW_WEIGHTS[own];
      if (own === 0) return score - WINDOW_WEIGHTS[other];
      return score;
    }, 0);
    const ownCenter = countBits(currentLow & CENTER_BITS.low)
      + countBits(currentHigh & CENTER_BITS.high);
    const otherCenter = countBits(opponentLow & CENTER_BITS.low)
      + countBits(opponentHigh & CENTER_BITS.high);
    return windowScore + CENTER_WEIGHT * (ownCenter - otherCenter);
  };

  /** @returns {number} The key of the position in the transposition table, unique to it. */
  const getKey = () => (currentHigh + maskHigh) * HIGH_HALF_UNIT
    + (currentLow >>> 0) + (maskLow >>> 0);

  /**
   * Lists the columns to try, the one that a search found best before first.
   * @param {number} firstColumn - The column to try first, or `NO_COLUMN`.
   * @returns {number[]} The columns with a free cell.
   */
  const getOrderedColumns = (firstColumn) => {
    const columns = getPlayableColumns();
    if (!columns.includes(firstColumn)) return columns;
    return [firstColumn, ...columns.filter((column) => column !== firstColumn)];
  };

  /** Notes that the clock passed the deadline, which ends the search, every few positions. */
  const checkClock = () => {
    visitedCount += 1;
    if (visitedCount % CLOCK_INTERVAL === 0 && now() > deadline) {
      isOutOfTime = true;
    }
  };

  /**
   * Scores the position for the player to play, looking a number of moves ahead, with
   * alpha-beta pruning and the transposition table: negamax.
   * @param {number} depth - The moves to look ahead.
   * @param {number} alpha - The score that the player to play is sure of already.
   * @param {number} beta - The score above which the opponent avoids this position.
   * @returns {number} The score, exact between `alpha` and `beta`, else a bound beyond them; any
   *   number once the clock ran out.
   */
  const negamax = (depth, alpha, beta) => {
    checkClock();
    if (isOutOfTime) return DRAW_SCORE;
    if (moveCount === CELL_COUNT) return DRAW_SCORE;
    if (getPlayableColumns().some(isWinningMove)) return WIN_SCORE - moveCount;
    if (depth === 0) return evaluate();

    const key = getKey();
    const stored = table.has(key) ? unpackEntry(table.get(key)) : null;
    let low = alpha;
    let high = beta;
    if (stored !== null && stored.depth >= depth) {
      if (stored.bound === BOUNDS.exact) return stored.score;
      if (stored.bound === BOUNDS.lower) low = Math.max(low, stored.score);
      if (stored.bound === BOUNDS.upper) high = Math.min(high, stored.score);
      if (low >= high) return stored.score;
    }

    let bestScore = -Infinity;
    let bestColumn = NO_COLUMN;
    const columns = getOrderedColumns(stored?.column ?? NO_COLUMN);
    for (let index = 0; index < columns.length && low < high; index += 1) {
      const column = columns[index];
      play(column);
      const score = -negamax(depth - 1, -high, -low);
      undo(column);
      if (score > bestScore) {
        bestScore = score;
        bestColumn = column;
      }
      low = Math.max(low, score);
    }
    if (isOutOfTime) return DRAW_SCORE;

    if (table.size >= TABLE_LIMIT) table.clear();
    let bound = BOUNDS.exact;
    if (bestScore <= alpha) bound = BOUNDS.upper;
    if (bestScore >= high) bound = BOUNDS.lower;
    table.set(key, packEntry({
      score: bestScore, depth, bound, column: bestColumn,
    }));
    return bestScore;
  };

  /**
   * Scores each column of the position to a depth, and keeps those that score at most a margin
   * below the best one. A column within the margin gets its exact score, so that the choice
   * among them is a real one. Once a column wins or every column loses, whatever the margin,
   * only the columns of the best score are kept: the fastest win, or the longest defense.
   * @param {object} params
   * @param {number} params.depth - The moves to look ahead, from 1.
   * @param {number} [params.firstColumn] - The column to try first, or `NO_COLUMN`.
   * @param {number} [params.scoreMargin] - How far below the best score a column may score and
   *   still be kept, 0 by default: the columns of the best score alone.
   * @returns {{ columns: number[], score: number } | null} The columns kept, the best one first,
   *   and the best score, or `null` when the clock ran out first.
   */
  const searchColumns = ({ depth, firstColumn = NO_COLUMN, scoreMargin = 0 }) => {
    let bestScore = -Infinity;
    const scoredColumns = [];
    getOrderedColumns(firstColumn).forEach((column) => {
      if (isOutOfTime) return;
      let score = WIN_SCORE - moveCount;
      if (!isWinningMove(column)) {
        play(column);
        score = -negamax(depth - 1, -Infinity, scoreMargin + 1 - bestScore);
        undo(column);
      }
      bestScore = Math.max(bestScore, score);
      scoredColumns.push({ column, score });
    });
    if (isOutOfTime) return null;

    const isSettled = Math.abs(bestScore) >= SURE_WIN_SCORE;
    const lowestKeptScore = bestScore - (isSettled ? 0 : scoreMargin);
    const columns = scoredColumns
      .filter(({ score }) => score >= lowestKeptScore)
      .sort((first, second) => second.score - first.score)
      .map(({ column }) => column);
    return { columns, score: bestScore };
  };

  /**
   * Searches deeper and deeper until the clock passes a budget, and keeps the result of the
   * deepest search that it finished: iterative deepening. The minimum depth is searched whatever
   * the clock says.
   * @param {object} params
   * @param {number} params.minDepth - The depth to reach in any case.
   * @param {number} params.timeBudgetMs - How long it may search beyond that, in milliseconds,
   *   from the start.
   * @param {number} [params.scoreMargin] - The margin of `searchColumns`.
   * @returns {{ columns: number[], score: number }} The columns kept, the best one first, and the
   *   best score.
   */
  const searchDeeper = ({ minDepth, timeBudgetMs, scoreMargin }) => {
    const startedAt = now();
    const maxDepth = CELL_COUNT - moveCount;
    let result = null;
    for (let depth = 1; depth <= maxDepth; depth += 1) {
      deadline = depth > minDepth ? startedAt + timeBudgetMs : Infinity;
      const found = searchColumns({
        depth, firstColumn: result?.columns[0] ?? NO_COLUMN, scoreMargin,
      });
      if (found === null) break;

      result = found;
      const isSettled = Math.abs(found.score) >= SURE_WIN_SCORE;
      const isPastBudget = depth >= minDepth && now() - startedAt >= timeBudgetMs;
      if (isSettled || isPastBudget) break;
    }
    return result;
  };

  return {
    getPlayableColumns, isWinningMove, letsOpponentWin, searchColumns, searchDeeper,
  };
};

/**
 * Plays a random move that does not lose at once: a winning move when there is one, else one
 * after which the opponent cannot win at once, else any move.
 * @param {object} params
 * @param {object} params.search - The search of the position, from `createSearch`.
 * @param {() => number} params.random - Draws a number from 0 included to 1 excluded.
 * @returns {number} The column.
 */
const pickSafeColumn = ({ search, random }) => {
  const columns = search.getPlayableColumns();
  const winningColumns = columns.filter(search.isWinningMove);
  if (winningColumns.length > 0) return pickOne({ items: winningColumns, random });

  const safeColumns = columns.filter((column) => !search.letsOpponentWin(column));
  return pickOne({ items: safeColumns.length > 0 ? safeColumns : columns, random });
};

/**
 * Chooses the column that the computer plays.
 * @param {object} params
 * @param {unknown} params.board - The board, top row first, as `GET /game/{gameId}/status`
 *   returns it.
 * @param {unknown} params.player - The player that the computer plays, `red` or `yellow`, whose
 *   turn it is.
 * @param {{ depth?: number, minDepth?: number, timeBudgetMs?: number, scoreMargin?: number,
 *   randomMoveChance?: number }} [params.level] - The level, from `COMPUTER_LEVELS`: a fixed
 *   depth, or a minimum depth and a time budget to search deeper, how far below the best score
 *   a column may score and still be played, and the chance of a random move that does not lose
 *   at once.
 * @param {() => number} [params.random] - Draws a number from 0 included to 1 excluded: it picks
 *   among the columns kept, and decides the random moves.
 * @param {() => number} [params.now] - Reads a clock in milliseconds, for the time budget.
 * @returns {number|null} The index of the column, from 0 for the left one; `null` for a board or
 *   a level that the search cannot play, such as a full board or a game already won.
 * @example chooseColumn({ board, player: 'yellow', level: COMPUTER_LEVELS.medium }) // 3
 */
export const chooseColumn = ({
  board, player, level, random = Math.random, now = () => performance.now(),
}) => {
  const position = readBoard({ board, player });
  const depth = level?.depth ?? level?.minDepth;
  const isKnownLevel = Number.isInteger(depth) && depth >= 1;
  if (position === null || !isKnownLevel) return null;

  const search = createSearch({ position, now });
  const randomMoveChance = level.randomMoveChance ?? 0;
  if (randomMoveChance > 0 && random() < randomMoveChance) {
    return pickSafeColumn({ search, random });
  }

  const timeBudgetMs = level.timeBudgetMs ?? 0;
  const hasScoreMargin = Number.isFinite(level.scoreMargin) && level.scoreMargin > 0;
  const scoreMargin = hasScoreMargin ? level.scoreMargin : 0;
  const result = timeBudgetMs > 0 || level.minDepth !== undefined
    ? search.searchDeeper({ minDepth: depth, timeBudgetMs, scoreMargin })
    : search.searchColumns({ depth, scoreMargin });
  return pickOne({ items: result.columns, random });
};
