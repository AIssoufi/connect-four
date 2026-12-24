// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { watchNicknameField } from './nickname-field.js';
import { ONLINE_SELECTORS } from './online-constants.js';
import { saveNickname } from './seat-store.js';
import hidePage from './test-utils/hide-page.js';
import showPage from './test-utils/show-page.js';

/** The listeners that the page of a test added to the window, which the next test must not run. */
const pageListeners = [];

/** @returns {HTMLInputElement} The field of the nickname. */
const getInput = () => document.querySelector(ONLINE_SELECTORS.nicknameInput);

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<input id="nickname">';
  const addListener = vi.spyOn(window, 'addEventListener');
  watchNicknameField();
  pageListeners.push(...addListener.mock.calls);
  addListener.mockRestore();
  saveNickname({ nickname: 'Samira' });
});

afterEach(() => {
  pageListeners.splice(0).forEach(([type, listener]) => {
    window.removeEventListener(type, listener);
  });
});

describe('the nickname field of a page that Back shows again', () => {
  it.each([
    ['another nickname', 'Samira', 'Karim', 'Karim'],
    ['another nickname, over a last space', 'Samira ', 'Karim', 'Karim'],
    ['no nickname any more', 'Samira', '', ''],
    ['the same nickname, and its last space', 'Samira ', 'Samira', 'Samira '],
    ['what was typed but not kept', 'Zoé', 'Karim', 'Zoé'],
  ])('shows %s', (_case, shown, kept, expected) => {
    getInput().value = shown;
    hidePage();
    saveNickname({ nickname: kept });

    showPage();

    expect(getInput().value).toBe(expected);
  });

  it('may be missing', () => {
    document.body.innerHTML = '';
    hidePage();
    saveNickname({ nickname: 'Karim' });

    expect(() => showPage()).not.toThrow();
  });
});
