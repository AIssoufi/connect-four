import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import {
  describe, it, expect, beforeAll, afterAll, vi,
} from 'vitest';
import { JSDOM } from 'jsdom';
import { createTestHarness } from 'wrangler';
import Engine from './app/engine';
import { DRAW_MOVES, RED_WINS_MOVES, readMoves } from './app/testMoves';
import {
  OK_STATUS, CREATED_STATUS, BAD_REQUEST_STATUS, NOT_FOUND_STATUS, TOO_MANY_REQUESTS_STATUS,
  UPGRADE_REQUIRED_STATUS, SERVER_ERROR_STATUS,
} from './routes/constants';
import { GAME_ID_LENGTH, GAME_ID_PATTERN } from './worker/constants';

/** Building the Worker and starting its runtime take a few seconds. */
const WORKER_START_TIMEOUT_MS = 60000;
const NEW_GAME_STATUS = new Engine().getStatus();
const TEMPORARY_REDIRECT_STATUS = 307;
/** The headers that `public/_headers` sets, in the order of the values below. */
const SECURITY_HEADER_NAMES = [
  'X-Content-Type-Options', 'Strict-Transport-Security',
  'Permissions-Policy', 'Cross-Origin-Opener-Policy',
  'Referrer-Policy', 'Content-Security-Policy',
];
const NOSNIFF = 'nosniff';
/** HTTPS only for a year, for this host alone: neither `includeSubDomains` nor `preload`. */
const HSTS = 'max-age=31536000';
const REFERRER_POLICY = 'strict-origin-when-cross-origin';
const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()';
const OPENER_POLICY = 'same-origin';
/** The headers that every response carries, from the files and from the Express app alike. */
const SHARED_HEADERS = [NOSNIFF, HSTS, PERMISSIONS_POLICY, OPENER_POLICY];
/** The directives that `default-src` does not cover, which both policies end with. */
const NO_FALLBACK_DIRECTIVES = "base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
/**
 * The policy of the pages, which writes out that the live socket opens on this host alone, and so
 * does the Web Worker of the computer player.
 */
const SITE_ONLY_POLICY = `default-src 'self'; connect-src 'self'; worker-src 'self'; ${NO_FALLBACK_DIRECTIVES}`;
const API_DOCS_POLICY = "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; "
  + `style-src 'self' https://cdn.jsdelivr.net; img-src 'self' data:; ${NO_FALLBACK_DIRECTIVES}`;
/** The npm package of Swagger UI that the API docs page loads from jsDelivr. */
const SWAGGER_UI_PACKAGE = 'swagger-ui-dist';
/** The hash algorithm of the `integrity` attributes of the API docs page. */
const SRI_HASH_ALGORITHM = 'sha384';
/** The files of `SWAGGER_UI_PACKAGE` that the API docs page loads. */
const SWAGGER_UI_FILES = ['swagger-ui.css', 'swagger-ui-bundle.js'];
/** A jsDelivr URL of `swagger-ui-dist` and its hash: the version, the file and the `integrity`. */
const SWAGGER_UI_LINK_PATTERN = /swagger-ui-dist@([^/]+)\/([\w.-]+)"\s+integrity="([^"]+)"/g;
/** The exact version of `swagger-ui-dist` that `package.json` pins, which Dependabot bumps. */
const SWAGGER_UI_VERSION = JSON.parse(
  readFileSync(new URL('package.json', import.meta.url), 'utf8'),
).devDependencies[SWAGGER_UI_PACKAGE];
/** The `href` of the SVG icon that a page links to. */
const SVG_ICON_LINK_PATTERN = /<link rel="icon" type="image\/svg\+xml" href="([^"]+)">/;
/** The icon of the game page, which the API docs page shows too. */
const GAME_ICON_ROUTE = '/favicon.svg';
/**
 * The pages and the name that each gives its header, which `public/header.js` fills: every page
 * of the site, the API docs included. `public/header.test.js` checks what it fills in.
 */
const HEADER_PAGE_ROUTES = [
  { route: '/', page: 'home' },
  { route: '/local', page: 'local' },
  { route: '/computer', page: 'computer' },
  { route: '/code', page: 'code' },
  { route: '/p/K7M2QX', page: 'online' },
  { route: '/api/v1/', page: 'api' },
  { route: '/design', page: 'design' },
  { route: '/privacy', page: 'privacy' },
  { route: '/legal-notice', page: 'legal-notice' },
];
/** Every page of the site, the page of an online game included. */
const PAGE_ROUTES = ['/', '/local', '/computer', '/code', '/p/K7M2QX', '/design'];
/** The page of the API docs, which the home page links to. */
const API_DOCS_ROUTE = '/api/v1/';
/** The label of the link of the home page to the API docs. */
const API_DOCS_LINK_NAME = 'Documentation de l’API';
/** The `Accept` header that Chrome and Firefox send when they open a page. */
const BROWSER_ACCEPT = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';
/** The entries at the root of `public/`, the folder of the static assets of the Worker. */
const PUBLIC_FILES = readdirSync(new URL('public/', import.meta.url));
/** The extension of the modules of the page. */
const MODULE_EXTENSION = '.js';
/** The ending of the tests of the page modules, which `public/.assetsignore` keeps unserved. */
const TEST_FILE_SUFFIX = '.test.js';
/** The helpers of the tests of the page, which `public/.assetsignore` keeps unserved too. */
const TEST_HELPER_ROUTE = '/test-utils/fake-socket.js';
/** The files of `design/`, which only the tests read, outside the folder that the site serves. */
const DESIGN_SOURCE_FILES = readdirSync(new URL('design/', import.meta.url));
/**
 * The pages that the files of `public/` serve by themselves: the path, the title and the script
 * of each one.
 */
const SITE_PAGES = [
  {
    name: 'the home page', route: '/', title: 'Puissance 4', script: '/home.js',
  },
  {
    name: 'the game on one screen', route: '/local', title: 'Puissance 4 · Sur cet écran', script: 'main.js',
  },
  {
    name: 'the game against the computer', route: '/computer', title: 'Puissance 4 · Contre l’ordinateur', script: 'computer.js',
  },
  {
    name: 'the page that joins a game by its code', route: '/code', title: 'Puissance 4 · Rejoindre une partie', script: '/code.js',
  },
  {
    name: 'the page of the components', route: '/design', title: 'Puissance 4 · Composants', script: '/design.js',
  },
  {
    name: 'the privacy page', route: '/privacy', title: 'Puissance 4 · Confidentialité', script: '/privacy.js',
  },
  {
    name: 'the legal notice', route: '/legal-notice', title: 'Puissance 4 · Mentions légales', script: '/legal-notice.js',
  },
];
/** The paths of the page of online games, which the Worker answers with `public/play.html`. */
const PLAY_PAGE_ROUTES = ['/online/new', '/p/K7M2QX'];
/** The address of the live site, which the tags of a link preview give in full. */
const SITE_ORIGIN = 'https://connect-four.issoufi.fr';
/** The image of the link previews, which `public/` serves. */
const LINK_PREVIEW_ROUTE = '/link-preview.png';
/** The size of the image of the link previews, the one that previews show at full width. */
const LINK_PREVIEW_SIZE = { width: 1200, height: 630 };
/**
 * The pages that a link may share, and the address that their preview gives: none for the online
 * game, whose address holds the code of each game.
 */
const LINK_PREVIEW_PAGES = [
  { name: 'the home page', route: '/', url: `${SITE_ORIGIN}/` },
  { name: 'the game on one screen', route: '/local', url: `${SITE_ORIGIN}/local` },
  { name: 'the game against the computer', route: '/computer', url: `${SITE_ORIGIN}/computer` },
  { name: 'the page that joins a game by its code', route: '/code', url: `${SITE_ORIGIN}/code` },
  { name: 'the page of an online game', route: '/p/K7M2QX', url: undefined },
];
/** The 8 bytes that start every PNG file. */
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** Where a PNG file writes its width and its height: in its first chunk, `IHDR`. */
const PNG_WIDTH_OFFSET = 16;
const PNG_HEIGHT_OFFSET = 20;
/** The stylesheets of the 404 page, which the assets of `public/` must serve. */
const NOT_FOUND_PAGE_STYLESHEETS = ['/tokens.css', '/style.css', '/rules.css', '/not-found.css'];
/** The API docs page, without and with its trailing slash: links resolve against either one. */
const DOCS_PAGE_URLS = ['http://localhost/api/v1', 'http://localhost/api/v1/'];
const GAME_NOT_FOUND = { status: NOT_FOUND_STATUS, body: { code: 'game_not_found', message: 'No game has this id.' } };
const ONLINE_GAME_NOT_FOUND = { code: 'game_not_found', message: 'No online game has this code.' };
/**
 * The `limit` of `GAME_START_LIMITER` in `wrangler.jsonc`: the starts of one client network per
 * minute. The tests that send no address share the one of the harness: keep their starts below.
 */
const STARTS_PER_MINUTE = 20;
/**
 * The starts that the limit allows to one address in two windows. The local limiter counts in
 * windows aligned to the minutes of the clock, so starts sent together may straddle two windows,
 * never more.
 */
const STARTS_IN_TWO_WINDOWS = 2 * STARTS_PER_MINUTE;
/** The starts that one address sends to test the limit: at least one is refused at any second. */
const STARTS_OVER_TWO_WINDOWS = STARTS_IN_TWO_WINDOWS + 1;
const TOO_MANY_STARTS = {
  status: TOO_MANY_REQUESTS_STATUS,
  body: {
    code: 'too_many_starts',
    message: 'Too many games started from this address: try again later.',
  },
};

/**
 * Tells whether the Worker started the game that a request asked for.
 * @param {{ status: number }} response - The response to the start.
 * @returns {boolean} True for a 201 answer.
 */
const isStarted = ({ status }) => status === CREATED_STATUS;

/**
 * Tells whether the start limit refused the game that a request asked for.
 * @param {{ status: number }} response - The response to the start.
 * @returns {boolean} True for a 429 answer.
 */
const isRefused = ({ status }) => status === TOO_MANY_REQUESTS_STATUS;

/**
 * Tells whether a file of `public/` is the test of a page module.
 * @param {string} file - The name of the file.
 * @returns {boolean} True for a name that ends in `.test.js`.
 */
const isTestFile = (file) => file.endsWith(TEST_FILE_SUFFIX);

/**
 * Tells whether a file of `public/` is a module of the page.
 * @param {string} file - The name of the file.
 * @returns {boolean} True for a script that is not a test.
 */
const isPageModule = (file) => file.endsWith(MODULE_EXTENSION) && !isTestFile(file);

/**
 * Turns the name of a file of `public/` into the route that the Worker serves it at.
 * @param {string} file - The name of the file.
 * @returns {string} The name after a slash.
 */
const toRoute = (file) => `/${file}`;

/** The routes of the modules of the page, read from the folder: a new module needs no change. */
const PAGE_MODULE_ROUTES = PUBLIC_FILES.filter(isPageModule).map(toRoute);
/** The routes of the tests of the page modules, read from the folder. */
const PAGE_TEST_ROUTES = PUBLIC_FILES.filter(isTestFile).map(toRoute);

/**
 * Computes the Subresource Integrity hash of a file of the installed `swagger-ui-dist`.
 * @param {string} file - The name of the file in the package.
 * @returns {string} Its `integrity` value: the algorithm, a dash and the base64 digest.
 */
const hashSwaggerUiFile = (file) => {
  const fileUrl = new URL(`node_modules/${SWAGGER_UI_PACKAGE}/${file}`, import.meta.url);
  const digest = createHash(SRI_HASH_ALGORITHM).update(readFileSync(fileUrl)).digest('base64');

  return `${SRI_HASH_ALGORITHM}-${digest}`;
};

// Runs the Worker of `wrangler.jsonc` in the local Workers runtime, with its static assets and
// its Durable Objects, as `wrangler dev` does.
describe('the Worker', () => {
  const harness = createTestHarness({ workers: [{ configPath: './wrangler.jsonc' }] });

  /**
   * Calls the Worker and reads its JSON answer.
   * @param {object} params
   * @param {string} params.route - The path of the request.
   * @param {RequestInit} [params.init] - The method, the headers and the body.
   * @returns {Promise<{ status: number, body: object }>} The response.
   */
  const call = async ({ route, init }) => {
    const response = await harness.fetch(route, init);

    return { status: response.status, body: await response.json() };
  };

  /**
   * Starts a game through the Worker.
   * @param {object} [headers] - The headers of the request, none by default.
   * @returns {Promise<{ status: number, body: object }>} The response.
   */
  const postGame = (headers) => call({ route: '/game', init: { method: 'POST', headers } });

  const startGame = async () => (await postGame()).body;

  const play = ({ gameId, move }) => call({
    route: `/game/${gameId}/play`,
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(move),
    },
  });

  /**
   * Plays moves one after the other, in order.
   * @param {object} params
   * @param {string} params.gameId - The game to play.
   * @param {string} params.moves - The moves, written as `R1 Y2`.
   * @returns {Promise<{ status: number, body: object }>} The response to the last move.
   */
  const playMoves = ({ gameId, moves }) => readMoves(moves).reduce(
    (previous, move) => previous.then(() => play({ gameId, move })),
    Promise.resolve(),
  );

  const getStatus = (gameId) => call({ route: `/game/${gameId}/status` });

  /** The URL that the Worker listens on, for the WebSockets. */
  let workerUrl;

  /**
   * Posts a JSON body to a route of the online games, from an address of its own.
   * @param {object} params
   * @param {string} params.route - The path.
   * @param {object} [params.body] - The body, sent as JSON.
   * @param {string} params.clientIp - The address of the visitor, apart from the start tests.
   * @returns {Promise<{ status: number, body: object }>} The response.
   */
  const postOnline = ({ route, body = {}, clientIp }) => call({
    route,
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': clientIp },
      body: JSON.stringify(body),
    },
  });

  /**
   * Opens the live socket of an online game through the Worker. Its messages wait in a queue,
   * read one at a time, in the order they came.
   * @param {string} code - The code of the game.
   * @returns {Promise<object>} The client: `send`, `receive` (the next message), `close`, and
   *   `closed`, which resolves with the code and the reason of the close.
   */
  const openLiveClient = async (code) => {
    const url = new URL(`/online/${code}/live`, workerUrl);
    url.protocol = 'ws:';
    const socket = new WebSocket(url);
    const queuedMessages = [];
    const waitingReads = [];
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      const read = waitingReads.shift();
      if (read) {
        read(message);
        return;
      }

      queuedMessages.push(message);
    });
    const closed = new Promise((resolve) => {
      socket.addEventListener('close', ({ code: closeCode, reason }) => {
        resolve({ code: closeCode, reason });
      });
    });
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });

    return {
      send: (message) => socket.send(typeof message === 'string' ? message : JSON.stringify(message)),
      receive: () => (queuedMessages.length > 0
        ? Promise.resolve(queuedMessages.shift())
        : new Promise((resolve) => { waitingReads.push(resolve); })),
      close: () => socket.close(),
      closed,
    };
  };

  /**
   * Creates an online game, joins it, then opens the live socket of both players, and reads the
   * states that they bring.
   * @param {string} clientIp - The address of both players.
   * @returns {Promise<object>} The code, and the client of each seat: `red` and `yellow`.
   */
  const startOnlineGame = async (clientIp) => {
    const { body: host } = await postOnline({ route: '/online', body: { nickname: 'Ada' }, clientIp });
    const red = await openLiveClient(host.code);
    red.send({ type: 'hello', seatKey: host.seatKey });
    await red.receive();
    const { body: guest } = await postOnline({
      route: `/online/${host.code}/join`,
      body: { nickname: 'Grace' },
      clientIp,
    });
    await red.receive();
    const yellow = await openLiveClient(host.code);
    yellow.send({ type: 'hello', seatKey: guest.seatKey });
    await Promise.all([red.receive(), yellow.receive()]);

    return { code: host.code, red, yellow };
  };

  /**
   * Plays moves through the live sockets, each by the client of its seat, and checks that both
   * players get the same game after each one.
   * @param {object} params
   * @param {Record<string, object>} params.clients - The client of each seat.
   * @param {string} params.moves - The moves, written as `R1 Y2`.
   * @returns {Promise<object>} The last state that the yellow player got.
   */
  const playLiveMoves = ({ clients, moves }) => readMoves(moves).reduce(
    (previous, { playerId, column }) => previous.then(async () => {
      clients[playerId].send({ type: 'play', column });
      const [redState, yellowState] = await Promise.all([
        clients.red.receive(),
        clients.yellow.receive(),
      ]);
      expect(redState.game).toEqual(yellowState.game);

      return yellowState;
    }),
    Promise.resolve(),
  );

  beforeAll(async () => {
    ({ url: workerUrl } = await harness.listen());
  }, WORKER_START_TIMEOUT_MS);

  afterAll(() => harness.close());

  it.each(SITE_PAGES)('serves $name at $route, with its title and its script', async ({
    route, title, script,
  }) => {
    const response = await harness.fetch(route);
    const page = await response.text();

    expect(response.status).toBe(OK_STATUS);
    expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(page).toContain(`<title>${title}</title>`);
    expect(page).toContain(`<script type="module" src="${script}"></script>`);
  });

  it.each(HEADER_PAGE_ROUTES)('gives $route the common header of $page', async ({ route, page }) => {
    const response = await harness.fetch(route);
    const { document } = new JSDOM(await response.text()).window;
    const headers = Array.from(document.querySelectorAll('header'));
    const headerScript = await harness.fetch('/header.js');

    expect(headers.map(({ dataset }) => dataset.headerPage)).toEqual([page]);
    expect(headers[0].className).toBe('site-header');
    expect(headerScript.status).toBe(OK_STATUS);
  });

  it('links the home page to the API docs, which it serves', async () => {
    const response = await harness.fetch('/');
    const { document } = new JSDOM(await response.text()).window;
    const links = Array.from(document.querySelectorAll(`a[href="${API_DOCS_ROUTE}"]`));
    const docs = await harness.fetch(API_DOCS_ROUTE);

    expect(links).toHaveLength(1);
    expect(links[0].textContent.replace(/\s+/g, ' ').trim()).toBe(API_DOCS_LINK_NAME);
    expect(docs.status).toBe(OK_STATUS);
  });

  it.each(PAGE_ROUTES)('says on %s, with JavaScript off, that the game needs it', async (route) => {
    const response = await harness.fetch(route);
    const { document } = new JSDOM(await response.text()).window;
    const noscriptElems = document.querySelectorAll('noscript');

    expect(noscriptElems).toHaveLength(1);
    expect(noscriptElems[0].textContent).toContain('Puissance 4 a besoin de JavaScript');
  });

  it('keeps the page of the components out of search engines and out of the links of the pages', async () => {
    const design = await harness.fetch('/design');
    const { document } = new JSDOM(await design.text()).window;
    const otherRoutes = PAGE_ROUTES.filter((route) => route !== '/design');
    const otherPages = await Promise.all(otherRoutes.map(async (route) => (
      (await harness.fetch(route)).text()
    )));

    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    otherPages.forEach((page) => {
      expect(page).not.toMatch(/href="\/?design/);
    });
  });

  it('serves the page of online games at /play, where the page of the components reads it', async () => {
    const response = await harness.fetch('/play');

    expect(response.status).toBe(OK_STATUS);
    expect(await response.text()).toContain('<script type="module" src="/play.js"></script>');
  });

  it('serves the favicon that each page links to', async () => {
    // Read each body at once: a garbage collection cancels one that waits for the others.
    const iconRoutes = await Promise.all(SITE_PAGES.map(async ({ route }) => {
      const response = await harness.fetch(route);
      const [, iconHref] = (await response.text()).match(SVG_ICON_LINK_PATTERN) ?? [];
      return new URL(iconHref, `http://localhost${route}`).pathname;
    }));
    const favicon = await harness.fetch(GAME_ICON_ROUTE);

    expect(iconRoutes).toEqual(SITE_PAGES.map(() => GAME_ICON_ROUTE));
    expect(favicon.status).toBe(OK_STATUS);
    expect(favicon.headers.get('Content-Type')).toContain('image/svg+xml');
  });

  it.each(LINK_PREVIEW_PAGES)('gives $name a description and the tags of a link preview', async ({
    route, url,
  }) => {
    const response = await harness.fetch(route);
    const { document } = new JSDOM(await response.text()).window;
    const readMeta = (selector) => document
      .querySelector(`meta[${selector}]`)?.getAttribute('content');
    const description = readMeta('name="description"');

    expect(description).toContain('Puissance 4');
    expect(readMeta('property="og:description"')).toBe(description);
    expect(readMeta('property="og:title"')).toBe(document.title);
    expect(readMeta('property="og:type"')).toBe('website');
    expect(readMeta('property="og:url"')).toBe(url);
    expect(readMeta('property="og:image"')).toBe(`${SITE_ORIGIN}${LINK_PREVIEW_ROUTE}`);
    expect(readMeta('property="og:image:width"')).toBe(String(LINK_PREVIEW_SIZE.width));
    expect(readMeta('property="og:image:height"')).toBe(String(LINK_PREVIEW_SIZE.height));
    expect(readMeta('property="og:image:alt"')).toContain('Puissance 4');
    expect(readMeta('name="twitter:card"')).toBe('summary_large_image');
    expect(document.querySelector('meta[http-equiv="X-UA-Compatible"]')).toBeNull();
  });

  it('serves the image of the link previews as a PNG of 1200 x 630', async () => {
    const response = await harness.fetch(LINK_PREVIEW_ROUTE);
    const bytes = Buffer.from(await response.arrayBuffer());

    expect(response.status).toBe(OK_STATUS);
    expect(response.headers.get('Content-Type')).toBe('image/png');
    expect(bytes.subarray(0, PNG_SIGNATURE.length)).toEqual(PNG_SIGNATURE);
    expect({
      width: bytes.readUInt32BE(PNG_WIDTH_OFFSET),
      height: bytes.readUInt32BE(PNG_HEIGHT_OFFSET),
    }).toEqual(LINK_PREVIEW_SIZE);
  });

  it('serves the modules of the page, but not their tests', async () => {
    const routes = [...PAGE_MODULE_ROUTES, ...PAGE_TEST_ROUTES, TEST_HELPER_ROUTE];
    const statuses = await Promise.all(routes.map(async (route) => {
      const response = await harness.fetch(route);

      await response.body.cancel();
      return [route, response.status];
    }));

    // Guards against an empty folder read, which would make the check below pass vacuously.
    expect(PAGE_MODULE_ROUTES).toEqual(expect.arrayContaining([
      '/main.js', '/play.js', '/home.js', '/code.js',
    ]));
    expect(PAGE_TEST_ROUTES).toEqual(expect.arrayContaining(['/utils.test.js', '/board.test.js']));
    // Keyed by route, so that a failure names the file that the Worker serves wrongly.
    expect(Object.fromEntries(statuses)).toEqual(Object.fromEntries([
      ...PAGE_MODULE_ROUTES.map((route) => [route, OK_STATUS]),
      ...PAGE_TEST_ROUTES.map((route) => [route, NOT_FOUND_STATUS]),
      [TEST_HELPER_ROUTE, NOT_FOUND_STATUS],
    ]));
  });

  it('serves no file of design/, which only the tests read', async () => {
    const routes = DESIGN_SOURCE_FILES.flatMap((file) => [`/design/${file}`, toRoute(file)]);
    const statuses = await Promise.all(routes.map(async (route) => {
      const response = await harness.fetch(route);

      await response.body.cancel();
      return [route, response.status];
    }));

    expect(DESIGN_SOURCE_FILES).toEqual(expect.arrayContaining(['tokens.json', 'words-to-avoid.js']));
    expect(Object.fromEntries(statuses))
      .toEqual(Object.fromEntries(routes.map((route) => [route, NOT_FOUND_STATUS])));
  });

  it('serves the page of online games at /online/new and /p/{code}, with the headers of the files', async () => {
    // Each body is read at once too, for the same reason as those of the favicon test above.
    const answers = await Promise.all(PLAY_PAGE_ROUTES.map(async (route) => {
      const response = await harness.fetch(route);
      return { response, page: await response.text() };
    }));

    answers.forEach(({ response, page }) => {
      expect(response.status).toBe(OK_STATUS);
      expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
      expect(SECURITY_HEADER_NAMES.map((name) => response.headers.get(name)))
        .toEqual([...SHARED_HEADERS, REFERRER_POLICY, SITE_ONLY_POLICY]);
      expect(page).toContain('<script type="module" src="/play.js"></script>');
    });
  });

  it('answers HEAD for the page of a game, and leaves the other methods to the API', async () => {
    const head = await harness.fetch('/p/K7M2QX', { method: 'HEAD' });
    const post = await harness.fetch('/online/new', { method: 'POST' });

    expect(head.status).toBe(OK_STATUS);
    expect(post.status).not.toBe(OK_STATUS);
    expect(post.headers.get('Content-Type')).toContain('application/json');
    await post.body.cancel();
  });

  it('serves the docs of the API at /api/v1', async () => {
    const redirect = await harness.fetch('/api/v1', { redirect: 'manual' });
    const docs = await harness.fetch('/api/v1/');
    const spec = await harness.fetch('/api/v1/openapi.yaml');

    expect(redirect.status).toBe(TEMPORARY_REDIRECT_STATUS);
    expect(redirect.headers.get('Location')).toBe('/api/v1/');
    expect(await docs.text()).toContain('swagger-initializer.js');
    expect(await spec.text()).toMatch(/^openapi: 3\.1\.0$/m);
  });

  it('shows the icon of the game on the API docs page, with or without the trailing slash', async () => {
    const docs = await (await harness.fetch('/api/v1/')).text();
    const [, iconHref] = docs.match(SVG_ICON_LINK_PATTERN) ?? [];
    const iconRoutes = DOCS_PAGE_URLS.map((pageUrl) => new URL(iconHref, pageUrl).pathname);
    const icon = await harness.fetch(GAME_ICON_ROUTE);

    expect(iconRoutes).toEqual(DOCS_PAGE_URLS.map(() => GAME_ICON_ROUTE));
    // "serves the favicon that the page links to" checks its status and type: here, its content.
    expect(await icon.text())
      .toEqual(readFileSync(new URL(`public${GAME_ICON_ROUTE}`, import.meta.url), 'utf8'));
  });

  it('loads in the API docs the Swagger UI of `package.json`, with the hashes of its files', async () => {
    const docs = await (await harness.fetch('/api/v1/')).text();

    const links = [...docs.matchAll(SWAGGER_UI_LINK_PATTERN)].map(
      ([, version, file, integrity]) => ({ version, file, integrity }),
    );

    expect(links).toEqual(SWAGGER_UI_FILES.map((file) => ({
      version: SWAGGER_UI_VERSION,
      file,
      integrity: hashSwaggerUiFile(file),
    })));
  });

  it('sends the security headers of `public/_headers` with the files, and nosniff, HSTS, Permissions-Policy and Cross-Origin-Opener-Policy with the API', async () => {
    const [page, script, docs, game] = await Promise.all(
      ['/', '/main.js', '/api/v1/', '/game/unknown/status'].map((route) => harness.fetch(route)),
    );
    const readSecurityHeaders = (response) => SECURITY_HEADER_NAMES.map(
      (name) => response.headers.get(name),
    );

    expect(readSecurityHeaders(page)).toEqual(
      [...SHARED_HEADERS, REFERRER_POLICY, SITE_ONLY_POLICY],
    );
    expect(readSecurityHeaders(script)).toEqual(
      [...SHARED_HEADERS, REFERRER_POLICY, SITE_ONLY_POLICY],
    );
    // Its own rule replaces the policy of the whole site, instead of joining it with a comma.
    expect(readSecurityHeaders(docs)).toEqual(
      [...SHARED_HEADERS, REFERRER_POLICY, API_DOCS_POLICY],
    );
    // The Express app sends the shared headers itself, but none of the policies of the files.
    expect(readSecurityHeaders(game)).toEqual(
      [...SHARED_HEADERS, null, null],
    );
    await Promise.all([page, script, docs, game].map((response) => response.body.cancel()));
  });

  it('starts a game in a Durable Object', async () => {
    const { status, body } = await postGame();

    expect(status).toBe(CREATED_STATUS);
    expect(body).toEqual({ id: expect.stringMatching(GAME_ID_PATTERN), ...NEW_GAME_STATUS });
    expect(await getStatus(body.id)).toEqual({ status: OK_STATUS, body });
  });

  it('plays a game until a player wins', async () => {
    const { id } = await startGame();

    const lastMove = await playMoves({ gameId: id, moves: RED_WINS_MOVES });

    expect(lastMove).toMatchObject({ status: OK_STATUS, body: { winner: 'red', state: 'won' } });
    expect(await play({ gameId: id, move: { playerId: 'yellow', column: 3 } }))
      .toEqual({ status: BAD_REQUEST_STATUS, body: { code: 'game_over', message: 'The game is over!' } });
  });

  it('plays a game until a draw', async () => {
    const { id } = await startGame();

    const lastMove = await playMoves({ gameId: id, moves: DRAW_MOVES });

    expect(lastMove).toMatchObject({
      status: OK_STATUS,
      body: { winner: 'no winner', state: 'draw', tokens: { red: 0, yellow: 0 } },
    });
  });

  it('keeps the games of two visitors apart, and starts a new one at any time', async () => {
    const first = await startGame();
    await play({ gameId: first.id, move: { playerId: 'red', column: 4 } });

    const second = await startGame();

    expect(second.id).not.toBe(first.id);
    expect((await getStatus(second.id)).body).toEqual(second);
    expect((await getStatus(first.id)).body.lastPlayerWhoPlayed).toBe('red');
  });

  it('keeps the moves of a game once its Durable Object is evicted', async () => {
    const { id } = await startGame();
    const { body: statusBefore } = await playMoves({ gameId: id, moves: 'R4 Y4 R3' });

    await harness.getWorker().evictDurableObject('Game', { id });

    expect((await getStatus(id)).body).toEqual(statusBefore);
  });

  it('answers 404 for a game once its Durable Object deleted it', async () => {
    const { id } = await startGame();
    await play({ gameId: id, move: { playerId: 'red', column: 4 } });
    const env = await harness.getWorker().getEnv();

    // The alarm that `StoredGame` schedules runs `deleteGame()`, which RPC can call.
    await env.GAMES.get(env.GAMES.idFromString(id)).deleteGame();

    expect(await getStatus(id)).toEqual(GAME_NOT_FOUND);
    expect(await play({ gameId: id, move: { playerId: 'yellow', column: 4 } }))
      .toEqual(GAME_NOT_FOUND);
  });

  it('refuses with 429 the starts of one client network over the limit, and only of it', async () => {
    const limitedHeaders = { 'CF-Connecting-IP': '203.0.113.7' };

    const starts = await Promise.all(
      Array.from({ length: STARTS_OVER_TWO_WINDOWS }, () => postGame(limitedHeaders)),
    );
    const otherStart = await postGame({ 'CF-Connecting-IP': '203.0.113.8' });

    const startedCount = starts.filter(isStarted).length;
    // One of the two windows gets more starts than the limit, so it allows exactly the limit.
    expect(startedCount).toBeGreaterThanOrEqual(STARTS_PER_MINUTE);
    expect(startedCount).toBeLessThanOrEqual(STARTS_IN_TWO_WINDOWS);
    expect(starts.filter(isRefused))
      .toEqual(Array(STARTS_OVER_TWO_WINDOWS - startedCount).fill(TOO_MANY_STARTS));
    expect(otherStart.status).toBe(CREATED_STATUS);
  });

  it('refuses an invalid move without playing it', async () => {
    const { id } = await startGame();

    const response = await play({ gameId: id, move: { playerId: 'red', column: 8 } });

    expect(response).toEqual({
      status: BAD_REQUEST_STATUS,
      body: { code: 'invalid_column', message: 'The column must be an integer between 1 and 7.' },
    });
    expect((await getStatus(id)).body).toEqual({ id, ...NEW_GAME_STATUS });
  });

  it.each([
    ['an id that no game has', 'f'.repeat(GAME_ID_LENGTH)],
    ['a malformed id', 'not-a-game-id'],
  ])('answers 404 for %s', async (_case, gameId) => {
    expect(await getStatus(gameId)).toEqual(GAME_NOT_FOUND);
    expect(await play({ gameId, move: { playerId: 'red', column: 1 } })).toEqual(GAME_NOT_FOUND);
  });

  it('answers 404 in JSON for a route that does not exist', async () => {
    expect(await call({ route: '/game/status' })).toEqual({
      status: NOT_FOUND_STATUS,
      body: { code: 'route_not_found', message: 'This route does not exist.' },
    });
  });

  it('answers 404 with the page, whose stylesheets it serves, to a browser', async () => {
    const response = await harness.fetch('/about', { headers: { Accept: BROWSER_ACCEPT } });
    const page = await response.text();
    const stylesheets = await Promise.all(
      NOT_FOUND_PAGE_STYLESHEETS.map((route) => harness.fetch(route)),
    );

    expect(response.status).toBe(NOT_FOUND_STATUS);
    expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(page).toContain('<h1 class="not-found-title">Page introuvable</h1>');
    expect(page).toContain('<a class="button button-primary not-found-button" href="/">Retour à l’accueil</a>');
    expect(page).toContain('<header class="site-header" data-header-page="not-found"></header>');
    NOT_FOUND_PAGE_STYLESHEETS.forEach((route) => expect(page).toContain(`href="${route}"`));
    stylesheets.forEach(({ status }) => expect(status).toBe(OK_STATUS));
    expect((await harness.fetch('/not-found.js')).status).toBe(OK_STATUS);
  });

  describe('online games', () => {
    it('lets two players on two live sockets play until one wins', async () => {
      const clientIp = '198.51.100.1';
      const { body: host } = await postOnline({ route: '/online', body: { nickname: 'Ada' }, clientIp });
      const red = await openLiveClient(host.code);
      red.send({ type: 'hello', seatKey: host.seatKey });

      expect(await red.receive()).toMatchObject({
        type: 'state',
        you: 'red',
        players: { red: { nickname: 'Ada', online: true }, yellow: null },
      });

      const { status, body: guest } = await postOnline({
        route: `/online/${host.code.toLowerCase()}/join`,
        body: { nickname: 'Grace' },
        clientIp,
      });

      expect(status).toBe(OK_STATUS);
      expect(await red.receive()).toMatchObject({
        players: { yellow: { nickname: 'Grace', online: false } },
      });

      const yellow = await openLiveClient(host.code);
      yellow.send({ type: 'hello', seatKey: guest.seatKey });

      expect(await yellow.receive()).toMatchObject({ you: 'yellow', game: { ...NEW_GAME_STATUS } });
      expect(await red.receive()).toMatchObject({ players: { yellow: { online: true } } });

      red.send({ type: 'aim', column: 4 });
      yellow.send({ type: 'play', column: 1 });

      expect(await yellow.receive()).toEqual({ type: 'aim', seat: 'red', column: 4 });
      expect(await yellow.receive()).toEqual({ type: 'error', code: 'not_your_turn' });

      const lastState = await playLiveMoves({ clients: { red, yellow }, moves: RED_WINS_MOVES });

      expect(lastState).toMatchObject({
        type: 'state',
        you: 'yellow',
        game: { state: 'won', winner: 'red', endReason: 'alignment' },
        score: { red: 1, yellow: 0 },
        round: 1,
      });
      expect((await call({ route: `/online/${host.code}` })).body.state).toBe('won');
      red.close();
      yellow.close();
    });

    it('keeps the seats of the live sockets while their Durable Object hibernates', async () => {
      const { code, red, yellow } = await startOnlineGame('198.51.100.2');
      await playLiveMoves({ clients: { red, yellow }, moves: 'R4 Y4' });

      await harness.getWorker().evictDurableObject('OnlineGame', {
        name: code,
        webSockets: 'hibernate',
      });
      const lastState = await playLiveMoves({ clients: { red, yellow }, moves: 'R3' });

      expect(lastState.game.lastPlayerWhoPlayed).toBe('red');
      expect(lastState.game.tokens).toEqual({ red: 19, yellow: 20 });
      red.close();
      yellow.close();
    });

    it('plays a rematch on the same code, colors swapped, while its Durable Object hibernates', async () => {
      const { code, red, yellow } = await startOnlineGame('198.51.100.7');
      await playLiveMoves({ clients: { red, yellow }, moves: RED_WINS_MOVES });

      red.send({ type: 'rematch', action: 'offer' });

      const offer = { type: 'rematch', status: 'offered', by: 'red' };
      expect(await red.receive()).toEqual(offer);
      expect(await yellow.receive()).toEqual(offer);

      await harness.getWorker().evictDurableObject('OnlineGame', {
        name: code,
        webSockets: 'hibernate',
      });
      yellow.send({ type: 'rematch', action: 'accept' });

      expect(await red.receive()).toMatchObject({
        type: 'state',
        you: 'yellow',
        round: 2,
        score: { red: 0, yellow: 1 },
        players: { red: { nickname: 'Grace' }, yellow: { nickname: 'Ada' } },
        game: { ...NEW_GAME_STATUS },
      });
      expect(await yellow.receive()).toMatchObject({ you: 'red', round: 2 });

      const lastState = await playLiveMoves({ clients: { red: yellow, yellow: red }, moves: 'R4' });

      expect(lastState).toMatchObject({ you: 'yellow', game: { lastPlayerWhoPlayed: 'red' } });
      red.close();
      yellow.close();
    });

    it('ends an online game when a player quits, which the other one wins by forfeit', async () => {
      const { code, red, yellow } = await startOnlineGame('198.51.100.8');
      await playLiveMoves({ clients: { red, yellow }, moves: 'R4 Y4' });

      red.send({ type: 'quit' });

      expect(await red.closed).toEqual({ code: 4001, reason: 'seat_quit' });
      expect(await yellow.receive()).toMatchObject({
        type: 'state',
        you: 'yellow',
        game: {
          state: 'won', winner: 'yellow', endReason: 'forfeit', winningCells: [],
        },
        players: { red: { nickname: 'Ada', online: false }, yellow: { online: true } },
        score: { red: 0, yellow: 1 },
      });

      const summary = await harness.fetch(`/online/${code}`);

      expect(await summary.json()).toMatchObject({ state: 'won' });
      yellow.close();
    });

    it('deletes an online game that its host cancels before the guest joins', async () => {
      const clientIp = '198.51.100.9';
      const { body: host } = await postOnline({ route: '/online', body: { nickname: 'Ada' }, clientIp });
      const visitor = await openLiveClient(host.code);
      visitor.send({ type: 'hello', seatKey: 'A'.repeat(43) });
      visitor.send({ type: 'quit' });

      expect((await visitor.closed).code).toBe(4001);
      expect((await call({ route: `/online/${host.code}` })).status).toBe(OK_STATUS);

      const red = await openLiveClient(host.code);
      const redTab = await openLiveClient(host.code);
      red.send({ type: 'hello', seatKey: host.seatKey });
      await red.receive();
      redTab.send({ type: 'hello', seatKey: host.seatKey });
      await redTab.receive();

      red.send({ type: 'quit' });

      const deleted = { code: 4004, reason: 'game_not_found' };
      const notFound = { status: NOT_FOUND_STATUS, body: ONLINE_GAME_NOT_FOUND };
      expect(await red.closed).toEqual(deleted);
      expect(await redTab.closed).toEqual(deleted);
      expect(await call({ route: `/online/${host.code}` })).toEqual(notFound);
      expect(await postOnline({
        route: `/online/${host.code}/join`, body: { nickname: 'Grace' }, clientIp,
      })).toEqual(notFound);
    });

    it('never deletes a game that a guest joined, when its host cancels at the same time', async () => {
      const clientIp = '198.51.100.10';
      const { body: host } = await postOnline({ route: '/online', body: { nickname: 'Ada' }, clientIp });
      const red = await openLiveClient(host.code);
      red.send({ type: 'hello', seatKey: host.seatKey });
      await red.receive();

      const joining = postOnline({
        route: `/online/${host.code}/join`, body: { nickname: 'Grace' }, clientIp,
      });
      red.send({ type: 'quit' });
      const join = await joining;
      const redClose = await red.closed;
      const summary = await call({ route: `/online/${host.code}` });

      // Either order is right, as long as the join and the game agree.
      const hasJoined = join.status === OK_STATUS;
      expect(redClose.code).toBe(hasJoined ? 4001 : 4004);
      expect(join.status).toBe(hasJoined ? OK_STATUS : NOT_FOUND_STATUS);
      expect(summary.status).toBe(join.status);
      expect(summary.body.state).toBe(hasJoined ? 'won' : undefined);
    });

    it('answers the pings itself, and shows the host that the guest left', async () => {
      const { red, yellow } = await startOnlineGame('198.51.100.3');

      red.send('{"type":"ping"}');

      expect(await red.receive()).toEqual({ type: 'pong' });

      yellow.close();

      expect(await red.receive()).toMatchObject({
        players: { red: { online: true }, yellow: { nickname: 'Grace', online: false } },
      });
      red.close();
    });

    it('closes a live socket without the key of a seat, or whose first message is no hello', async () => {
      const { body: host } = await postOnline({ route: '/online', clientIp: '198.51.100.4' });
      const withWrongKey = await openLiveClient(host.code);
      const withoutHello = await openLiveClient(host.code);

      withWrongKey.send({ type: 'hello', seatKey: 'A'.repeat(43) });
      withoutHello.send({ type: 'play', column: 4 });

      expect(await withWrongKey.closed).toEqual({ code: 4001, reason: 'seat_key_invalid' });
      expect(await withoutHello.closed).toEqual({ code: 4001, reason: 'hello_required' });
    });

    it('closes the live sockets of an online game once its Durable Object deleted it', async () => {
      const { code, red, yellow } = await startOnlineGame('198.51.100.5');
      const env = await harness.getWorker().getEnv();

      // The alarm that `StoredOnlineGame` schedules runs `deleteGame()`, which RPC can call.
      await env.ONLINE_GAMES.get(env.ONLINE_GAMES.idFromName(code)).deleteGame();

      const deleted = { code: 4004, reason: 'game_not_found' };
      expect(await red.closed).toEqual(deleted);
      expect(await yellow.closed).toEqual(deleted);
      expect(await call({ route: `/online/${code}` })).toEqual({
        status: NOT_FOUND_STATUS,
        body: ONLINE_GAME_NOT_FOUND,
      });
    });

    it('logs the message and the stack of an unexpected error, without the code of the game', async () => {
      const code = 'K7M2QX';
      const env = await harness.getWorker().getEnv();
      // JSON cannot hold a BigInt, so the route that describes this game fails.
      await env.ONLINE_GAMES.get(env.ONLINE_GAMES.idFromName(code)).create({ code, nickname: 1n });
      harness.clearLogs();

      const answer = await call({ route: `/online/${code}` });

      expect(answer).toEqual({ status: SERVER_ERROR_STATUS, body: { message: 'Server error.' } });
      await vi.waitFor(() => expect(harness.getLogs()).not.toEqual([]));
      const logs = JSON.stringify(harness.getLogs());
      expect(logs).toContain('TypeError');
      expect(logs).toContain('BigInt');
      expect(logs).toContain('stack');
      expect(logs).not.toContain(code);
    });

    it('answers 404 to an upgrade for a code that no game has, and 426 to a GET without one', async () => {
      const { body: host } = await postOnline({ route: '/online', clientIp: '198.51.100.6' });

      const upgrade = await harness.fetch('/online/ZZZZZZ/live', { headers: { Upgrade: 'websocket' } });
      const plainGet = await call({ route: `/online/${host.code}/live` });

      expect(upgrade.status).toBe(NOT_FOUND_STATUS);
      expect(await upgrade.json()).toEqual(ONLINE_GAME_NOT_FOUND);
      expect(plainGet).toEqual({
        status: UPGRADE_REQUIRED_STATUS,
        body: {
          code: 'upgrade_required',
          message: 'This route opens a WebSocket: send Upgrade: websocket.',
        },
      });
    });
  });
});
