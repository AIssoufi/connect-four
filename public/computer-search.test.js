import { describe, expect, it } from 'vitest';
import Engine from '../app/engine.js';
import { COMPUTER_LEVELS } from './computer-constants.js';
import { chooseColumn, readBoard } from './computer-search.js';
import { createSeededRandom } from './test-utils/seeded-random.js';

/** The ids of the levels, to run a test at each of them. */
const LEVEL_IDS = Object.keys(COMPUTER_LEVELS);

/**
 * The seeds of the random draws that a test tries at each level, so that the random moves of
 * « Facile » and the draw among the columns within the margin of each level run.
 */
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** The slack of the time budget: the search reads the clock every few positions, not each one. */
const BUDGET_SLACK_MS = 150;

/** How many games the match plays, and how many of them « Difficile » wins at least. */
const MATCH = { games: 20, minWins: 18, seed: 2026 };

/** How long the match may take: it plays about 200 searches of 10 plies. */
const MATCH_TIMEOUT_MS = 120_000;

/** The other player, by player. */
const OPPONENTS = { red: 'yellow', yellow: 'red' };

/** @returns {Array<Array<string|number>>} An empty board of the API, 6 rows of 7 cells. */
const createEmptyBoard = () => Array.from({ length: 6 }, () => Array(7).fill(0));

/**
 * Plays moves from an empty board, red first, as the API would.
 * @param {string} columns - The columns played, from 0, such as `'334'`.
 * @returns {Array<Array<string|number>>} The board, top row first.
 */
const playColumns = (columns) => {
  const engine = new Engine();
  [...columns].forEach((column, index) => {
    engine.play({ playerId: index % 2 === 0 ? 'red' : 'yellow', column: Number(column) + 1 });
  });
  return engine.getStatus().board;
};

/**
 * Plays a game between two levels with the engine of the server, which checks every move.
 * @param {object} params
 * @param {object} params.red - The level of red, which starts.
 * @param {object} params.yellow - The level of yellow.
 * @param {() => number} params.random - The random draws of both sides.
 * @param {string} [params.columns] - Moves to play first, red first, from `playColumns`.
 * @param {number} [params.maxMoves] - The most moves to play from there.
 * @returns {{ winner: string, moves: Array<{ player: string, column: number }> }} The winner,
 *   `no winner` for a draw or a game stopped early, and the moves played by the levels.
 */
const playGame = ({
  red, yellow, random, columns = '', maxMoves = 42,
}) => {
  const engine = new Engine();
  const levels = { red, yellow };
  [...columns].forEach((column, index) => {
    engine.play({ playerId: index % 2 === 0 ? 'red' : 'yellow', column: Number(column) + 1 });
  });
  let player = columns.length % 2 === 0 ? 'red' : 'yellow';
  const moves = [];
  while (engine.getStatus().state === 'playing' && moves.length < maxMoves) {
    const column = chooseColumn({
      board: engine.getStatus().board, player, level: levels[player], random,
    });
    engine.play({ playerId: player, column: column + 1 });
    moves.push({ player, column });
    player = OPPONENTS[player];
  }
  return { winner: engine.getStatus().winner, moves };
};

describe('readBoard', () => {
  it('reads an empty board, red to play', () => {
    expect(readBoard({ board: createEmptyBoard(), player: 'red' })).toEqual({
      currentLow: 0,
      currentHigh: 0,
      maskLow: 0,
      maskHigh: 0,
      heights: [0, 0, 0, 0, 0, 0, 0],
      moveCount: 0,
    });
  });

  it('counts the tokens of each column from the bottom', () => {
    const position = readBoard({ board: playColumns('3330'), player: 'red' });
    expect(position.heights).toEqual([1, 0, 0, 3, 0, 0, 0]);
    expect(position.moveCount).toBe(4);
  });

  it.each([
    ['no board', undefined],
    ['a board that is no array', 'board'],
    ['too few rows', createEmptyBoard().slice(1)],
    ['a row too short', [...createEmptyBoard().slice(1), [0, 0, 0]]],
    ['an unknown value', [...createEmptyBoard().slice(1), [0, 0, 'blue', 0, 0, 0, 0]]],
    ['a token over an empty cell', [['red', 0, 0, 0, 0, 0, 0], ...createEmptyBoard().slice(1)]],
    ['two tokens more for one player', [
      ...createEmptyBoard().slice(1), ['red', 'red', 0, 0, 0, 0, 0]]],
  ])('refuses %s', (name, board) => {
    expect(readBoard({ board, player: 'red' })).toBeNull();
  });

  it.each([undefined, 'blue', 0])('refuses the unknown player %s', (player) => {
    expect(readBoard({ board: createEmptyBoard(), player })).toBeNull();
  });

  it('refuses a game already won', () => {
    expect(readBoard({ board: playColumns('0101010'), player: 'yellow' })).toBeNull();
  });

  it('refuses a full board', () => {
    const board = Array.from({ length: 6 }, (row, rowIndex) => Array.from(
      { length: 7 },
      (cell, columnIndex) => (Math.floor(columnIndex / 2 + rowIndex) % 2 === 0 ? 'red' : 'yellow'),
    ));
    expect(readBoard({ board, player: 'red' })).toBeNull();
  });
});

describe('chooseColumn', () => {
  it.each([
    ['no level', undefined],
    ['a level without depth', {}],
    ['a depth of 0', { depth: 0 }],
    ['a depth that is no integer', { depth: 2.5 }],
  ])('plays nothing at %s', (name, level) => {
    expect(chooseColumn({ board: createEmptyBoard(), player: 'red', level })).toBeNull();
  });

  it('plays nothing on a board that it cannot read', () => {
    expect(chooseColumn({ board: [], player: 'red', level: COMPUTER_LEVELS.medium })).toBeNull();
  });

  describe.each(LEVEL_IDS)('at the level %s', (levelId) => {
    // « Difficile » searches its 10 plies without a clock, so that each seed takes a few
    // milliseconds rather than most of a second; the other levels have no clock.
    const level = { ...COMPUTER_LEVELS[levelId], timeBudgetMs: 0 };

    it('wins in one move when it can', () => {
      // Red holds the three bottom cells of columns 0 to 2; yellow has three tokens above them.
      const board = playColumns('001122');
      SEEDS.forEach((seed) => {
        expect(chooseColumn({
          board, player: 'red', level, random: createSeededRandom(seed),
        })).toBe(3);
      });
    });

    it('blocks a win in one', () => {
      // Yellow holds the bottom cells of columns 0 to 2; red, to play, cannot win at once.
      const board = playColumns('606152');
      SEEDS.forEach((seed) => {
        expect(chooseColumn({
          board, player: 'red', level, random: createSeededRandom(seed),
        })).toBe(3);
      });
    });

    it('never plays a full column', () => {
      // Columns 0, 3 and 6 are full, without a line of four.
      const board = playColumns('000000333333666666');
      SEEDS.forEach((seed) => {
        const column = chooseColumn({
          board, player: 'red', level, random: createSeededRandom(seed),
        });
        expect([1, 2, 4, 5]).toContain(column);
      });
    });

    it('varies its first move from one game to the next', () => {
      const columns = new Set(SEEDS.map((seed) => chooseColumn({
        board: createEmptyBoard(), player: 'red', level, random: createSeededRandom(seed),
      })));

      expect(columns.size).toBeGreaterThanOrEqual(2);
    });

    it.each([
      ['an empty board', ''],
      ['a busy board', '33243251150606'],
    ])('answers within the time budget of « Difficile » on %s', (name, columns) => {
      const startedAt = performance.now();
      chooseColumn({
        board: playColumns(columns), player: 'red', level: COMPUTER_LEVELS[levelId],
      });
      const elapsedMs = performance.now() - startedAt;
      expect(elapsedMs).toBeLessThan(COMPUTER_LEVELS.hard.timeBudgetMs + BUDGET_SLACK_MS);
    });
  });

  it('sees a win in three moves at « Moyen », where two plies do not', () => {
    // Red to play wins at its third move whatever yellow does, from its move in column 3.
    const columns = '5125250611';
    const shallow = chooseColumn({
      board: playColumns(columns), player: 'red', level: { depth: 2 }, random: () => 0,
    });
    const game = playGame({
      red: COMPUTER_LEVELS.medium,
      yellow: { minDepth: 10, timeBudgetMs: 0 },
      random: () => 0,
      columns,
      maxMoves: 6,
    });

    expect(shallow).not.toBe(3);
    expect(game.moves[0]).toEqual({ player: 'red', column: 3 });
    expect(game.winner).toBe('red');
    expect(game.moves.filter((move) => move.player === 'red')).toHaveLength(3);
  });

  it('picks at random among the columns of the same score, without a margin', () => {
    // The center column is full, so the board is the same from both sides: each best column has
    // its mirror image, of the same score.
    const board = playColumns('333333');
    const draws = [0, 0.2, 0.4, 0.6, 0.8, 0.999];
    const columns = new Set(draws.map((draw) => chooseColumn({
      board, player: 'red', level: { depth: 6 }, random: () => draw,
    })));

    expect(columns.size).toBeGreaterThanOrEqual(2);
    expect(columns.has(3)).toBe(false);
    columns.forEach((column) => expect(columns.has(6 - column)).toBe(true));
  });

  it('plays only the best column without a margin, and more of them with one', () => {
    const playFirstMoves = (level) => new Set(SEEDS.map((seed) => chooseColumn({
      board: createEmptyBoard(), player: 'red', level, random: createSeededRandom(seed),
    })));

    expect(playFirstMoves({ depth: 6 })).toEqual(new Set([3]));
    expect(playFirstMoves({ depth: 6, scoreMargin: 8 }).size).toBeGreaterThanOrEqual(2);
  });

  it.each([
    ['a negative margin', -8],
    ['a margin that is no number', '8'],
    ['an infinite margin', Infinity],
    ['no margin', NaN],
  ])('reads %s as none', (name, scoreMargin) => {
    SEEDS.forEach((seed) => {
      expect(chooseColumn({
        board: createEmptyBoard(), player: 'red', level: { depth: 6, scoreMargin }, random: createSeededRandom(seed),
      })).toBe(3);
    });
  });

  it('keeps to the columns that do not lose, whatever the margin', () => {
    // Yellow holds the bottom cells of columns 0 to 2: every column but 3 lets it win.
    const board = playColumns('606152');
    SEEDS.forEach((seed) => {
      expect(chooseColumn({
        board, player: 'red', level: { depth: 6, scoreMargin: 10_000 }, random: createSeededRandom(seed),
      })).toBe(3);
    });
  });

  it('takes the fastest win, whatever the margin', () => {
    // Red wins at once in column 3, and could also win later.
    const board = playColumns('001122');
    SEEDS.forEach((seed) => {
      expect(chooseColumn({
        board, player: 'red', level: { depth: 6, scoreMargin: 10_000 }, random: createSeededRandom(seed),
      })).toBe(3);
    });
  });

  it(`wins at least ${MATCH.minWins} of ${MATCH.games} games at « Difficile » against « Facile »`, () => {
    // « Difficile » searches its 10 plies without a clock, so that the seed repeats the match on
    // any machine.
    const hard = { ...COMPUTER_LEVELS.hard, timeBudgetMs: 0 };
    const random = createSeededRandom(MATCH.seed);
    const winners = Array.from({ length: MATCH.games }, (value, index) => {
      const hardPlayer = index % 2 === 0 ? 'red' : 'yellow';
      const levels = { [hardPlayer]: hard, [OPPONENTS[hardPlayer]]: COMPUTER_LEVELS.easy };
      return playGame({ ...levels, random }).winner === hardPlayer;
    });

    expect(winners.filter(Boolean).length).toBeGreaterThanOrEqual(MATCH.minWins);
  }, MATCH_TIMEOUT_MS);
});
