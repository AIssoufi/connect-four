import { describe, expect, it } from 'vitest';
import { getDropDurationMs, parseDuration } from './computer-timing.js';

/** The motion tokens of `public/tokens.css`, as `getComputedStyle` gives them. */
const MOTION_TOKENS = {
  '--motion-drop-base': ' 200ms',
  '--motion-drop-per-row': '35ms',
  '--motion-settle': '0.12s',
};

/**
 * @param {string} property - A custom property.
 * @returns {string} Its value in `MOTION_TOKENS`, empty for any other one.
 */
const readProperty = (property) => MOTION_TOKENS[property] ?? '';

describe('parseDuration', () => {
  it.each([
    ['200ms', 200],
    [' 35ms ', 35],
    ['0.12s', 120],
    ['1s', 1000],
    ['0ms', 0],
  ])('reads %s', (value, durationMs) => {
    expect(parseDuration(value)).toBe(durationMs);
  });

  it.each(['', 'fast', '-200ms', '200', 'ms', undefined, null, 200])('reads 0 from %s', (value) => {
    expect(parseDuration(value)).toBe(0);
  });
});

describe('getDropDurationMs', () => {
  it.each([
    [0, 200 + 35 + 120],
    [5, 200 + 35 * 6 + 120],
  ])('adds the fall through the rows and the settle of the token of row %s', (rowIndex, durationMs) => {
    expect(getDropDurationMs({ rowIndex, readProperty, isReducedMotion: false })).toBe(durationMs);
  });

  it('gives 0 to a visitor who asks for no motion', () => {
    expect(getDropDurationMs({ rowIndex: 5, readProperty, isReducedMotion: true })).toBe(0);
  });

  it.each([-1, 1.5, undefined, null])('gives 0 for the row %s', (rowIndex) => {
    expect(getDropDurationMs({ rowIndex, readProperty, isReducedMotion: false })).toBe(0);
  });

  it('gives 0 when the page has no motion tokens', () => {
    expect(getDropDurationMs({ rowIndex: 5, readProperty: () => '', isReducedMotion: false })).toBe(0);
  });
});
