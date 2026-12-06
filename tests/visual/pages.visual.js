const { test, expect } = require('@playwright/test');

/**
 * Captures each page of the site at the width of its project, 1440 or 390 px, once its fonts are
 * loaded, and compares it with its approved capture of `tests/visual/captures/`. Motion is off:
 * `playwright.config.js` asks for reduced motion and stops the animations.
 */

/** Where a page keeps the nickname of its player, which the online pages show. */
const NICKNAME_KEY = 'connect-four:nickname';

/** The nicknames of the two players of the online pages, those of the screens. */
const HOST_NICKNAME = 'Issoufi';
const GUEST_NICKNAME = 'Karim';

/** A code that no game has, in the alphabet and length of the codes: no game answers it. */
const UNKNOWN_CODE = 'ZZZZZZ';

/** How long a page may take to be ready, in milliseconds: the online pages wait for the Worker. */
const READY_TIMEOUT_MS = 15_000;

/**
 * The pages that load on their own, by the name of their capture, with what each shows once it
 * is ready besides its fonts.
 */
const PAGES = [
  { name: 'home', route: '/' },
  { name: 'local', route: '/local' },
  { name: 'computer', route: '/computer' },
  { name: 'code', route: '/code' },
  { name: 'design', route: '/design', readySelector: 'main:not([aria-busy])' },
  { name: 'api', route: '/api/v1/', readySelector: '#swagger-ui .opblock' },
  { name: 'not-found', route: '/no-such-page' },
];

/**
 * Waits until a page shows what it is about, then until its fonts are loaded.
 * @param {object} params
 * @param {import('@playwright/test').Page} params.page - The page.
 * @param {string} [params.readySelector] - What the page shows once ready, when it fills itself in.
 * @returns {Promise<void>} Resolves once the page is ready.
 */
const waitUntilReady = async ({ page, readySelector }) => {
  if (readySelector) {
    await page.locator(readySelector).first().waitFor({ timeout: READY_TIMEOUT_MS });
  }
  await page.evaluate('document.fonts.ready.then(() => true)');
};

/**
 * Waits until the online page shows one of its views.
 * @param {object} params
 * @param {import('@playwright/test').Page} params.page - The online page.
 * @param {string} params.view - The view, such as `invite` or `game`.
 * @returns {Promise<void>} Resolves once the view shows, with its fonts.
 */
const waitForView = ({ page, view }) => waitUntilReady({
  page, readySelector: `body[data-view="${view}"]`,
});

/**
 * Opens a page whose player has a nickname, as a player who chose one before.
 * @param {object} params
 * @param {import('@playwright/test').Page} params.page - A page of a new context.
 * @param {string} params.nickname - The nickname.
 * @returns {Promise<void>} Resolves once the nickname waits for the next page load.
 */
const giveNickname = ({ page, nickname }) => page.addInitScript(
  `localStorage.setItem(${JSON.stringify(NICKNAME_KEY)}, ${JSON.stringify(nickname)})`,
);

/**
 * Opens a second player, in a context of their own with the viewport, touch and motion of the
 * project.
 * @param {object} params
 * @param {import('@playwright/test').Browser} params.browser - The browser of the test.
 * @param {import('@playwright/test').TestInfo} params.testInfo - The test, whose project gives the
 *   options of the context.
 * @returns {Promise<import('@playwright/test').Page>} The page of the second player.
 */
const openSecondPlayer = async ({ browser, testInfo }) => {
  const {
    baseURL, viewport, deviceScaleFactor, isMobile, hasTouch, reducedMotion, locale, timezoneId,
  } = testInfo.project.use;
  const context = await browser.newContext({
    baseURL, viewport, deviceScaleFactor, isMobile, hasTouch, reducedMotion, locale, timezoneId,
  });
  return context.newPage();
};

PAGES.forEach(({ name, route, readySelector }) => {
  test(`the page ${name}`, async ({ page }) => {
    await page.goto(route);
    await waitUntilReady({ page, readySelector });
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
  });
});

test('the online pages: the invite, the join and the game', async ({ page, browser }, testInfo) => {
  await giveNickname({ page, nickname: HOST_NICKNAME });
  await page.goto('/online/new');
  await waitForView({ page, view: 'invite' });
  // The code of each game differs: its tiles and its link are hidden from the capture.
  const codeParts = [page.locator('#invite-code'), page.locator('#invite-link')];
  await expect.soft(page).toHaveScreenshot('online-invite.png', { fullPage: true, mask: codeParts });

  const code = new URL(page.url()).pathname.split('/').pop();
  const guest = await openSecondPlayer({ browser, testInfo });
  await guest.goto(`/p/${code}`);
  await waitForView({ page: guest, view: 'join' });
  await expect.soft(guest).toHaveScreenshot('online-join.png', { fullPage: true });

  await guest.locator('#nickname').fill(GUEST_NICKNAME);
  await guest.locator('#join-button').click();
  await waitForView({ page: guest, view: 'game' });
  await waitForView({ page, view: 'game' });
  await expect(page.locator('#player-yellow')).not.toHaveClass(/is-offline/);
  await expect.soft(page).toHaveScreenshot('online-game.png', { fullPage: true });
  await guest.context().close();
});

test('the online page of a game that does not exist', async ({ page }) => {
  await page.goto(`/p/${UNKNOWN_CODE}`);
  await waitForView({ page, view: 'unavailable' });
  await expect(page).toHaveScreenshot('online-unavailable.png', { fullPage: true });
});
