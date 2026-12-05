import { describe, expect, it } from 'vitest';
import { createSeededRandom } from './seeded-random.js';

/** The seeds that the tests of the search try. */
const SMALL_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/**
 * @param {number} seed - A seed.
 * @param {number} count - How many numbers to draw.
 * @returns {number[]} The first draws of that seed.
 */
const draw = (seed, count) => {
  const random = createSeededRandom(seed);
  return Array.from({ length: count }, () => random());
};

describe('createSeededRandom', () => {
  it('draws the same numbers from the same seed', () => {
    expect(draw(2026, 5)).toEqual(draw(2026, 5));
  });

  it('draws other numbers from another seed', () => {
    expect(draw(1, 5)).not.toEqual(draw(2, 5));
  });

  it('draws from 0 included to 1 excluded', () => {
    draw(7, 1000).forEach((number) => {
      expect(number).toBeGreaterThanOrEqual(0);
      expect(number).toBeLessThan(1);
    });
  });

  it('spreads the first draws of small seeds over 0 to 1', () => {
    const firstDraws = SMALL_SEEDS.map((seed) => draw(seed, 1)[0]);

    expect(Math.min(...firstDraws)).toBeLessThan(0.25);
    expect(Math.max(...firstDraws)).toBeGreaterThan(0.75);
  });

  it.each([0, -3, 2.5, NaN, '12', undefined])('draws from the seed %s too', (seed) => {
    expect(draw(seed, 3)).toEqual(draw(seed, 3));
    expect(draw(seed, 1)[0]).toBeLessThan(1);
  });
});
