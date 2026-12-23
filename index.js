// The entry point of the Cloudflare Worker. The platform serves the files of `public/` first.
// The page of online games, at `/online/new` and `/p/{code}`, is `public/play.html`, which the
// Worker fetches from the assets. The WebSocket upgrades of `GET /online/{code}/live` go to the
// `OnlineGame` Durable Object of their code; every other request reaches the Express app, which
// keeps each local game in a `Game` Durable Object and each online game in an `OnlineGame` one.
// The unexpected errors go to the logs through `ErrorLog` alone, without the request.
import { httpServerHandler } from 'cloudflare:node';
import { env, exports, waitUntil } from 'cloudflare:workers';
import createApp from './routes/createApp';
import createGameStore from './worker/createGameStore';
import createOnlineGameStore from './worker/createOnlineGameStore';
import answerRequest from './worker/answerRequest';
import { createErrorReporter } from './worker/errorReport';
import { findLiveCode, connectLiveRequest } from './worker/liveRequest';
import { isPlayPageRequest, servePlayPage } from './worker/playPage';
import { SERVER_PORT } from './worker/constants';

const onlineGames = createOnlineGameStore({ namespace: env.ONLINE_GAMES });
const reportError = createErrorReporter({ getErrorLog: () => exports.ErrorLog, waitUntil });
const app = createApp({
  games: createGameStore({ namespace: env.GAMES }),
  onlineGames,
  startLimiter: env.GAME_START_LIMITER,
  reportError,
});
app.listen(SERVER_PORT);

const expressHandler = httpServerHandler({ port: SERVER_PORT });

export { default as Game } from './worker/Game';
export { default as OnlineGame } from './worker/OnlineGame';
export { default as ErrorLog } from './worker/ErrorLog';

/**
 * Sends a request to the part of the Worker that answers it.
 * @param {object} params
 * @param {Request} params.request - A request that no static asset answered.
 * @param {object} params.workerEnv - The bindings of the Worker.
 * @param {ExecutionContext} params.ctx - The context of the request.
 * @returns {Promise<Response>} The page of an online game, the answer of the online game, or the
 *   answer of the Express app.
 */
const routeRequest = ({ request, workerEnv, ctx }) => {
  if (isPlayPageRequest(request)) {
    return servePlayPage({ request, assets: workerEnv.ASSETS });
  }

  const liveCode = findLiveCode(request);
  if (liveCode !== null) {
    return connectLiveRequest({ request, code: liveCode, onlineGames });
  }

  return expressHandler.fetch(request, workerEnv, ctx);
};

export default {
  /**
   * @param {Request} request - A request that no static asset answered.
   * @param {object} workerEnv - The bindings of the Worker.
   * @param {ExecutionContext} ctx - The context of the request.
   * @returns {Promise<Response>} The answer of `routeRequest()`, or 500 when it fails.
   */
  fetch(request, workerEnv, ctx) {
    return answerRequest({
      answer: () => routeRequest({ request, workerEnv, ctx }),
      reportError,
    });
  },
};
