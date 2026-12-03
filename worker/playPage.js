/**
 * The paths of the page of online games, which reads them itself: `/online/new`, which creates a
 * game, and `/p/` with the code of a game.
 */
const PLAY_PAGE_PATH_PATTERN = /^\/(?:online\/new|p\/[^/]+)$/;

/** The path at which Workers Static Assets serves `public/play.html`. */
const PLAY_PAGE_ASSET_PATH = '/play';

/** The methods that read a page. */
const PAGE_METHODS = ['GET', 'HEAD'];

/**
 * Tells whether a request asks for the page of online games, which no file serves at its path:
 * `/online/new`, or the code of a game, such as `/p/K7M2QX`.
 * @param {Request} request - The request that reached the Worker.
 * @returns {boolean} `true` for a `GET` or a `HEAD` of `/online/new` or of `/p/{code}`, whatever
 *   the code: the page tells the player when no game has it.
 * @example isPlayPageRequest(new Request('https://x/p/K7M2QX')) // true
 */
const isPlayPageRequest = (request) => {
  const isPageMethod = PAGE_METHODS.includes(request.method);

  return isPageMethod && PLAY_PAGE_PATH_PATTERN.test(new URL(request.url).pathname);
};

/**
 * Answers the page of online games with `public/play.html`, from the static assets, with the
 * headers of `public/_headers`.
 * @param {object} params
 * @param {Request} params.request - The request of `/online/new` or of `/p/{code}`.
 * @param {{ fetch: (request: Request) => Promise<Response> }} params.assets - The `ASSETS`
 *   binding of the Worker.
 * @returns {Promise<Response>} The page.
 */
const servePlayPage = ({ request, assets }) => assets.fetch(new Request(
  new URL(PLAY_PAGE_ASSET_PATH, request.url),
  { method: request.method, headers: request.headers },
));

module.exports = { isPlayPageRequest, servePlayPage, PLAY_PAGE_ASSET_PATH };
