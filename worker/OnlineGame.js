/* global WebSocketPair, WebSocketRequestResponsePair */
import { DurableObject } from 'cloudflare:workers';
import { ERROR_CODES } from '../app/constants';
import { NOT_FOUND_STATUS, SWITCHING_PROTOCOLS_STATUS, ONLINE_GAME_NOT_FOUND_MESSAGE } from '../routes/constants/http';
import StoredOnlineGame from './StoredOnlineGame';
import { createLiveRoom } from './liveRoom';
import { LIVE_PING, LIVE_PONG, LIVE_CLOSES } from './onlineConstants';

/**
 * Builds the online game of a Durable Object from its storage, with its deletion scheduled by
 * the alarm of the instance.
 * @param {DurableObjectState} ctx - The state of the instance, with its storage.
 * @returns {StoredOnlineGame} The game, not created when the storage holds none.
 */
const loadOnlineGame = (ctx) => new StoredOnlineGame({
  storage: ctx.storage.kv,
  scheduleDeletion: (time) => ctx.storage.setAlarm(time),
});

/**
 * The Durable Object that holds one online game, named by its code: both players reach the same
 * instance, which runs their moves one at a time, keeps them in its storage and holds their live
 * sockets. The Worker calls `create`, `getSummary` and `join` over RPC, through
 * `createOnlineGameStore`, and sends it the WebSocket upgrades of `GET /online/{code}/live`.
 *
 * The sockets use the hibernation API: the instance may leave memory while they stay open, and
 * the runtime answers their pings without waking it up.
 */
export default class OnlineGame extends DurableObject {
  /**
   * @param {DurableObjectState} ctx - The state of the instance, with its storage.
   * @param {object} env - The bindings of the Worker.
   */
  constructor(ctx, env) {
    super(ctx, env);
    this.game = loadOnlineGame(ctx);
    this.room = createLiveRoom({
      getGame: () => this.game,
      getSockets: () => ctx.getWebSockets(),
      deleteGame: () => this.deleteGame(),
    });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(LIVE_PING, LIVE_PONG));
  }

  /**
   * @param {{ code: string, nickname?: string | null }} params - The code and the host.
   * @returns {Promise<object | null>} The seat of the host. See `StoredOnlineGame.create()`.
   */
  create(params) {
    return this.game.create(params);
  }

  /** @returns {object | null} The summary of the game. See `StoredOnlineGame.getSummary()`. */
  getSummary() {
    return this.game.getSummary(this.room.getOnlineSeats());
  }

  /**
   * Gives the yellow seat to a guest, then shows them to the host.
   * @param {{ nickname?: string | null }} params - The guest.
   * @returns {Promise<object | null>} The seat of the guest. See `StoredOnlineGame.join()`.
   */
  async join(params) {
    const result = await this.game.join(params);
    const hasJoined = Boolean(result) && !result.refusal;
    if (hasJoined) {
      this.room.broadcastState();
    }

    return result;
  }

  /**
   * Accepts the live socket of a player, whose `hello` then gives its seat. The Worker sends here
   * only the WebSocket upgrades of `GET /online/{code}/live`.
   * @returns {Response} The upgrade, or 404 when no game was created.
   */
  fetch() {
    if (!this.game.isCreated()) {
      return Response.json(
        { code: ERROR_CODES.GAME_NOT_FOUND, message: ONLINE_GAME_NOT_FOUND_MESSAGE },
        { status: NOT_FOUND_STATUS },
      );
    }

    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);

    return new Response(null, { status: SWITCHING_PROTOCOLS_STATUS, webSocket: client });
  }

  /**
   * @param {WebSocket} socket - The socket that sent the message.
   * @param {string | ArrayBuffer} message - The message.
   * @returns {Promise<void>} Resolves once the message is handled.
   */
  webSocketMessage(socket, message) {
    return this.room.receive({ socket, message });
  }

  /**
   * Shows the other seat that a player left, when this socket was their last. The runtime answers
   * the close of the client by itself, as `web_socket_auto_reply_to_close` does from the
   * compatibility date 2026-04-07.
   * @param {WebSocket} socket - The socket that closed.
   */
  webSocketClose(socket) {
    this.room.leave(socket);
  }

  /**
   * @param {WebSocket} socket - The socket that failed, which the runtime closes.
   */
  webSocketError(socket) {
    this.room.leave(socket);
  }

  /**
   * Deletes the game, which then answers as one that was never created, and closes its sockets.
   * The game goes first, before any wait, so that a join in progress cannot save it again.
   * @returns {Promise<void>} Resolves once the storage is empty.
   */
  async deleteGame() {
    this.game.delete();
    this.room.closeAll(LIVE_CLOSES.GAME_DELETED);
    await this.ctx.storage.deleteAll();
    this.game = loadOnlineGame(this.ctx);
  }

  /**
   * Runs at the time that `StoredOnlineGame` scheduled, once the game had no move for
   * `GAME_TTL_MS`, and deletes it; the host who cancels the invitation deletes it sooner. The
   * tests call `deleteGame()` instead, since `alarm` cannot be called over RPC.
   * @returns {Promise<void>} Resolves once the game is deleted.
   */
  alarm() {
    return this.deleteGame();
  }
}
