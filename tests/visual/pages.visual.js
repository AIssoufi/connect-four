const { test, expect } = require('@playwright/test');

/**
 * Captures each page of the site at the width of its project, 1440 or 390 px, once what it
 * requests has arrived and its fonts are loaded, and compares it with its approved capture of
 * `tests/visual/captures/`. Motion is off: `playwright.config.js` asks for reduced motion and
 * stops the animations.
 */

/** Where a page keeps the nickname of its player, which the online pages show. */
const NICKNAME_KEY = 'connect-four:nickname';

/** The nicknames of the two players of the online pages, those of the screens. */
const HOST_NICKNAME = 'Issoufi';
const GUEST_NICKNAME = 'Karim';

/** The link of an invitation without its code, as the page shows it on the site. */
const SITE_LINK_START = 'connect-four.issoufi.fr/p/';

/** A code that no game has, in the alphabet and length of the codes: no game answers it. */
const UNKNOWN_CODE = 'ZZZZZZ';

/** What the browser may round off a position, in pixels: far less than a character. */
const SUBPIXEL_PX = 0.5;

/** How long a page may take to be ready, in milliseconds: the online pages wait for the Worker. */
const READY_TIMEOUT_MS = 15_000;

/**
 * What a page that starts a game shows once the server answered: the cells of the board and the
 * name of each player, all empty in its HTML.
 */
const STARTED_GAME_SELECTOR = [
  '#game',
  ':has(#board [role="cell"])',
  ':has(#player-red .player-name:not(:empty))',
  ':has(#player-yellow .player-name:not(:empty))',
].join('');

/** The types that Playwright gives to the requests that a script sends for the data of its page. */
const DATA_REQUEST_TYPES = ['fetch', 'xhr'];

/**
 * The pages that load on their own, by the name of their capture, with what each shows once it
 * is ready besides its fonts: a page that requests its data needs a `readySelector`, which
 * matches nothing until they arrive.
 */
const PAGES = [
  { name: 'home', route: '/' },
  { name: 'local', route: '/local', readySelector: STARTED_GAME_SELECTOR },
  { name: 'computer', route: '/computer', readySelector: STARTED_GAME_SELECTOR },
  { name: 'code', route: '/code' },
  { name: 'design', route: '/design', readySelector: 'main:not([aria-busy])' },
  { name: 'api', route: '/api/v1/', readySelector: '#swagger-ui .opblock' },
  { name: 'not-found', route: '/no-such-page' },
  { name: 'privacy', route: '/privacy' },
  { name: 'legal-notice', route: '/legal-notice' },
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
 * Tells whether a page sent a request for its data, rather than for one of its files.
 * @param {import('@playwright/test').Request} request - A request of the page.
 * @returns {boolean} Whether a script of the page waits for the answer.
 */
const isDataRequest = (request) => DATA_REQUEST_TYPES.includes(request.resourceType());

/**
 * Leaves the requests that a page sends for its data without an answer, as a server too slow
 * does. Its files still load.
 * @param {import('@playwright/test').Page} page - The page, before it loads.
 * @returns {Promise<void>} Resolves once the requests to come are held.
 */
const holdDataRequests = (page) => page.route('**/*', (requestRoute) => (
  isDataRequest(requestRoute.request()) ? undefined : requestRoute.continue()
));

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

/**
 * Finds where the last characters of the link of an invitation are drawn, and the box that cuts
 * what goes past it. Runs in the page.
 * @param {HTMLElement} linkElem - The element whose only child is the text of the link.
 * @param {number} codeLength - How many characters the code at the end of the link has.
 * @returns {{ code: { left: number, right: number }, box: { left: number, right: number } }} The
 *   sides of the code and of the box, in pixels.
 */
const measureCode = (linkElem, codeLength) => {
  const textNode = linkElem.firstChild;
  const range = linkElem.ownerDocument.createRange();
  range.setStart(textNode, textNode.length - codeLength);
  range.setEnd(textNode, textNode.length);
  const getSides = ({ left, right }) => ({ left, right });
  return {
    code: getSides(range.getBoundingClientRect()),
    box: getSides(linkElem.getBoundingClientRect()),
  };
};

PAGES.forEach(({ name, route, readySelector }) => {
  test(`the page ${name}`, async ({ page }) => {
    await page.goto(route);
    await waitUntilReady({ page, readySelector });
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
  });
});

PAGES.filter(({ readySelector }) => readySelector).forEach(({ name, route, readySelector }) => {
  test(`the page ${name} is not ready before its data arrive`, async ({ page }) => {
    await holdDataRequests(page);
    await Promise.all([page.waitForRequest(isDataRequest), page.goto(route)]);
    await expect(page.locator(readySelector)).toHaveCount(0);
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

test('the link of the invite shows the whole code, and gives the whole link', async ({ page }) => {
  await page.goto('/online/new');
  await waitForView({ page, view: 'invite' });
  // The address of the site is longer than the one of the local Worker, which fits in the box.
  const code = new URL(page.url()).pathname.split('/').pop();
  const siteLink = `${SITE_LINK_START}${code}`;
  const linkElem = page.locator('#invite-link');
  await linkElem.evaluate((elem, text) => elem.replaceChildren(text), siteLink);

  const sides = await linkElem.evaluate(measureCode, code.length);
  expect(sides.code.left).toBeGreaterThanOrEqual(sides.box.left);
  expect(sides.code.right).toBeLessThanOrEqual(sides.box.right + SUBPIXEL_PX);
  const pageWidth = await page.evaluate('document.documentElement.scrollWidth');
  expect(pageWidth).toBeLessThanOrEqual(page.viewportSize().width);

  await linkElem.click();
  expect(await page.evaluate('getSelection().toString()')).toBe(siteLink);
});

test('the online page of a game that does not exist', async ({ page }) => {
  await page.goto(`/p/${UNKNOWN_CODE}`);
  await waitForView({ page, view: 'unavailable' });
  await expect(page).toHaveScreenshot('online-unavailable.png', { fullPage: true });
});
