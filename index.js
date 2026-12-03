// The entry point of the Cloudflare Worker. The platform serves the files of `public/` first.
// The page of online games, at `/online/new` and `/p/{code}`, is `public/play.html`, which the
// Worker fetches from the assets. The WebSocket upgrades of `GET /online/{code}/live` go to the
// `OnlineGame` Durable Object of their code; every other request reaches the Express app, which
// keeps each local game in a `Game` Durable Object and each online game in an `OnlineGame` one.
import { httpServerHandler } from 'cloudflare:node';
import { env } from 'cloudflare:workers';
import createApp from './routes/createApp';
import createGameStore from './worker/createGameStore';
import createOnlineGameStore from './worker/createOnlineGameStore';
import { findLiveCode, connectLiveRequest } from './worker/liveRequest';
import { isPlayPageRequest, servePlayPage } from './worker/playPage';
import { SERVER_PORT } from './worker/constants';

const onlineGames = createOnlineGameStore({ namespace: env.ONLINE_GAMES });
const app = createApp({
  games: createGameStore({ namespace: env.GAMES }),
  onlineGames,
  startLimiter: env.GAME_START_LIMITER,
});
app.listen(SERVER_PORT);

const expressHandler = httpServerHandler({ port: SERVER_PORT });

export { default as Game } from './worker/Game';
export { default as OnlineGame } from './worker/OnlineGame';

export default {
  /**
   * @param {Request} request - A request that no static asset answered.
   * @param {object} workerEnv - The bindings of the Worker.
   * @param {ExecutionContext} ctx - The context of the request.
   * @returns {Promise<Response>} The page of an online game, the answer of the online game, or
   *   the answer of the Express app.
   */
  fetch(request, workerEnv, ctx) {
    if (isPlayPageRequest(request)) {
      return servePlayPage({ request, assets: workerEnv.ASSETS });
    }

    const liveCode = findLiveCode(request);
    if (liveCode !== null) {
      return connectLiveRequest({ request, code: liveCode, onlineGames });
    }

    return expressHandler.fetch(request, workerEnv, ctx);
  },
};
