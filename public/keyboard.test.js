// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { ARROW_KEY_CONTROLS_SELECTOR, SELECTORS, TAB_INDEX } from './constants.js';

/** The number of column buttons of the control panel of these tests. */
const COLUMN_COUNT = 3;

/** The `tabindex` of each column button when the Tab key reaches the column at each index. */
const TAB_INDEXES_BY_FOCUSED_COLUMN = Array.from(
  { length: COLUMN_COUNT },
  (focused, focusedIndex) => Array.from({ length: COLUMN_COUNT }, (column, columnIndex) => String(
    columnIndex === focusedIndex ? TAB_INDEX.reachable : TAB_INDEX.skipped,
  )),
);

/** The module under test, loaded again before each test so that its focused column is reset. */
let keyboard;

/** @returns {HTMLElement} The control panel. */
const getPanel = () => document.querySelector(SELECTORS.controlPanel);

/** @returns {HTMLButtonElement[]} The column buttons of the control panel. */
const getPickers = () => Array.from(getPanel().children);

/** @returns {string[]} The `tabindex` of each column button, left column first. */
const getTabIndexes = () => getPickers().map((pickerElem) => pickerElem.getAttribute('tabindex'));

/**
 * Presses a key on the focused element, as a keyboard does.
 * @param {KeyboardEventInit} init - The key and its modifiers.
 * @returns {KeyboardEvent} The event, to check whether the module cancelled it.
 */
const pressKey = (init) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  document.activeElement.dispatchEvent(event);
  return event;
};

/**
 * Presses a key on an element of the page, which a browser sends the key press to when it holds
 * the focus.
 * @param {object} params
 * @param {EventTarget} params.target - The element, or the document itself.
 * @param {KeyboardEventInit} params.init - The key and its modifiers.
 * @returns {KeyboardEvent} The event, to check whether the module cancelled it.
 */
const pressKeyOn = ({ target, init }) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};

/**
 * Adds an element after the control panel.
 * @param {string} html - The HTML of the element.
 * @returns {HTMLElement} The element.
 */
const addElem = (html) => {
  document.body.insertAdjacentHTML('beforeend', html);
  return document.body.lastElementChild;
};

/**
 * Draws a control panel of column buttons, each holding a token, and listens to its focus and
 * its key presses with the handlers of the module.
 * @param {number} columnCount - The number of column buttons.
 */
const drawPanel = (columnCount) => {
  const buttons = Array.from({ length: columnCount }, (column, columnIndex) => (
    `<button type="button" data-column="${columnIndex}" tabindex="-1"><span></span></button>`
  ));
  document.body.innerHTML = `<div id="control-panel">${buttons.join('')}</div><p>Text</p>`;
  getPanel().addEventListener('focusin', keyboard.onControlPanelFocusIn);
  getPanel().addEventListener('keydown', keyboard.onControlPanelKeyDown);
};

beforeEach(async () => {
  vi.resetModules();
  keyboard = await import('./keyboard.js');
  drawPanel(COLUMN_COUNT);
  document.addEventListener('keydown', keyboard.onDocumentKeyDown);
});

afterEach(() => {
  document.removeEventListener('keydown', keyboard.onDocumentKeyDown);
});

describe('getFocusedColumnIndex', () => {
  it('starts on the first column', () => {
    expect(keyboard.getFocusedColumnIndex(COLUMN_COUNT)).toBe(0);
  });

  it('gives the column focused last while the board has it', () => {
    getPickers()[2].focus();

    expect(keyboard.getFocusedColumnIndex(COLUMN_COUNT)).toBe(2);
    expect(keyboard.getFocusedColumnIndex(COLUMN_COUNT + 1)).toBe(2);
  });

  it.each([2, 1, 0, -1, Number.NaN, undefined])(
    'goes back to the first column for a board of %s columns, which has no third column',
    (columnCount) => {
      getPickers()[2].focus();

      expect(keyboard.getFocusedColumnIndex(columnCount)).toBe(0);
      expect(keyboard.getFocusedColumnIndex(COLUMN_COUNT)).toBe(0);
    },
  );
});

describe('onControlPanelFocusIn', () => {
  it('makes the focused column the only one that the Tab key reaches', () => {
    getPickers()[1].focus();

    expect(getTabIndexes()).toEqual(TAB_INDEXES_BY_FOCUSED_COLUMN[1]);
  });

  it('finds the column of a focused element inside its button', () => {
    const tokenElem = getPickers()[2].firstElementChild;
    tokenElem.setAttribute('tabindex', TAB_INDEX.skipped);

    tokenElem.focus();

    expect(getTabIndexes()).toEqual(TAB_INDEXES_BY_FOCUSED_COLUMN[2]);
    expect(keyboard.getFocusedColumnIndex(COLUMN_COUNT)).toBe(2);
  });

  it('changes nothing for a focus on the panel itself, outside any column button', () => {
    getPanel().setAttribute('tabindex', TAB_INDEX.skipped);
    getPickers()[1].focus();

    getPanel().focus();

    expect(getTabIndexes()).toEqual(TAB_INDEXES_BY_FOCUSED_COLUMN[1]);
    expect(keyboard.getFocusedColumnIndex(COLUMN_COUNT)).toBe(1);
  });
});

describe('onControlPanelKeyDown', () => {
  it.each([
    { key: 'ArrowRight', fromIndex: 0, toIndex: 1 },
    { key: 'ArrowRight', fromIndex: 2, toIndex: 0 },
    { key: 'ArrowLeft', fromIndex: 1, toIndex: 0 },
    { key: 'ArrowLeft', fromIndex: 0, toIndex: 2 },
    { key: 'Home', fromIndex: 2, toIndex: 0 },
    { key: 'End', fromIndex: 0, toIndex: 2 },
  ])('$key moves the focus from column $fromIndex to $toIndex', ({ key, fromIndex, toIndex }) => {
    getPickers()[fromIndex].focus();

    const event = pressKey({ key });

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(getPickers()[toIndex]);
    expect(getTabIndexes()).toEqual(TAB_INDEXES_BY_FOCUSED_COLUMN[toIndex]);
  });

  it.each([
    { key: 'ArrowRight', altKey: true },
    { key: 'ArrowLeft', ctrlKey: true },
    { key: 'End', metaKey: true },
    { key: 'ArrowUp' },
    { key: 'Tab' },
    { key: 'a' },
    { key: '' },
  ])('leaves the key press %o to the browser', (init) => {
    getPickers()[1].focus();

    const event = pressKey(init);

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(getPickers()[1]);
  });

  it('leaves the key press to the browser when the panel has no column button', () => {
    drawPanel(0);
    getPanel().setAttribute('tabindex', TAB_INDEX.skipped);
    getPanel().focus();

    const event = pressKey({ key: 'End' });

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(getPanel());
  });
});

describe('onDocumentKeyDown', () => {
  /** The controls that keep the navigation keys, each focusable so that it can take a key. */
  const ARROW_KEY_CONTROLS = [
    '<input type="text">',
    '<input type="radio" name="choice">',
    '<textarea></textarea>',
    '<select><option>A</option><option>B</option></select>',
    '<div contenteditable="true" tabindex="-1"></div>',
    '<div contenteditable tabindex="-1"></div>',
    '<div role="slider" tabindex="0" aria-valuenow="1"></div>',
    '<div role="tablist"><button type="button" role="tab">A</button></div>',
    '<div role="listbox" tabindex="0"><div role="option">A</div></div>',
  ];

  it.each([
    { key: 'ArrowRight', toIndex: 0 },
    { key: 'ArrowLeft', toIndex: 0 },
    { key: 'Home', toIndex: 0 },
    { key: 'End', toIndex: 2 },
  ])('$key on the body focuses column $toIndex', ({ key, toIndex }) => {
    const event = pressKey({ key });

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(getPickers()[toIndex]);
    expect(getTabIndexes()).toEqual(TAB_INDEXES_BY_FOCUSED_COLUMN[toIndex]);
  });

  it.each(['ArrowRight', 'ArrowLeft'])('%s goes back to the column that Tab reaches', (key) => {
    getPickers()[1].focus();
    getPickers()[1].blur();

    pressKey({ key });

    expect(document.activeElement).toBe(getPickers()[1]);
  });

  it.each([
    { key: 'Home', toIndex: 0 },
    { key: 'End', toIndex: 2 },
  ])('$key goes to column $toIndex whatever column the Tab key reaches', ({ key, toIndex }) => {
    getPickers()[1].focus();
    getPickers()[1].blur();

    pressKey({ key });

    expect(document.activeElement).toBe(getPickers()[toIndex]);
  });

  it('brings the focus to the columns from a button outside the control panel', () => {
    addElem('<button type="button">Nouvelle partie</button>').focus();

    const event = pressKey({ key: 'ArrowRight' });

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(getPickers()[0]);
  });

  it('takes a key press sent to the document itself, outside any element', () => {
    const event = pressKeyOn({ target: document, init: { key: 'End' } });

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(getPickers()[2]);
  });

  it('moves the focus once for a key pressed on a column, as the control panel does', () => {
    getPickers()[0].focus();

    pressKey({ key: 'ArrowRight' });

    expect(document.activeElement).toBe(getPickers()[1]);
  });

  it.each([
    { key: 'ArrowRight', altKey: true },
    { key: 'ArrowLeft', ctrlKey: true },
    { key: 'Home', metaKey: true },
    { key: 'ArrowUp' },
    { key: 'ArrowDown' },
    { key: 'Enter' },
    { key: ' ' },
    { key: 'Tab' },
    { key: 'a' },
    { key: '' },
  ])('leaves the key press %o on the body to the browser', (init) => {
    const event = pressKey(init);

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });

  it.each(ARROW_KEY_CONTROLS)('leaves the arrows to the control %s', (html) => {
    const controlElem = addElem(html);
    const targetElem = controlElem.querySelector('[role="tab"]') ?? controlElem;

    const event = pressKeyOn({ target: targetElem, init: { key: 'ArrowRight' } });

    expect(targetElem.closest(ARROW_KEY_CONTROLS_SELECTOR)).not.toBeNull();
    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).not.toBe(getPickers()[0]);
  });

  it('takes the arrows on an element that edits nothing', () => {
    const textElem = addElem('<div contenteditable="false" tabindex="-1">Texte</div>');

    const event = pressKeyOn({ target: textElem, init: { key: 'ArrowLeft' } });

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(getPickers()[0]);
  });

  it('leaves the keys to the page and to the dialog while a dialog is open', () => {
    const dialogElem = addElem('<dialog open><button type="button">Fermer</button></dialog>');

    const bodyEvent = pressKey({ key: 'End' });
    const dialogEvent = pressKeyOn({ target: dialogElem.firstElementChild, init: { key: 'End' } });

    expect(bodyEvent.defaultPrevented).toBe(false);
    expect(dialogEvent.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });

  it('takes the keys again once the dialog is closed', () => {
    const dialogElem = addElem('<dialog open></dialog>');
    dialogElem.removeAttribute('open');

    pressKey({ key: 'End' });

    expect(document.activeElement).toBe(getPickers()[2]);
  });

  it('leaves the keys to the page while the columns cannot be played', () => {
    getPanel().setAttribute('aria-disabled', 'true');

    const event = pressKey({ key: 'ArrowRight' });

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });

  it('takes the keys while the columns can be played', () => {
    getPanel().setAttribute('aria-disabled', 'false');

    pressKey({ key: 'ArrowRight' });

    expect(document.activeElement).toBe(getPickers()[0]);
  });

  it.each([
    { name: 'the panel', hide: () => { getPanel().hidden = true; } },
    {
      name: 'the view around it',
      hide: () => {
        const viewElem = addElem('<main hidden></main>');
        viewElem.append(getPanel());
      },
    },
  ])('leaves the keys to the page while $name is hidden', ({ hide }) => {
    hide();

    const event = pressKey({ key: 'Home' });

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });

  it('leaves the keys to the page while the panel has no column button', () => {
    drawPanel(0);

    const event = pressKey({ key: 'End' });

    expect(event.defaultPrevented).toBe(false);
  });

  it('leaves the keys to a page without a control panel', () => {
    document.body.innerHTML = '<p>Accueil</p>';

    const event = pressKey({ key: 'End' });

    expect(event.defaultPrevented).toBe(false);
  });

  it('leaves a key press that another listener handled', () => {
    const otherElem = addElem('<div tabindex="-1"></div>');
    otherElem.addEventListener('keydown', (event) => event.preventDefault());
    otherElem.focus();

    pressKey({ key: 'End' });

    expect(document.activeElement).toBe(otherElem);
  });
});
