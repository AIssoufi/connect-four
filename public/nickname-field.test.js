// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { showKeptNickname } from './nickname-field.js';
import { STORAGE_KEYS } from './online-constants.js';

/** @returns {HTMLInputElement} The field of the nickname. */
const getField = () => document.querySelector('#nickname');

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<input id="nickname">';
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('showKeptNickname', () => {
  it('fills in the nickname that the device kept', () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Karim');

    showKeptNickname();

    expect(getField().value).toBe('Karim');
  });

  it.each(['Karim', '   '])('empties a field that holds « %s » when the device kept none', (value) => {
    getField().value = value;

    showKeptNickname();

    expect(getField().value).toBe('');
  });

  it('leaves the field as the player typed it when it holds the nickname kept', () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Karim');
    getField().value = 'Karim ';

    showKeptNickname();

    expect(getField().value).toBe('Karim ');
  });

  it('leaves the field alone when the browser blocks the storage', () => {
    vi.stubGlobal('localStorage', null);
    getField().value = 'Karim';

    showKeptNickname();

    expect(getField().value).toBe('Karim');
  });

  it('does nothing on a page without the field', () => {
    document.body.innerHTML = '';

    expect(() => showKeptNickname()).not.toThrow();
  });
});
