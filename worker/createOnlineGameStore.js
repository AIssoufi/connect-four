const { ONLINE_CODE_DRAWS } = require('./onlineConstants');
const { drawOnlineCode, normalizeOnlineCode } = require('./onlineCodes');

/**
 * @typedef {object} OnlineGameStore
 * @property {(params: { nickname: string | null }) => Promise<object>} create - Creates an online
 *   game with a new code: `{ code, seat, seatKey }`.
 * @property {(code: unknown) => Promise<object | null>} getSummary - Describes a game, or gives
 *   `null` when no game has this code. See `StoredOnlineGame.getSummary()`.
 * @property {(params: { code: unknown, nickname: string | null }) => Promise<object | null>}
 *   join - Gives the yellow seat of a game to a guest. See `StoredOnlineGame.join()`; `null` when
 *   no game has this code.
 * @property {(params: { code: unknown, request: Request }) => Promise<Response | null>} connect
 *   - Sends the WebSocket upgrade of a player to the game, or gives `null` for a value that is
 *   not a code.
 */

/**
 * Builds the store of the online games, each held by its own `OnlineGame` Durable Object, named
 * by the code of the game, so that both players reach it from the code alone.
 * @param {object} params
 * @param {DurableObjectNamespace} params.namespace - The binding of the `OnlineGame` Durable
 *   Objects.
 * @param {() => string} [params.drawCode] - Draws the code of a new game. `drawOnlineCode` by
 *   default.
 * @returns {OnlineGameStore} The store, for `createOnlineGameRouter`.
 * @example
 * const onlineGames = createOnlineGameStore({ namespace: env.ONLINE_GAMES });
 * const { code, seatKey } = await onlineGames.create({ nickname: 'Ada' });
 */
const createOnlineGameStore = ({ namespace, drawCode = drawOnlineCode }) => {
  /**
   * Finds the Durable Object of a code.
   * @param {unknown} code - The code sent by the client, in capitals or not.
   * @returns {object | undefined} The stub of the game, or `undefined` for a value that is not a
   *   code.
   */
  const findGame = (code) => {
    const normalizedCode = normalizeOnlineCode(code);
    if (!normalizedCode) {
      return undefined;
    }

    return namespace.get(namespace.idFromName(normalizedCode));
  };

  /**
   * Creates a game under a new code, drawn again while it is taken.
   * @param {object} params
   * @param {string | null} params.nickname - The nickname of the host.
   * @param {number} params.drawsLeft - The codes that may still be drawn.
   * @returns {Promise<object>} The code, the seat of the host and its key.
   * @throws {Error} When every code drawn was taken, which a full store alone would cause.
   */
  const createWithNewCode = async ({ nickname, drawsLeft }) => {
    if (drawsLeft === 0) {
      throw new Error(`No free code for an online game after ${ONLINE_CODE_DRAWS} draws.`);
    }

    const code = drawCode();
    const seat = await namespace.get(namespace.idFromName(code)).create({ code, nickname });
    if (!seat) {
      return createWithNewCode({ nickname, drawsLeft: drawsLeft - 1 });
    }

    return { code, ...seat };
  };

  return {
    create({ nickname }) {
      return createWithNewCode({ nickname, drawsLeft: ONLINE_CODE_DRAWS });
    },

    async getSummary(code) {
      const game = findGame(code);
      if (!game) {
        return null;
      }

      return game.getSummary();
    },

    async join({ code, nickname }) {
      const game = findGame(code);
      if (!game) {
        return null;
      }

      return game.join({ nickname });
    },

    async connect({ code, request }) {
      const game = findGame(code);
      if (!game) {
        return null;
      }

      return game.fetch(request);
    },
  };
};

module.exports = createOnlineGameStore;
