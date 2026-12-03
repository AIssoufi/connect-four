// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';

/** The module under test, loaded again before each test so that its columns are forgotten. */
let aimModule;

/** @returns {HTMLElement} The control panel. */
const getPanel = () => document.querySelector('#control-panel');

/**
 * Builds an event of the control panel, as the browser sends it to its listeners.
 * @param {object} params
 * @param {Element} params.target - The element the event happened on.
 * @param {string} [params.pointerType] - The pointer of a pointer event.
 * @param {Element|null} [params.relatedTarget] - The element the focus goes to.
 * @returns {object} The event.
 */
const buildEvent = ({ target, pointerType, relatedTarget = null }) => ({
  target, pointerType, relatedTarget, currentTarget: getPanel(),
});

/**
 * @param {number} columnIndex - The index of a column.
 * @returns {HTMLButtonElement} Its button.
 */
const getPicker = (columnIndex) => getPanel().children[columnIndex];

beforeEach(async () => {
  document.body.innerHTML = '<div id="control-panel">'
    + '<button data-column="0"><span></span></button><button data-column="1"></button></div>'
    + '<button id="other"></button>';
  vi.resetModules();
  aimModule = await import('./aim.js');
});

describe('aiming with a pointer', () => {
  it('aims at the column under a mouse or a pen, from the button or its token', () => {
    aimModule.onAimPointerOver(buildEvent({ target: getPicker(1), pointerType: 'mouse' }));
    expect(aimModule.getAimedColumnIndex()).toBe(1);

    aimModule.onAimPointerOver(buildEvent({ target: getPicker(0).firstChild, pointerType: 'pen' }));
    expect(aimModule.getAimedColumnIndex()).toBe(0);
  });

  it('aims at nothing with a finger', () => {
    aimModule.onAimPointerOver(buildEvent({ target: getPicker(1), pointerType: 'touch' }));

    expect(aimModule.getAimedColumnIndex()).toBeNull();
  });

  it('aims at nothing between the buttons, and once the pointer leaves', () => {
    aimModule.onAimPointerOver(buildEvent({ target: getPicker(1), pointerType: 'mouse' }));
    aimModule.onAimPointerOver(buildEvent({ target: getPanel(), pointerType: 'mouse' }));
    expect(aimModule.getAimedColumnIndex()).toBeNull();

    aimModule.onAimPointerOver(buildEvent({ target: getPicker(1), pointerType: 'mouse' }));
    aimModule.onAimPointerLeave();
    expect(aimModule.getAimedColumnIndex()).toBeNull();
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

    aimModule.onAimPointerOver(buildEvent({ target: getPicker(1), pointerType: 'mouse' }));

    expect(aimModule.getAimedColumnIndex()).toBe(1);
  });
});
