// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { isNewVisit, isReturnVisit } from './visit.js';

describe('isNewVisit and isReturnVisit', () => {
  it.each([
    ['a link or the address', 'navigate', { isNew: true, isReturn: false }],
    ['Back or Forward', 'back_forward', { isNew: false, isReturn: true }],
    ['a reload', 'reload', { isNew: false, isReturn: false }],
    ['an unknown way', 'teleport', { isNew: false, isReturn: false }],
  ])('tell a page opened by %s', (name, type, { isNew, isReturn }) => {
    const timings = { getEntriesByType: () => [{ type }] };

    expect(isNewVisit(timings)).toBe(isNew);
    expect(isReturnVisit(timings)).toBe(isReturn);
  });

  it.each([
    ['no timings', null],
    ['no list of entries', {}],
    ['an empty list', { getEntriesByType: () => [] }],
  ])('are both false in a browser with %s', (name, timings) => {
    expect(isNewVisit(timings)).toBe(false);
    expect(isReturnVisit(timings)).toBe(false);
  });
});
