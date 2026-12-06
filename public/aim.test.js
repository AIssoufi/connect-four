// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';

/** The module under test, loaded again before each test so that its columns are forgotten. */
let aimModule;

/** @returns {HTMLElement} The control panel. */
const getPanel = () => document.querySelector('#control-panel');

/** @returns {HTMLElement} The board. */
const getBoard = () => document.querySelector('#board');

/**
 * Builds an event of the play area, as the browser sends it to its listeners.
 * @param {object} params
 * @param {Element} params.target - The element the event happened on.
 * @param {string} [params.pointerType] - The pointer of a pointer event.
 * @param {Element|null} [params.relatedTarget] - The element the focus goes to.
 * @param {number} [params.clientX] - The position of the pointer across the screen.
 * @returns {object} The event.
 */
const buildEvent = ({
  target, pointerType, relatedTarget = null, clientX,
}) => ({
  target, pointerType, relatedTarget, clientX, currentTarget: getPanel(),
});

/**
 * @param {number} columnIndex - The index of a column.
 * @returns {HTMLButtonElement} Its button.
 */
const getPicker = (columnIndex) => getPanel().children[columnIndex];

/**
 * @param {object} params
 * @param {number} params.rowIndex - The index of a row, from 0 for the top one.
 * @param {number} params.columnIndex - The index of a column.
 * @returns {HTMLElement} The cell.
 */
const getCell = ({ rowIndex, columnIndex }) => getBoard().children[rowIndex].children[columnIndex];

/** The bounds of the cells of a row on the screen: 64 px wide, 14 px apart, from x = 100. */
const CELL_BOUNDS = [{ left: 100, right: 164 }, { left: 178, right: 242 }];

/** Lays the cells of the board out as `CELL_BOUNDS` says, as a browser would. */
const layOutCells = () => {
  Array.from(getBoard().children).forEach((rowElem) => {
    Array.from(rowElem.children).forEach((cellElem, columnIndex) => {
      vi.spyOn(cellElem, 'getBoundingClientRect').mockReturnValue(CELL_BOUNDS[columnIndex]);
    });
  });
};

beforeEach(async () => {
  document.body.innerHTML = '<div id="play-area"><div id="control-panel">'
    + '<button data-column="0"><span></span></button><button data-column="1"></button></div>'
    + '<div id="board">'
    + '<div role="row"><div data-row="0" data-column="0"><span></span></div>'
    + '<div data-row="0" data-column="1"></div></div>'
    + '<div role="row"><div data-row="1" data-column="0"></div>'
    + '<div data-row="1" data-column="1"></div></div>'
    + '</div></div>'
    + '<button id="other"></button>';
  vi.resetModules();
  aimModule = await import('./aim.js');
});

describe('findColumnIndexAtX', () => {
  it.each([
    [100, 0],
    [164, 0],
    [171, 0],
    [172, 1],
    [242, 1],
    [249, 1],
    [93, 0],
  ])('finds the column at x = %s, half of each gap included: %s', (x, columnIndex) => {
    expect(aimModule.findColumnIndexAtX({ cellBounds: CELL_BOUNDS, x })).toBe(columnIndex);
  });

  it.each([92, 250, -5])('finds no column beside the columns, at x = %s', (x) => {
    expect(aimModule.findColumnIndexAtX({ cellBounds: CELL_BOUNDS, x })).toBeNull();
  });

  it('gives a single cell its own width alone', () => {
    const cellBounds = [{ left: 0, right: 64 }];

    expect(aimModule.findColumnIndexAtX({ cellBounds, x: 64 })).toBe(0);
    expect(aimModule.findColumnIndexAtX({ cellBounds, x: 65 })).toBeNull();
  });

  it('takes no gap from cells that overlap', () => {
    const cellBounds = [{ left: 0, right: 64 }, { left: 60, right: 124 }];

    expect(aimModule.findColumnIndexAtX({ cellBounds, x: 62 })).toBe(0);
    expect(aimModule.findColumnIndexAtX({ cellBounds, x: 124 })).toBe(1);
    expect(aimModule.findColumnIndexAtX({ cellBounds, x: 125 })).toBeNull();
  });

  it.each([
    ['cells that are not laid out, as in jsdom', [{ left: 0, right: 0 }, { left: 0, right: 0 }], 0],
    ['no cells', [], 10],
    ['no list of cells', undefined, 10],
    ['a cell without bounds', [{ left: 0, right: 64 }, null], 10],
    ['bounds that are no numbers', [{ left: '0', right: '64' }], 10],
    ['a position that is no number', CELL_BOUNDS, undefined],
    ['a position that is not finite', CELL_BOUNDS, Number.NaN],
  ])('finds no column for %s', (_case, cellBounds, x) => {
    expect(aimModule.findColumnIndexAtX({ cellBounds, x })).toBeNull();
  });
});

describe('readPointerColumnIndex and isOnColumnButton', () => {
  it('reads the column of a button, of a cell and of what they hold', () => {
    expect(aimModule.readPointerColumnIndex(buildEvent({ target: getPicker(1) }))).toBe(1);
    expect(aimModule.readPointerColumnIndex(buildEvent({
      target: getCell({ rowIndex: 1, columnIndex: 0 }),
    }))).toBe(0);
    expect(aimModule.readPointerColumnIndex(buildEvent({
      target: getCell({ rowIndex: 0, columnIndex: 0 }).firstChild,
    }))).toBe(0);
  });

  it('reads the column under the pointer in a gap of the board or of the strip', () => {
    layOutCells();

    expect(aimModule.readPointerColumnIndex(buildEvent({
      target: getBoard().children[0], clientX: 170,
    }))).toBe(0);
    expect(aimModule.readPointerColumnIndex(buildEvent({ target: getBoard(), clientX: 175 })))
      .toBe(1);
    expect(aimModule.readPointerColumnIndex(buildEvent({ target: getPanel(), clientX: 200 })))
      .toBe(1);
  });

  it('reads no column beside the columns, without a position, or without a board', () => {
    layOutCells();

    expect(aimModule.readPointerColumnIndex(buildEvent({ target: getBoard(), clientX: 20 })))
      .toBeNull();
    expect(aimModule.readPointerColumnIndex(buildEvent({ target: getBoard() }))).toBeNull();

    getBoard().remove();
    expect(aimModule.readPointerColumnIndex(buildEvent({ target: getPanel(), clientX: 120 })))
      .toBeNull();
  });

  it('reads no column for an event without a target', () => {
    expect(aimModule.readPointerColumnIndex({ target: null, clientX: 120 })).toBeNull();
    expect(aimModule.isOnColumnButton({ target: null })).toBe(false);
  });

  it('tells a button of the strip from a cell and from a gap of the strip', () => {
    expect(aimModule.isOnColumnButton(buildEvent({ target: getPicker(0).firstChild }))).toBe(true);
    expect(aimModule.isOnColumnButton(buildEvent({
      target: getCell({ rowIndex: 0, columnIndex: 1 }),
    }))).toBe(false);
    expect(aimModule.isOnColumnButton(buildEvent({ target: getPanel() }))).toBe(false);
  });
});

describe('aiming with a pointer', () => {
  it('aims at the column under a mouse or a pen, from the button or its token', () => {
    aimModule.onAimPointerMove(buildEvent({ target: getPicker(1), pointerType: 'mouse' }));
    expect(aimModule.getAimedColumnIndex()).toBe(1);
    expect(aimModule.hasPointerAim()).toBe(true);

    aimModule.onAimPointerMove(buildEvent({ target: getPicker(0).firstChild, pointerType: 'pen' }));
    expect(aimModule.getAimedColumnIndex()).toBe(0);
  });

  it('aims at the column of any cell under the mouse (P1)', () => {
    aimModule.onAimPointerMove(buildEvent({
      target: getCell({ rowIndex: 1, columnIndex: 1 }), pointerType: 'mouse',
    }));

    expect(aimModule.getAimedColumnIndex()).toBe(1);
  });

  it('keeps the column of the mouse in a gap of its column', () => {
    layOutCells();
    aimModule.onAimPointerMove(buildEvent({
      target: getCell({ rowIndex: 0, columnIndex: 1 }), pointerType: 'mouse',
    }));

    const isChanged = aimModule.onAimPointerMove(buildEvent({
      target: getBoard(), pointerType: 'mouse', clientX: 200,
    }));

    expect(isChanged).toBe(false);
    expect(aimModule.getAimedColumnIndex()).toBe(1);
  });

  it('says whether the column under the pointer changed', () => {
    const target = getPicker(1);

    expect(aimModule.onAimPointerMove(buildEvent({ target, pointerType: 'mouse' }))).toBe(true);
    expect(aimModule.onAimPointerMove(buildEvent({ target, pointerType: 'mouse' }))).toBe(false);
    expect(aimModule.onAimPointerMove(buildEvent({ target, pointerType: 'touch' }))).toBe(true);
    expect(aimModule.onAimPointerMove(buildEvent({ target, pointerType: 'touch' }))).toBe(false);
  });

  it('aims at nothing with a finger', () => {
    aimModule.onAimPointerMove(buildEvent({ target: getPicker(1), pointerType: 'touch' }));

    expect(aimModule.getAimedColumnIndex()).toBeNull();
    expect(aimModule.hasPointerAim()).toBe(false);
  });

  it('aims at nothing beside the columns, and once the pointer leaves', () => {
    aimModule.onAimPointerMove(buildEvent({ target: getPicker(1), pointerType: 'mouse' }));
    aimModule.onAimPointerMove(buildEvent({ target: getPanel(), pointerType: 'mouse' }));
    expect(aimModule.getAimedColumnIndex()).toBeNull();

    aimModule.onAimPointerMove(buildEvent({ target: getPicker(1), pointerType: 'mouse' }));
    aimModule.onAimPointerLeave();
    expect(aimModule.getAimedColumnIndex()).toBeNull();
    expect(aimModule.hasPointerAim()).toBe(false);
  });
});

describe('aiming with the keyboard', () => {
  it('aims at the column focused with the keyboard', () => {
    getPicker(1).focus();

    aimModule.onAimFocusIn(buildEvent({ target: getPicker(1) }));

    expect(aimModule.getAimedColumnIndex()).toBe(1);
  });

  it('aims at nothing for a focus that does not show, as after a tap', () => {
    const matchesSpy = vi.spyOn(Element.prototype, 'matches').mockReturnValue(false);

    aimModule.onAimFocusIn(buildEvent({ target: getPicker(1) }));

    expect(aimModule.getAimedColumnIndex()).toBeNull();
    matchesSpy.mockRestore();
  });

  it('aims at nothing in a browser that does not know :focus-visible', () => {
    const matchesSpy = vi.spyOn(Element.prototype, 'matches').mockImplementation(() => {
      throw new SyntaxError('unknown pseudo-class');
    });

    aimModule.onAimFocusIn(buildEvent({ target: getPicker(1) }));

    expect(aimModule.getAimedColumnIndex()).toBeNull();
    matchesSpy.mockRestore();
  });

  it('keeps the focused column while the focus moves inside the panel, not once it leaves', () => {
    getPicker(0).focus();
    aimModule.onAimFocusIn(buildEvent({ target: getPicker(0) }));

    aimModule.onAimFocusOut(buildEvent({ target: getPicker(0), relatedTarget: getPicker(1) }));
    expect(aimModule.getAimedColumnIndex()).toBe(0);

    aimModule.onAimFocusOut(buildEvent({
      target: getPicker(0), relatedTarget: document.querySelector('#other'),
    }));
    expect(aimModule.getAimedColumnIndex()).toBeNull();
  });

  it('prefers the column under the pointer to the focused one', () => {
    getPicker(0).focus();
    aimModule.onAimFocusIn(buildEvent({ target: getPicker(0) }));

    aimModule.onAimPointerMove(buildEvent({ target: getPicker(1), pointerType: 'mouse' }));

    expect(aimModule.getAimedColumnIndex()).toBe(1);
  });
});
