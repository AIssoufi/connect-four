/** The modulus of the generator: the prime 2 to the 31, minus 1. */
const MODULUS = 2_147_483_647;

/** The multiplier of the generator, which visits every state before it repeats. */
const MULTIPLIER = 48_271;

/**
 * The draws that the generator discards before its first one. The first draw of Park and Miller
 * grows with the seed, so that the seeds 1 to 10 all draw below 0.0003 and a test that tries them
 * would only ever pick the first item of a list. After 8 draws, they spread over 0 to 1.
 */
const WARM_UP_DRAWS = 8;

/**
 * Creates a random generator that a seed makes repeatable, for the tests: the « minimal
 * standard » of Park and Miller. Its products stay under 2 to the 53, so plain numbers compute
 * them exactly.
 * @param {number} seed - Any integer; the same seed gives the same draws.
 * @returns {() => number} Draws a number from 0 included to 1 excluded, as `Math.random`.
 * @example const random = createSeededRandom(7); random() // the same number at every run
 */
export const createSeededRandom = (seed) => {
  const start = Math.abs(Math.trunc(Number(seed) || 0)) % MODULUS;
  let state = start === 0 ? 1 : start;
  for (let draw = 0; draw < WARM_UP_DRAWS; draw += 1) {
    state = (state * MULTIPLIER) % MODULUS;
  }
  return () => {
    state = (state * MULTIPLIER) % MODULUS;
    return (state - 1) / (MODULUS - 1);
  };
};
