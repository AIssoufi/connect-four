// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it,
} from 'vitest';
import {
  forgetGameInAddress, isGameGone, keepGameInAddress, readGameToResume,
} from './game-address.js';

/**
 * Builds the timings of a browser that opened the page in one way.
 * @param {string} type - The way, as the browser names it.
 * @returns {Pick<Performance, 'getEntriesByType'>} The timings.
 */
const openedBy = (type) => ({ getEntriesByType: () => [{ type }] });

/** The timings of a page that the player came back to. */
const RETURN_TIMINGS = openedBy('back_forward');

beforeEach(() => {
  window.history.replaceState(null, '', '/computer?level=moyen&first=me');
});

describe('keepGameInAddress and forgetGameInAddress', () => {
  it('write the game after the # of the same address, without a new entry in the history', () => {
    const entryCount = window.history.length;

    keepGameInAddress({ gameId: 'abc' });

    expect(window.location.href).toMatch(/\/computer\?level=moyen&first=me#game=abc$/);
    expect(window.history).toHaveLength(entryCount);
  });

  it('replace the game before, its color included', () => {
    keepGameInAddress({ gameId: 'abc', you: 'yellow' });
    expect(window.location.hash).toBe('#game=abc&you=yellow');

    keepGameInAddress({ gameId: 'def' });
    expect(window.location.hash).toBe('#game=def');
  });

  it('take the game out, and keep the query and the state of the entry', () => {
    window.history.replaceState({ kept: true }, '', '/computer?level=moyen&first=me#game=abc');

    forgetGameInAddress();

    expect(window.location.href).toMatch(/\/computer\?level=moyen&first=me$/);
    expect(window.history.state).toEqual({ kept: true });
  });

  it('keep nothing in the storages nor in a cookie', () => {
    localStorage.clear();
    sessionStorage.clear();

    keepGameInAddress({ gameId: 'abc', you: 'red' });

    expect([localStorage.length, sessionStorage.length, document.cookie]).toEqual([0, 0, '']);
  });
});

describe('readGameToResume', () => {
  it('reads what keepGameInAddress wrote, once the player comes back', () => {
    keepGameInAddress({ gameId: 'abc', you: 'red' });

    expect(readGameToResume({ timings: RETURN_TIMINGS })).toEqual({ gameId: 'abc', you: 'red' });
  });

  it('gives no color for a game where both players share the screen', () => {
    expect(readGameToResume({ hash: '#game=abc', timings: RETURN_TIMINGS }))
      .toEqual({ gameId: 'abc', you: null });
  });

  it.each(['navigate', 'reload', 'prerender', undefined])(
    'starts a new game for a page opened by %s',
    (type) => {
      expect(readGameToResume({ hash: '#game=abc', timings: openedBy(type) })).toBeNull();
    },
  );

  it.each([
    '', '#', '#board', '#game=', '#game', '#you=red', '#GAME=abc', '#game=..', '#game=a/b',
    '#game=a%2Fb', '#game=%', '#game=%E0%A4%A', '#game=a b', '#game=a%0A',
  ])('starts a new game for the address %j', (hash) => {
    expect(readGameToResume({ hash, timings: RETURN_TIMINGS })).toBeNull();
  });
});

describe('isGameGone', () => {
  it.each([
    ['won', { game: { state: 'won' } }, true],
    ['drawn', { game: { state: 'draw' } }, true],
    ['deleted by the server', { error: '…', code: 'game_not_found' }, true],
    ['being played', { game: { state: 'playing' } }, false],
    ['of a server out of reach', { error: '…', isConnectionError: true }, false],
    ['of a server that fails', { error: '…', code: null, isServerError: true }, false],
    ['of an address that no route has', { error: '…', code: 'route_not_found' }, false],
    ['of an empty result', {}, false],
    ['of no result', undefined, false],
  ])('tells about a game %s', (name, result, isGone) => {
    expect(isGameGone(result)).toBe(isGone);
  });
});
