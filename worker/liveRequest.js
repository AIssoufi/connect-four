const { ERROR_CODES } = require('../app/constants');
const {
  NOT_FOUND_STATUS, ONLINE_GAME_NOT_FOUND_MESSAGE,
} = require('../routes/constants/http');
const { UPGRADE_HEADER, WEBSOCKET_PROTOCOL } = require('../routes/constants/headers');
const { LIVE_PATH_PATTERN } = require('./onlineConstants');

/** The method of a WebSocket upgrade. */
const UPGRADE_METHOD = 'GET';

/**
 * Finds the code of an online game in a WebSocket upgrade of its live route, which the Worker
 * sends to the Durable Object of the game rather than to Express: Express answers HTTP only.
 * @param {Request} request - The request that reached the Worker.
 * @returns {string | null} The code, as sent, or `null` for any request that is not a `GET`
 *   with `Upgrade: websocket` on `/online/{code}/live`. Express answers those, the live route
 *   with 426.
 * @example
 * const request = new Request('https://x/online/K7M2QX/live', {
 *   headers: { Upgrade: 'websocket' },
 * });
 * findLiveCode(request); // 'K7M2QX'
 */
const findLiveCode = (request) => {
  const isUpgrade = request.method === UPGRADE_METHOD
    && request.headers.get(UPGRADE_HEADER)?.toLowerCase() === WEBSOCKET_PROTOCOL;
  if (!isUpgrade) {
    return null;
  }

  const match = LIVE_PATH_PATTERN.exec(new URL(request.url).pathname);

  return match ? match[1] : null;
};

/**
 * Sends a WebSocket upgrade to its online game.
 * @param {object} params
 * @param {Request} params.request - The upgrade.
 * @param {string} params.code - Its code. See `findLiveCode()`.
 * @param {import('./createOnlineGameStore').OnlineGameStore} params.onlineGames - The games.
 * @returns {Promise<Response>} The answer of the game: the upgrade, or 404 when no game has
 *   this code.
 */
const connectLiveRequest = async ({ request, code, onlineGames }) => {
  const response = await onlineGames.connect({ code, request });
  if (response) {
    return response;
  }

  return Response.json(
    { code: ERROR_CODES.GAME_NOT_FOUND, message: ONLINE_GAME_NOT_FOUND_MESSAGE },
    { status: NOT_FOUND_STATUS },
  );
};

module.exports = { findLiveCode, connectLiveRequest };
