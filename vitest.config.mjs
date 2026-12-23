import { defineConfig } from 'vitest/config';

/**
 * The settings of Vitest that differ from its defaults. Outside CI, it runs on a small server that
 * a dozen Claude sessions share, so it takes at most two workers there; GitHub Actions keeps the
 * default of Vitest, which follows the processors of its runner. `docs/ai-workflow/checks.md`
 * gives the targeted checks of a change.
 */

/** The most workers that Vitest takes outside CI. */
const LOCAL_MAX_WORKERS = 2;

/** Whether the tests run in CI, where GitHub Actions sets `CI`. */
const isCi = Boolean(process.env.CI);

export default defineConfig({
  test: {
    maxWorkers: isCi ? undefined : LOCAL_MAX_WORKERS,
  },
});
