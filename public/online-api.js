import { CONNECTION_ERROR_MESSAGE, PLAYER_COLOR_NAMES, SERVER_ERROR_MESSAGE } from './constants.js';
import {
  JOIN_ROUTE_SUFFIX, LIVE_ROUTE_SUFFIX, ONLINE_CODE_PATTERN, ONLINE_ERROR_CODES, ONLINE_ROUTE,
} from './online-constants.js';
import { getErrorCode, getErrorMessage, readBody } from './api.js';
import { hasOwnKey } from './utils.js';

/** The protocol of a page served over HTTPS, whose live socket goes over `wss:`. */
const SECURE_PAGE_PROTOCOL = 'https:';

/**
 * Upper-cases a code that a player typed or that a link holds, and checks it.
 * @param {unknown} value - The code, in any case.
 * @returns {string|null} The code in capitals, or `null` when it holds anything but 6 characters
 *   of the alphabet of the codes.
 * @example normalizeCode('k7m2qx') // 'K7M2QX'
 */
export const normalizeCode = (value) => {
  if (typeof value !== 'string') return null;

  const code = value.toUpperCase();
  return ONLINE_CODE_PATTERN.test(code) ? code : null;
};

/**
 * Builds the route of an online game.
 * @param {string} code - The code of the game.
 * @returns {string} The route, with the code encoded.
 * @example getOnlineGameRoute('K7M2QX') // '/online/K7M2QX'
 */
export const getOnlineGameRoute = (code) => `${ONLINE_ROUTE}/${encodeURIComponent(code)}`;

/**
 * Builds the URL of the live socket of an online game, on the host of the page.
 * @param {object} params
 * @param {string} params.code - The code of the game.
 * @param {Pick<Location, 'protocol' | 'host'>} params.location - The location of the page.
 * @returns {string} The URL, `wss:` for a page served over HTTPS and `ws:` otherwise.
 * @example getLiveUrl({ code: 'K7M2QX', location: { protocol: 'https:', host: 'x.fr' } })
 *   // 'wss://x.fr/online/K7M2QX/live'
 */
export const getLiveUrl = ({ code, location }) => {
  const socketProtocol = location.protocol === SECURE_PAGE_PROTOCOL ? 'wss:' : 'ws:';
  return `${socketProtocol}//${location.host}${getOnlineGameRoute(code)}${LIVE_ROUTE_SUFFIX}`;
};

/**
 * Tells whether a value is a seat that the server gave: its color and its key.
 * @param {unknown} body - The body of the answer.
 * @returns {boolean} `true` for `{ seat, seatKey }` with a known color and a key.
 */
const isSeatGrant = (body) => typeof body?.seatKey === 'string'
  && body.seatKey !== ''
  && typeof body.seat === 'string'
  && hasOwnKey({ table: PLAYER_COLOR_NAMES, key: body.seat });

/**
 * Tells whether a value is the answer of `POST /online`: a seat, and the code of the new game.
 * @param {unknown} body - The body of the answer.
 * @returns {boolean} `true` for `{ code, seat, seatKey }` with a valid code.
 */
const isCreatedGame = (body) => isSeatGrant(body) && normalizeCode(body.code) !== null;

/**
 * Tells whether a value is the answer of `GET /online/{code}`: a state, and the players.
 * @param {unknown} body - The body of the answer.
 * @returns {boolean} `true` for `{ state, players: { red, yellow } }`, where red is a player.
 */
const isOnlineSummary = (body) => typeof body?.state === 'string'
  && typeof body.players?.red === 'object'
  && body.players.red !== null
  && body.players.yellow !== undefined;

/**
 * Builds the options of a `POST` of a nickname.
 * @param {string} nickname - The nickname, empty for none.
 * @returns {RequestInit} The method, the JSON header and the body.
 */
const postNickname = (nickname) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(nickname ? { nickname } : {}),
});

/**
 * Sends a request to the online API and checks its answer.
 * @param {object} params
 * @param {string} params.route - The path of the request.
 * @param {RequestInit} [params.init] - The method, the headers and the body.
 * @param {(body: unknown) => boolean} params.isValid - Whether a successful body has the shape
 *   that the page reads.
 * @param {typeof fetch} params.fetchApi - The function that sends the request.
 * @returns {Promise<{ data: object } | { error: string, errorCode: string|null }>} The body, or
 *   the message that explains why there is none, with the error code of the API when it sent a
 *   known one. It never rejects.
 */
const requestOnline = async ({
  route, init, isValid, fetchApi,
}) => {
  let response;
  try {
    response = await fetchApi(route, init);
  } catch {
    return { error: CONNECTION_ERROR_MESSAGE, errorCode: null };
  }

  const body = await readBody(response);
  if (!response.ok) {
    return {
      error: getErrorMessage({ status: response.status, body }),
      errorCode: getErrorCode(body),
    };
  }

  return isValid(body) ? { data: body } : { error: SERVER_ERROR_MESSAGE, errorCode: null };
};

/**
 * Creates an online game, whose red seat the page takes.
 * @param {object} params
 * @param {string} [params.nickname] - The nickname of the host, empty or missing for none.
 * @param {typeof fetch} [params.fetchApi] - The function that sends the request.
 * @returns {Promise<{ data: { code: string, seat: string, seatKey: string } }
 *   | { error: string, errorCode: string|null }>} The code and the seat, or the error.
 */
export const createOnlineGame = ({ nickname = '', fetchApi = fetch } = {}) => requestOnline({
  route: ONLINE_ROUTE,
  init: postNickname(nickname),
  isValid: isCreatedGame,
  fetchApi,
});

/**
 * Reads the state of an online game and its players, without its board.
 * @param {object} params
 * @param {string} params.code - The code of the game.
 * @param {typeof fetch} [params.fetchApi] - The function that sends the request.
 * @returns {Promise<{ data: { code: string, state: string, players: object } }
 *   | { error: string, errorCode: string|null }>} The game, or the error: `game_not_found` for a
 *   code that no game has.
 */
export const readOnlineGame = ({ code, fetchApi = fetch }) => requestOnline({
  route: getOnlineGameRoute(code),
  isValid: isOnlineSummary,
  fetchApi,
});

/**
 * Asks the server whether it no longer has an online game, which it deletes 7 days after its last
 * change. The page then erases the seat of the player, so only the error code of the API counts:
 * a network that is cut, a refusal or a server that fails say nothing about the game.
 * @param {object} params
 * @param {string} params.code - The code of the game.
 * @param {typeof fetch} [params.fetchApi] - The function that sends the request.
 * @returns {Promise<boolean>} Whether the server says that no game has this code. It never
 *   rejects.
 * @example await isOnlineGameGone({ code: 'ZZZZZZ' }) // true
 */
export const isOnlineGameGone = async ({ code, fetchApi = fetch }) => {
  const { errorCode } = await readOnlineGame({ code, fetchApi });
  return errorCode === ONLINE_ERROR_CODES.gameNotFound;
};

/**
 * Takes the yellow seat of an online game.
 * @param {object} params
 * @param {string} params.code - The code of the game.
 * @param {string} [params.nickname] - The nickname of the guest, empty or missing for none.
 * @param {typeof fetch} [params.fetchApi] - The function that sends the request.
 * @returns {Promise<{ data: { seat: string, seatKey: string } }
 *   | { error: string, errorCode: string|null }>} The seat, or the error: `game_full` once
 *   another guest took it.
 */
export const joinOnlineGame = ({ code, nickname = '', fetchApi = fetch }) => requestOnline({
  route: `${getOnlineGameRoute(code)}${JOIN_ROUTE_SUFFIX}`,
  init: postNickname(nickname),
  isValid: isSeatGrant,
  fetchApi,
});
