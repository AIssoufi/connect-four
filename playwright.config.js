const { defineConfig } = require('@playwright/test');

/**
 * The visual test of the site: Playwright captures each page at 1440 and 390 px wide and compares
 * it with its approved capture of `tests/visual/captures/`. It runs in the Docker image of
 * Playwright, in CI as on a computer, since fonts render a little differently on each system:
 * decision 0023 and `docs/development/visual-test.md`.
 */

/** The port of the local Worker that the test captures, apart from the 8787 of `pnpm dev`. */
const VISUAL_PORT = 8799;

/** The address of that Worker. */
const VISUAL_ORIGIN = `http://127.0.0.1:${VISUAL_PORT}`;

/** How long the Worker may take to start, in milliseconds: wrangler bundles it first. */
const SERVER_START_TIMEOUT_MS = 120_000;

/**
 * The difference of color, from 0 to 1 in the YIQ space of pixelmatch, under which two pixels
 * count as the same: just above the 0.0039 of one level on each channel.
 */
const COLOR_THRESHOLD = 0.004;

/**
 * How many workers Playwright takes outside CI: one, since the server of the Claude sessions is
 * small and shared. GitHub Actions keeps the default of Playwright.
 */
const LOCAL_WORKERS = 1;

/** Whether the test runs in CI, where GitHub Actions sets `CI`. */
const isCi = Boolean(process.env.CI);

module.exports = defineConfig({
  testDir: 'tests/visual',
  testMatch: '*.visual.js',
  workers: isCi ? undefined : LOCAL_WORKERS,
  // One approved capture per page and width, such as `captures/home-390.png`.
  snapshotPathTemplate: '{testDir}/captures/{arg}-{projectName}{ext}',
  // Holds, for each capture that differs, the approved one, the new one and their difference.
  outputDir: 'test-results/visual',
  forbidOnly: isCi,
  reporter: isCi
    ? [['list'], ['html', { open: 'never', outputFolder: 'test-results/report' }]]
    : 'list',
  use: {
    baseURL: VISUAL_ORIGIN,
    reducedMotion: 'reduce',
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
  },
  expect: {
    // The 0.2 of Playwright lets a color move by several levels unseen, such as a card from
    // #111729 to #161C2E. This threshold lets only the rendering noise of one processor against
    // another pass, one level on each channel: a color fails once it moves by two levels on its
    // three channels or on red or green, or by four on blue. The smoothing of the edges is left
    // out. Decision 0023.
    toHaveScreenshot: {
      animations: 'disabled', caret: 'hide', scale: 'css', threshold: COLOR_THRESHOLD,
    },
  },
  projects: [
    {
      name: '1440',
      use: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
    },
    {
      name: '390',
      use: {
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: `pnpm exec wrangler dev --port ${VISUAL_PORT} --ip 127.0.0.1`,
    url: VISUAL_ORIGIN,
    reuseExistingServer: !isCi,
    timeout: SERVER_START_TIMEOUT_MS,
    env: { WRANGLER_SEND_METRICS: 'false' },
  },
});
