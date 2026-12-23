// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it,
} from 'vitest';
import { COMPUTER_STORAGE_KEYS } from './computer-constants.js';
import {
  drawColors, getComputerUrl, isFirstPlayer, isLevel, isNewVisit, readScore,
  readSettingsFromSearch, readStoredSettings, recordWin, resolveSettings, storeSettings,
} from './computer-settings.js';

/** A storage that refuses every read and write, as a blocked or full storage does. */
const BROKEN_STORAGE = {
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('full'); },
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('isLevel and isFirstPlayer', () => {
  it.each(['easy', 'medium', 'hard'])('know the level %s', (level) => {
    expect(isLevel(level)).toBe(true);
  });

  it.each(['me', 'computer', 'random'])('know who starts: %s', (first) => {
    expect(isFirstPlayer(first)).toBe(true);
  });

  it.each([undefined, null, '', 'moyen', 'toString', 42, {}])('refuse %s', (value) => {
    expect(isLevel(value)).toBe(false);
    expect(isFirstPlayer(value)).toBe(false);
  });
});

describe('readSettingsFromSearch', () => {
  it.each([
    ['?level=facile&first=me', { level: 'easy', first: 'me' }],
    ['level=moyen&first=computer', { level: 'medium', first: 'computer' }],
    ['?first=random&level=difficile', { level: 'hard', first: 'random' }],
  ])('reads %s', (search, settings) => {
    expect(readSettingsFromSearch(search)).toEqual(settings);
  });

  it.each([
    ['an empty query', ''],
    ['no query', undefined],
    ['unknown values', '?level=expert&first=nobody'],
    ['the ids of the code instead of the French values', '?level=hard&first=Moi'],
    ['inherited keys', '?level=toString&first=constructor'],
  ])('reads nothing known from %s', (name, search) => {
    expect(readSettingsFromSearch(search)).toEqual({ level: null, first: null });
  });
});

describe('readStoredSettings and storeSettings', () => {
  it('keeps the last setup in localStorage and reads it back', () => {
    storeSettings({ settings: { level: 'hard', first: 'random' } });

    expect(readStoredSettings()).toEqual({ level: 'hard', first: 'random' });
    expect(JSON.parse(localStorage.getItem(COMPUTER_STORAGE_KEYS.settings)))
      .toEqual({ level: 'hard', first: 'random' });
  });

  it.each([
    ['nothing', null],
    ['text that is no JSON', '{level'],
    ['unknown values', JSON.stringify({ level: 'expert', first: 'nobody' })],
    ['a number', '42'],
  ])('reads nothing known from %s', (name, value) => {
    if (value !== null) localStorage.setItem(COMPUTER_STORAGE_KEYS.settings, value);

    expect(readStoredSettings()).toEqual({ level: null, first: null });
  });

  it('keeps each known field of a stored setup', () => {
    localStorage.setItem(COMPUTER_STORAGE_KEYS.settings, JSON.stringify({ level: 'easy', first: 1 }));

    expect(readStoredSettings()).toEqual({ level: 'easy', first: null });
  });

  it('reads and writes nothing without a storage, and never throws', () => {
    expect(readStoredSettings(BROKEN_STORAGE)).toEqual({ level: null, first: null });
    expect(readStoredSettings(null)).toEqual({ level: null, first: null });
    expect(() => storeSettings({ settings: { level: 'easy', first: 'me' }, storage: BROKEN_STORAGE }))
      .not.toThrow();
  });
});

describe('resolveSettings', () => {
  it('gives « Moyen » and « Moi » on a first visit', () => {
    expect(resolveSettings({ search: '' })).toEqual({ level: 'medium', first: 'me' });
  });

  it('takes the last setup when the address gives none', () => {
    storeSettings({ settings: { level: 'easy', first: 'computer' } });

    expect(resolveSettings({ search: '' })).toEqual({ level: 'easy', first: 'computer' });
  });

  it('takes each field of the address over the last setup', () => {
    storeSettings({ settings: { level: 'easy', first: 'computer' } });

    expect(resolveSettings({ search: '?level=difficile' })).toEqual({ level: 'hard', first: 'computer' });
    expect(resolveSettings({ search: '?first=random' })).toEqual({ level: 'easy', first: 'random' });
  });

  it('falls back on the last setup for an unknown value of the address', () => {
    storeSettings({ settings: { level: 'hard', first: 'me' } });

    expect(resolveSettings({ search: '?level=expert&first=nobody' }))
      .toEqual({ level: 'hard', first: 'me' });
  });
});

describe('isNewVisit', () => {
  it.each([
    ['a link or the address', 'navigate', true],
    ['Back or Forward', 'back_forward', false],
    ['a reload', 'reload', false],
    ['an unknown way', 'teleport', false],
  ])('tells a page opened by %s', (name, type, isNew) => {
    expect(isNewVisit({ getEntriesByType: () => [{ type }] })).toBe(isNew);
  });

  it.each([
    ['no timings', null],
    ['no list of entries', {}],
    ['an empty list', { getEntriesByType: () => [] }],
  ])('is no new visit in a browser with %s', (name, timings) => {
    expect(isNewVisit(timings)).toBe(false);
  });
});

describe('getComputerUrl', () => {
  it.each([
    [{ level: 'easy', first: 'me' }, '/computer?level=facile&first=me'],
    [{ level: 'medium', first: 'computer' }, '/computer?level=moyen&first=computer'],
    [{ level: 'hard', first: 'random' }, '/computer?level=difficile&first=random'],
  ])('writes the address of %o', (settings, url) => {
    expect(getComputerUrl(settings)).toBe(url);
  });

  it('writes an address that reads back to the same setup', () => {
    const settings = { level: 'hard', first: 'computer' };
    const { search } = new URL(getComputerUrl(settings), 'http://localhost');

    expect(readSettingsFromSearch(search)).toEqual(settings);
  });
});

describe('drawColors', () => {
  it('gives red to the player who starts', () => {
    expect(drawColors({ first: 'me' })).toEqual({ you: 'red', computer: 'yellow' });
  });

  it('gives red to the computer when it starts', () => {
    expect(drawColors({ first: 'computer' })).toEqual({ you: 'yellow', computer: 'red' });
  });

  it.each([
    [0, { you: 'yellow', computer: 'red' }],
    [0.49, { you: 'yellow', computer: 'red' }],
    [0.5, { you: 'red', computer: 'yellow' }],
    [0.99, { you: 'red', computer: 'yellow' }],
  ])('draws who starts « Au hasard » with the draw %s', (draw, colors) => {
    expect(drawColors({ first: 'random', random: () => draw })).toEqual(colors);
  });

  it('never draws for a side chosen', () => {
    const random = () => { throw new Error('no draw'); };

    expect(drawColors({ first: 'me', random })).toEqual({ you: 'red', computer: 'yellow' });
  });

  it('lets the player start for an unknown value', () => {
    expect(drawColors({ first: 'nobody' })).toEqual({ you: 'red', computer: 'yellow' });
  });
});

describe('readScore and recordWin', () => {
  it('starts at 0 for each side', () => {
    expect(readScore({ level: 'medium' })).toEqual({ you: 0, computer: 0 });
  });

  it('counts the wins of each side at a level, in sessionStorage', () => {
    recordWin({ level: 'medium', winner: 'you' });
    recordWin({ level: 'medium', winner: 'computer' });
    const score = recordWin({ level: 'medium', winner: 'computer' });

    expect(score).toEqual({ you: 1, computer: 2 });
    expect(readScore({ level: 'medium' })).toEqual({ you: 1, computer: 2 });
    expect(JSON.parse(sessionStorage.getItem(COMPUTER_STORAGE_KEYS.score)))
      .toEqual({ medium: { you: 1, computer: 2 } });
    expect(localStorage.getItem(COMPUTER_STORAGE_KEYS.score)).toBeNull();
  });

  it('keeps the score of each level apart', () => {
    recordWin({ level: 'easy', winner: 'you' });
    recordWin({ level: 'hard', winner: 'computer' });

    expect(readScore({ level: 'easy' })).toEqual({ you: 1, computer: 0 });
    expect(readScore({ level: 'hard' })).toEqual({ you: 0, computer: 1 });
    expect(readScore({ level: 'medium' })).toEqual({ you: 0, computer: 0 });
  });

  it.each([
    ['an unknown level', { level: 'expert', winner: 'you' }],
    ['an unknown winner', { level: 'easy', winner: 'red' }],
    ['no winner', { level: 'easy' }],
  ])('counts nothing for %s', (name, params) => {
    recordWin(params);

    expect(sessionStorage.getItem(COMPUTER_STORAGE_KEYS.score)).toBeNull();
  });

  it.each([
    ['text that is no JSON', '{easy'],
    ['a list', '[1, 2]'],
    ['counts that are no numbers', JSON.stringify({ easy: { you: '3', computer: -1 } })],
  ])('reads 0 from a stored score of %s, and counts from there', (name, value) => {
    sessionStorage.setItem(COMPUTER_STORAGE_KEYS.score, value);

    expect(readScore({ level: 'easy' })).toEqual({ you: 0, computer: 0 });
    expect(recordWin({ level: 'easy', winner: 'you' })).toEqual({ you: 1, computer: 0 });
  });

  it('never throws without a storage', () => {
    expect(readScore({ level: 'easy', storage: BROKEN_STORAGE })).toEqual({ you: 0, computer: 0 });
    expect(recordWin({ level: 'easy', winner: 'you', storage: BROKEN_STORAGE }))
      .toEqual({ you: 1, computer: 0 });
  });
});
