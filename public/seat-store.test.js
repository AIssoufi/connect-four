// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it,
} from 'vitest';
import { STORAGE_KEYS } from './online-constants.js';
import {
  cleanNickname, forgetSeat, isSeatKey, readNickname, readSeat, saveNickname, saveSeat,
} from './seat-store.js';

const CODE = 'K7M2QX';
const SEAT = { seat: 'red', seatKey: 'red-key' };

/** A storage that refuses every read and write, as a blocked or full `localStorage` does. */
const BROKEN_STORAGE = {
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('full'); },
  removeItem: () => { throw new Error('blocked'); },
};

beforeEach(() => {
  localStorage.clear();
});

describe('isSeatKey', () => {
  it.each([
    ['the seat of any game', { key: 'connect-four:seat:K7M2QX' }, true],
    ['the seat of the game', { key: 'connect-four:seat:K7M2QX', code: CODE }, true],
    ['the seat of another game', { key: 'connect-four:seat:AAAAAA', code: CODE }, false],
    ['the nickname', { key: STORAGE_KEYS.nickname }, false],
    ['the nickname, for a game', { key: STORAGE_KEYS.nickname, code: CODE }, false],
    ['an empty key', { key: '' }, false],
  ])('tells %s', (_case, params, isSeat) => {
    expect(isSeatKey(params)).toBe(isSeat);
  });
});

describe('readSeat and saveSeat', () => {
  it('keeps the seat of a game under its code, and reads it back', () => {
    saveSeat({ code: CODE, ...SEAT });

    expect(readSeat({ code: CODE })).toEqual(SEAT);
    expect(JSON.parse(localStorage.getItem(`${STORAGE_KEYS.seatPrefix}${CODE}`))).toEqual(SEAT);
  });

  it('keeps the seats of two games apart', () => {
    saveSeat({ code: CODE, ...SEAT });
    saveSeat({ code: 'ABCDEF', seat: 'yellow', seatKey: 'yellow-key' });

    expect(readSeat({ code: CODE })).toEqual(SEAT);
    expect(readSeat({ code: 'ABCDEF' })).toEqual({ seat: 'yellow', seatKey: 'yellow-key' });
  });

  it('reads no seat for a game that the device does not play', () => {
    expect(readSeat({ code: CODE })).toBeNull();
  });

  it.each([
    ['text that is no JSON', '{seat'],
    ['an unknown color', JSON.stringify({ seat: 'green', seatKey: 'key' })],
    ['an inherited color', JSON.stringify({ seat: 'toString', seatKey: 'key' })],
    ['an empty key', JSON.stringify({ seat: 'red', seatKey: '' })],
    ['a key that is no string', JSON.stringify({ seat: 'red', seatKey: 42 })],
    ['null', 'null'],
    ['a number', '42'],
  ])('reads no seat from %s', (_case, value) => {
    localStorage.setItem(`${STORAGE_KEYS.seatPrefix}${CODE}`, value);

    expect(readSeat({ code: CODE })).toBeNull();
  });

  it('reads only the seat and its key', () => {
    localStorage.setItem(
      `${STORAGE_KEYS.seatPrefix}${CODE}`,
      JSON.stringify({ ...SEAT, extra: true }),
    );

    expect(readSeat({ code: CODE })).toEqual(SEAT);
  });

  it('plays on without a storage, or with one that refuses everything', () => {
    expect(() => saveSeat({ code: CODE, ...SEAT, storage: BROKEN_STORAGE })).not.toThrow();
    expect(readSeat({ code: CODE, storage: BROKEN_STORAGE })).toBeNull();
    expect(readSeat({ code: CODE, storage: null })).toBeNull();
    expect(() => forgetSeat({ code: CODE, storage: BROKEN_STORAGE })).not.toThrow();
  });
});

describe('forgetSeat', () => {
  it('forgets the seat of one game only', () => {
    saveSeat({ code: CODE, ...SEAT });
    saveSeat({ code: 'ABCDEF', ...SEAT });

    forgetSeat({ code: CODE });

    expect(readSeat({ code: CODE })).toBeNull();
    expect(readSeat({ code: 'ABCDEF' })).toEqual(SEAT);
  });
});

describe('cleanNickname', () => {
  it.each([
    ['  Karim ', 'Karim'],
    ['Ada Lovelace', 'Ada Lovelace'],
    ['Ka\trim\n', 'Karim'],
    ['   ', ''],
    ['', ''],
    [undefined, ''],
    [null, ''],
    [42, ''],
    ['abcdefghijklmnopqrstuvwxyz', 'abcdefghijklmnopqrst'],
    ['😀'.repeat(25), '😀'.repeat(20)],
    [`${'a'.repeat(19)} b`, 'a'.repeat(19)],
  ])('cleans %j into %j', (nickname, expected) => {
    expect(cleanNickname(nickname)).toBe(expected);
  });
});

describe('readNickname and saveNickname', () => {
  it('keeps the nickname of the device, cleaned', () => {
    saveNickname({ nickname: ' Karim ' });

    expect(readNickname()).toBe('Karim');
  });

  it('forgets the nickname once the player empties it', () => {
    saveNickname({ nickname: 'Karim' });

    saveNickname({ nickname: '  ' });

    expect(localStorage.getItem(STORAGE_KEYS.nickname)).toBeNull();
    expect(readNickname()).toBe('');
  });

  it('reads no nickname without a storage, or from one that refuses everything', () => {
    expect(readNickname({ storage: null })).toBe('');
    expect(readNickname({ storage: BROKEN_STORAGE })).toBe('');
    expect(() => saveNickname({ nickname: 'Karim', storage: BROKEN_STORAGE })).not.toThrow();
  });
});
