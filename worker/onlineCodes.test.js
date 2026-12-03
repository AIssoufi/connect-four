import { describe, it, expect } from 'vitest';
import { drawOnlineCode, normalizeOnlineCode } from './onlineCodes';
import {
  ONLINE_CODE_ALPHABET, ONLINE_CODE_LENGTH, ONLINE_CODE_PATTERN, UNBIASED_BYTE_LIMIT,
} from './onlineConstants';

/** The characters that read alike, which a code never holds. */
const AMBIGUOUS_CHARACTERS = ['0', 'O', '1', 'I', 'L'];
/** Codes drawn to look at their characters. */
const DRAW_COUNT = 2000;

/**
 * Builds a stand-in for `crypto.getRandomValues` that gives bytes from a list, in order.
 * @param {number[]} bytes - The bytes to give, enough for every call.
 * @returns {(array: Uint8Array) => Uint8Array} The stand-in, which fills the array it gets.
 */
const giveBytes = (bytes) => {
  const remainingBytes = [...bytes];

  return (array) => {
    array.set(remainingBytes.splice(0, array.length));

    return array;
  };
};

describe('drawOnlineCode', () => {
  it('draws codes of 6 characters of the alphabet, without the ones that read alike', () => {
    const codes = Array.from({ length: DRAW_COUNT }, () => drawOnlineCode());
    const characters = new Set(codes.join(''));

    codes.forEach((code) => expect(code).toMatch(ONLINE_CODE_PATTERN));
    AMBIGUOUS_CHARACTERS.forEach((character) => expect(characters.has(character)).toBe(false));
    expect(characters.size).toBe(ONLINE_CODE_ALPHABET.length);
  });

  it('turns each byte into the character of its remainder by 31', () => {
    const getRandomValues = giveBytes([0, 1, 30, 31, 32, 247]);

    expect(drawOnlineCode({ getRandomValues })).toBe('23Z23Z');
  });

  it('draws again the bytes from the unbiased limit up, which would favor the first characters', () => {
    const biasedBytes = [UNBIASED_BYTE_LIMIT, 249, 250, 253, 254, 255];
    const getRandomValues = giveBytes([...biasedBytes, 0, 0, 0, 0, 0, 0]);

    expect(drawOnlineCode({ getRandomValues })).toBe('222222');
  });

  it('keeps the usable bytes of a draw and completes them with the next one', () => {
    const getRandomValues = giveBytes([255, 1, 255, 2, 255, 3, 4, 5, 6, 7, 8, 9]);

    expect(drawOnlineCode({ getRandomValues })).toBe('345678');
  });

  it('has 248 as its unbiased limit: 8 times the 31 characters', () => {
    expect(UNBIASED_BYTE_LIMIT).toBe(248);
    expect(ONLINE_CODE_ALPHABET).toHaveLength(31);
    expect(ONLINE_CODE_LENGTH).toBe(6);
  });
});

describe('normalizeOnlineCode', () => {
  it.each([
    ['K7M2QX', 'K7M2QX'],
    ['k7m2qx', 'K7M2QX'],
    ['K7m2Qx', 'K7M2QX'],
  ])('reads %s as %s', (value, code) => {
    expect(normalizeOnlineCode(value)).toBe(code);
  });

  it.each([
    ['a code with a character that reads alike', 'K7M2Q0'],
    ['a code with an L', 'K7M2QL'],
    ['a code too short', 'K7M2Q'],
    ['a code too long', 'K7M2QXA'],
    ['a code with a space', ' K7M2QX'],
    ['an empty string', ''],
    ['a number', 123456],
    ['null', null],
    ['undefined', undefined],
    ['an object', { code: 'K7M2QX' }],
    ['a percent-encoded code', 'K7M2Q%58'],
  ])('refuses %s', (_case, value) => {
    expect(normalizeOnlineCode(value)).toBeNull();
  });
});
