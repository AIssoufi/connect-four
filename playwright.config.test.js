import { createRequire } from 'node:module';
import {
  afterEach, describe, expect, it, vi,
} from 'vitest';

/** How many workers `playwright.config.js` gives Playwright outside CI. */
const LOCAL_WORKERS = 1;

/** Loads the CommonJS files of the repository, as Playwright does. */
const requireFromRoot = createRequire(import.meta.url);

/**
 * Loads `playwright.config.js` afresh with a value of `CI`, as Playwright reads it when it starts.
 * @param {string | undefined} ci - The value of `CI`, or `undefined` for a variable that is unset.
 * @returns {import('@playwright/test').PlaywrightTestConfig} The configuration.
 */
const loadConfig = (ci) => {
  vi.stubEnv('CI', ci);
  const configPath = requireFromRoot.resolve('./playwright.config.js');
  delete requireFromRoot.cache[configPath];
  return requireFromRoot(configPath);
};

describe('playwright.config.js', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['unset', undefined],
    ['empty', ''],
  ])('takes one worker outside CI, with CI %s', (_label, ci) => {
    expect(loadConfig(ci).workers).toBe(LOCAL_WORKERS);
  });

  it.each(['true', '1'])('keeps the default of Playwright in CI, with CI=%s', (ci) => {
    expect(loadConfig(ci).workers).toBeUndefined();
  });
});
