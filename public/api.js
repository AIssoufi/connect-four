import {
  CONNECTION_ERROR_MESSAGE, ERROR_MESSAGES_BY_CODE, ERROR_MESSAGES_BY_STATUS,
  FIRST_SERVER_ERROR_STATUS, GAME_ROUTE, REQUEST_TIMEOUT_MS, SERVER_ERROR_MESSAGE,
  STALE_REFUSAL_CODES,
} from './constants.js';
import { hasOwnKey, isGameStatus } from './utils.js';

/**
 * Reads the error code of the body of an error response.
 * @param {unknown} body - The body, as JSON parsed it, or `undefined` when it is missing or not
 *   JSON.
 * @returns {string|null} The code, when the page has a message for it, `null` otherwise.
 * @example getErrorCode({ code: 'column_full', message: 'The column 1 is full!' }) // 'column_full'
 */
export const getErrorCode = (body) => {
  const code = body?.code;
  const isKnownCode = typeof code === 'string'
    && hasOwnKey({ table: ERROR_MESSAGES_BY_CODE, key: code });
  return isKnownCode ? code : null;
};

/**
 * Explains an error response of the API: by the code of its body, or by its status when the code
 * is missing or unknown.
 * @param {object} params
 * @param {number} params.status - The HTTP status of the response.
 * @param {unknown} [params.body] - The body, as JSON parsed it, or `undefined` when it is missing
 *   or not JSON.
 * @returns {string} The message of the code, else of the status, else the server error message.
 * @example getErrorMessage({ status: 400, body: { code: 'not_your_turn' } })
 * // 'Ce n’est pas le tour de ce joueur.'
 */
export const getErrorMessage = ({ status, body }) => {
  const code = getErrorCode(body);
  if (code) {
    return ERROR_MESSAGES_BY_CODE[code];
  }

  const isExplainedStatus = hasOwnKey({ table: ERROR_MESSAGES_BY_STATUS, key: status });
  return isExplainedStatus ? ERROR_MESSAGES_BY_STATUS[status] : SERVER_ERROR_MESSAGE;
};

/**
 * Reads the JSON body of a response without failing.
 * @param {Response} response - The response of the API.
 * @returns {Promise<unknown>} The parsed body, or `undefined` when it is missing or not JSON.
 */
export const readBody = async (response) => {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
};

/**
 * Builds the route that plays a move in a game.
 * @param {string} gameId - The id of the game.
 * @returns {string} The route, with the id encoded.
 * @example getPlayRoute('abc') // '/game/abc/play'
 */
export const getPlayRoute = (gameId) => `${GAME_ROUTE}/${encodeURIComponent(gameId)}/play`;

/**
 * Builds the route that reads the status of a game.
 * @param {string} gameId - The id of the game.
 * @returns {string} The route, with the id encoded.
 * @example getStatusRoute('abc') // '/game/abc/status'
 */
export const getStatusRoute = (gameId) => `${GAME_ROUTE}/${encodeURIComponent(gameId)}/status`;

/**
 * Tells whether the answer to a move may leave the page behind the server, so that the page
 * should read the game again: the answer never came, or the server failed, so the move may have
 * been played, or the server refused a move that the page offered, so the game changed there.
 * @param {object} [result] - The result of `requestGame`.
 * @returns {boolean} Whether the page should read the status of the game.
 * @example shouldReadStatusAfterMove({ error: '…', code: 'not_your_turn' }) // true
 */
export const shouldReadStatusAfterMove = (result) => {
  const isUnanswered = result?.isConnectionError === true;
  const isServerFailure = result?.isServerError === true;
  const isStaleRefusal = STALE_REFUSAL_CODES.includes(result?.code);
  return isUnanswered || isServerFailure || isStaleRefusal;
};

/**
 * Sends a request to the API and reads the game status it returns. A request that gets no
 * answer within `timeoutMs`, or whose signal aborts, ends as a connection error.
 *
 * The answer always comes from the server, never from the HTTP cache: on a page that Back loads
 * again, a browser takes the answer that it kept, however old, so the game would show an earlier
 * turn.
 * @param {object} params
 * @param {string} params.route - The path of the request, such as `/game`.
 * @param {RequestInit} [params.init] - The method, the headers and the body.
 * @param {typeof fetch} [params.fetchGame] - The function that sends the request.
 * @param {AbortSignal} [params.signal] - A signal that cancels the request, such as when a new
 *   game replaces it.
 * @param {number} [params.timeoutMs] - How long to wait for the answer, in milliseconds.
 * @returns {Promise<{ game: object } | { error: string, code?: string|null,
 *   isServerError?: boolean, isConnectionError?: boolean }>} The game status, or the message
 *   that explains why there is none, with the code of the refusal and whether the server failed,
 *   or whether it could not be reached. It never rejects.
 */
export const requestGame = async ({
  route, init, fetchGame = fetch, signal, timeoutMs = REQUEST_TIMEOUT_MS,
}) => {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, timeoutMs);
  if (signal?.aborted) {
    abort();
  }
  signal?.addEventListener('abort', abort, { once: true });

  let response;
  try {
    response = await fetchGame(route, { cache: 'no-store', ...init, signal: controller.signal });
  } catch {
    return { error: CONNECTION_ERROR_MESSAGE, isConnectionError: true };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }

  if (!response?.ok) {
    const body = await readBody(response);
    const error = getErrorMessage({ status: response?.status, body });
    const isServerError = response?.status >= FIRST_SERVER_ERROR_STATUS;
    return { error, code: getErrorCode(body), isServerError };
  }

  const game = await readBody(response);
  return isGameStatus(game) ? { game } : { error: SERVER_ERROR_MESSAGE };
};
