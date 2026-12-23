// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { onNicknameInput, showKeptNickname } from './nickname-field.js';
import { NICKNAME_MAX_LENGTH, STORAGE_KEYS } from './online-constants.js';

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

describe('onNicknameInput', () => {
  /**
   * Types a nickname in the field.
   * @param {string} value - The value of the field after the change.
   */
  const typeNickname = (value) => {
    getField().addEventListener('input', onNicknameInput);
    getField().value = value;
    getField().dispatchEvent(new Event('input'));
  };

  it.each([
    ['as it is typed', 'Samira', 'Samira'],
    ['without the spaces around it', '  Samira B ', 'Samira B'],
    ['cut at its longest', 'a'.repeat(NICKNAME_MAX_LENGTH + 1), 'a'.repeat(NICKNAME_MAX_LENGTH)],
  ])('keeps the nickname %s, and leaves the field alone', (_case, typed, kept) => {
    typeNickname(typed);

    expect(localStorage.getItem(STORAGE_KEYS.nickname)).toBe(kept);
    expect(getField().value).toBe(typed);
  });

  it.each(['', '   '])('forgets the nickname kept when the field holds « %s »', (value) => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Karim');

    typeNickname(value);

    expect(localStorage.getItem(STORAGE_KEYS.nickname)).toBeNull();
  });

  it('leaves the field usable when the browser blocks the storage', () => {
    vi.stubGlobal('localStorage', null);

    expect(() => typeNickname('Samira')).not.toThrow();
    expect(getField().value).toBe('Samira');
  });
});
