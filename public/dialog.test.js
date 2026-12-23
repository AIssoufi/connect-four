// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';
import { closeDialog, isDialogOpen, openDialog } from './dialog.js';

const SELECTOR = '#question';

/** @returns {HTMLDialogElement} The dialog of the page. */
const getDialog = () => document.querySelector(SELECTOR);

/** Gives the dialog the methods of a browser, which jsdom may not have. */
const addNativeMethods = () => {
  getDialog().showModal = vi.fn(() => getDialog().setAttribute('open', ''));
  getDialog().close = vi.fn(() => getDialog().removeAttribute('open'));
};

/** Takes these methods away, as in a browser that does not know dialogs. */
const removeNativeMethods = () => {
  getDialog().showModal = undefined;
  getDialog().close = undefined;
};

beforeEach(() => {
  document.body.innerHTML = '<dialog id="question"></dialog>';
});

describe('a dialog', () => {
  it.each([
    ['with the methods of the browser', addNativeMethods],
    ['with its attribute alone', removeNativeMethods],
  ])('opens and closes %s', (_case, prepare) => {
    prepare();
    expect(isDialogOpen(SELECTOR)).toBe(false);

    openDialog(SELECTOR);
    expect(isDialogOpen(SELECTOR)).toBe(true);

    closeDialog(SELECTOR);
    expect(isDialogOpen(SELECTOR)).toBe(false);
  });

  it('is not opened twice, which a browser refuses, nor closed twice', () => {
    addNativeMethods();

    closeDialog(SELECTOR);
    openDialog(SELECTOR);
    openDialog(SELECTOR);
    expect(getDialog().close).not.toHaveBeenCalled();
    expect(getDialog().showModal).toHaveBeenCalledOnce();

    closeDialog(SELECTOR);
    closeDialog(SELECTOR);
    expect(getDialog().close).toHaveBeenCalledOnce();
  });

  it('is left out on a page that does not have it', () => {
    expect(isDialogOpen('#missing')).toBe(false);
    expect(() => openDialog('#missing')).not.toThrow();
    expect(() => closeDialog('#missing')).not.toThrow();
  });
});
