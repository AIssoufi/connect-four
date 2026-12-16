import {
  afterEach, describe, expect, it, vi,
} from 'vitest';

/** The most workers that `vitest.config.mjs` gives Vitest outside CI. */
const LOCAL_MAX_WORKERS = 2;

/**
 * Evaluates `vitest.config.mjs` afresh with a value of `CI`, as Vitest reads it when it starts.
 * @param {string | undefined} ci - The value of `CI`, or `undefined` for a variable that is unset.
 * @returns {Promise<import('vitest/config').ViteUserConfig>} The configuration.
 */
const loadConfig = async (ci) => {
  vi.stubEnv('CI', ci);
  vi.resetModules();
  const { default: config } = await import('./vitest.config.mjs');
  return config;
};

describe('vitest.config.mjs', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['unset', undefined],
    ['empty', ''],
  ])('takes at most two workers outside CI, with CI %s', async (_label, ci) => {
    const config = await loadConfig(ci);

    expect(config.test.maxWorkers).toBe(LOCAL_MAX_WORKERS);
  });

  it.each(['true', '1'])('keeps the default of Vitest in CI, with CI=%s', async (ci) => {
    const config = await loadConfig(ci);

    expect(config.test.maxWorkers).toBeUndefined();
  });
});
