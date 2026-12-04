// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { buildBoardPicture, readBoardPicture } from './board-picture.js';
import { RULES_STEPS } from './constants.js';

/**
 * @param {HTMLElement} pictureElem - A board picture.
 * @returns {string[]} Its board as text, top row first: `R`, `Y`, or `.` for an empty cell.
 */
const readCells = (pictureElem) => [...pictureElem.querySelectorAll('.board .row')]
  .map((rowElem) => [...rowElem.children].map((cellElem) => {
    if (cellElem.classList.contains('red-token')) return 'R';
    if (cellElem.classList.contains('yellow-token')) return 'Y';
    return '.';
  }).join(''));

/**
 * @param {HTMLElement} pictureElem - A board picture.
 * @param {string} className - A class of the cells.
 * @returns {string[]} The cells that have the class, as `row:column`.
 */
const getCellsWith = (pictureElem, className) => [...pictureElem.querySelectorAll(`.${className}`)]
  .map((cellElem) => {
    const rowElem = cellElem.parentElement;
    const rowIndex = [...rowElem.parentElement.children].indexOf(rowElem);
    return `${rowIndex}:${[...rowElem.children].indexOf(cellElem)}`;
  });

describe('readBoardPicture', () => {
  it('reads the tokens of each row, top row first', () => {
    expect(readBoardPicture(['R.Y', 'YYR'])).toEqual([
      ['red', 0, 'yellow'],
      ['yellow', 'yellow', 'red'],
    ]);
  });

  it('reads any other character as an empty cell', () => {
    expect(readBoardPicture(['r y-0', 'X😀'])).toEqual([[0, 0, 0, 0, 0], [0, 0]]);
  });

  it.each([undefined, null, 'R.Y', 42, [['R']], ['R', 3]])('reads no board from %j', (rows) => {
    expect(readBoardPicture(rows)).toEqual([]);
  });
});

describe('buildBoardPicture', () => {
  it('draws the tokens with the classes of the board of the game', () => {
    const pictureElem = buildBoardPicture({ rows: ['R.Y', '.YR'] });

    expect(readCells(pictureElem)).toEqual(['R.Y', '.YR']);
    expect(pictureElem.querySelectorAll('.cell .token')).toHaveLength(6);
  });

  it('draws a dashed circle over each column, and none aimed at by default', () => {
    const pictureElem = buildBoardPicture({ rows: ['...', '...'] });

    expect(pictureElem.querySelectorAll('.column-strip .column-button .token')).toHaveLength(3);
    expect(pictureElem.querySelector('.is-aimed')).toBeNull();
    expect(pictureElem.querySelector('.board').classList.contains('has-aim')).toBe(false);
  });

  it('shows the column aimed at, in the color of its player, and where the token would land', () => {
    const pictureElem = buildBoardPicture({
      rows: ['...', '...'], player: 'red', aimColumn: 1, landingCell: { row: 1, column: 1 },
    });

    const pickerElems = [...pictureElem.querySelectorAll('.column-button')];
    expect(pickerElems.map((elem) => elem.classList.contains('is-aimed'))).toEqual([false, true, false]);
    expect(pictureElem.classList.contains('current-player-is-red')).toBe(true);
    expect(pictureElem.querySelector('.board').classList.contains('has-aim')).toBe(true);
    expect(pictureElem.querySelector('.board').style.getPropertyValue('--aim-column')).toBe('1');
    expect(getCellsWith(pictureElem, 'is-landing')).toEqual(['1:1']);
  });

  it('rings the line that won, in its order', () => {
    const pictureElem = buildBoardPicture({
      rows: ['RRRR'],
      winningCells: [{ row: 0, column: 3 }, { row: 0, column: 2 }],
    });

    expect(getCellsWith(pictureElem, 'winning-cell')).toEqual(['0:2', '0:3']);
    const winIndexes = [...pictureElem.querySelectorAll('.winning-cell')]
      .map((cellElem) => cellElem.style.getPropertyValue('--win-index'));
    expect(winIndexes).toEqual(['1', '0']);
  });

  it('hides the picture from screen readers, and draws no control', () => {
    const pictureElem = buildBoardPicture(RULES_STEPS[0].picture);

    expect(pictureElem.getAttribute('aria-hidden')).toBe('true');
    expect(pictureElem.querySelector('button, a, input, [tabindex]')).toBeNull();
  });

  it.each([
    ['an unknown player', { player: 'blue' }],
    ['a column that is no number', { aimColumn: '2' }],
    ['a column after the board', { aimColumn: 3 }],
    ['a column before the board', { aimColumn: -1 }],
    ['a landing cell out of the board', { landingCell: { row: 8, column: 0 } }],
    ['winning cells that are no list', { winningCells: null }],
  ])('draws the board without the aim for %s', (_case, options) => {
    const pictureElem = buildBoardPicture({ rows: ['R..', '.Y.'], ...options });

    expect(readCells(pictureElem)).toEqual(['R..', '.Y.']);
    expect(pictureElem.querySelector('.is-aimed, .has-aim, .is-landing, .winning-cell')).toBeNull();
    expect(pictureElem.className).toBe('board-picture');
  });

  it.each([undefined, {}, { rows: 'R..' }])('draws an empty picture from %j', (options) => {
    const pictureElem = buildBoardPicture(options);

    expect(pictureElem.querySelectorAll('.row')).toHaveLength(0);
    expect(pictureElem.querySelectorAll('.column-button')).toHaveLength(0);
  });

  it.each(RULES_STEPS.map((step) => [step.title, step.picture]))('draws the board of « %s » at its full size', (_title, picture) => {
    const pictureElem = buildBoardPicture(picture);

    expect(readCells(pictureElem)).toEqual(picture.rows);
    expect(pictureElem.querySelectorAll('.column-button')).toHaveLength(7);
  });
});
