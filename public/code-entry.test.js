import { describe, expect, it } from 'vitest';
import {
  ONLINE_CODE_ALPHABET as SERVER_CODE_ALPHABET,
  ONLINE_CODE_LENGTH as SERVER_CODE_LENGTH,
} from '../worker/onlineConstants.js';
import { getPlayPath, isCompleteCode, readTypedCode } from './code-entry.js';
import { ONLINE_CODE_ALPHABET, ONLINE_CODE_LENGTH } from './online-constants.js';

describe('the code alphabet of the pages', () => {
  it('is the one of the server', () => {
    expect([ONLINE_CODE_ALPHABET, ONLINE_CODE_LENGTH])
      .toEqual([SERVER_CODE_ALPHABET, SERVER_CODE_LENGTH]);
  });
});

describe('readTypedCode', () => {
  it.each([
    ['K7M2QX', 'K7M2QX'],
    ['k7m2qx', 'K7M2QX'],
    ['k7M', 'K7M'],
    ['', ''],
  ])('reads %j as %j', (text, code) => {
    expect(readTypedCode(text)).toBe(code);
  });

  it.each([
    [' k7m 2qx ', 'K7M2QX'],
    ['K7M-2QX', 'K7M2QX'],
    ['k\t7\nm', 'K7M'],
    ['K7M2QX😀', 'K7M2QX'],
  ])('leaves out the spaces and signs of %j', (text, code) => {
    expect(readTypedCode(text)).toBe(code);
  });

  it.each([
    ['0O1IL', ''],
    ['K0O7', 'K7'],
    ['éèàK7', 'K7'],
  ])('leaves out the characters of %j that no code holds', (text, code) => {
    expect(readTypedCode(text)).toBe(code);
  });

  it('cuts a longer text to the length of a code', () => {
    expect(readTypedCode('K7M2QXABC')).toBe('K7M2QX');
  });

  it.each([
    ['https://connect-four.issoufi.fr/p/k7m2qx', 'K7M2QX'],
    ['connect-four.issoufi.fr/p/K7M2QX?ref=chat#top', 'K7M2QX'],
    ['Viens jouer : https://connect-four.issoufi.fr/p/K7M2QX', 'K7M2QX'],
    ['http://localhost:8787/p/K7', 'K7'],
  ])('reads the code of the link in %j', (text, code) => {
    expect(readTypedCode(text)).toBe(code);
  });

  it.each([
    ['Le code : K7M2QX', 'K7M2QX'],
    ['k7m2qx, à tout de suite', 'K7M2QX'],
    ['HABENT puis K7M2QX', 'K7M2QX'],
  ])('reads the last word of %j that is a whole code', (text, code) => {
    expect(readTypedCode(text)).toBe(code);
  });

  it.each([undefined, null, 42, ['K7M2QX'], { code: 'K7M2QX' }])('reads no code from %j', (value) => {
    expect(readTypedCode(value)).toBe('');
  });
});

describe('isCompleteCode', () => {
  it.each(['K7M2QX', 'k7m2qx', '234567', 'ZZZZZZ'])('takes %j', (code) => {
    expect(isCompleteCode(code)).toBe(true);
  });

  it.each([
    '', 'K7M2Q', 'K7M2QXA', 'K7M2Q0', 'K7M2QO', 'K7M 2QX', ' K7M2QX', undefined, null, 123456,
    ['K7M2QX'],
  ])('refuses %j', (code) => {
    expect(isCompleteCode(code)).toBe(false);
  });
});

describe('getPlayPath', () => {
  it('builds the path of the page of a game', () => {
    expect(getPlayPath('K7M2QX')).toBe('/p/K7M2QX');
  });
});
