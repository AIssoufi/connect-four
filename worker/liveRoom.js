const { ERROR_CODES } = require('../app/constants');
const { isValidColumnNumber } = require('../app/utils');
const {
  LIVE_MESSAGE_TYPES, LIVE_ERROR_CODES, LIVE_CLOSES, REMATCH_STATUSES,
} = require('./onlineConstants');

/**
 * @typedef {object} LiveSocket
 * @property {(text: string) => void} send - Sends a text message.
 * @property {(code: number, reason: string) => void} close - Closes the socket.
 * @property {(value: unknown) => void} serializeAttachment - Keeps a value with the socket,
 *   through the hibernation of the Durable Object.
 * @property {() => unknown} deserializeAttachment - Gives the value kept with the socket.
 */

/**
 * Reads a live message from a client.
 * @param {unknown} message - The message, a string for a text message.
 * @returns {{ type: string } | null} The message, a JSON object with a string `type`, or `null`
 *   for a binary message, invalid JSON or any other value.
 * @example parseLiveMessage('{"type":"play","column":4}') // { type: 'play', column: 4 }
 */
const parseLiveMessage = (message) => {
  if (typeof message !== 'string') {
    return null;
  }

  let value;
  try {
    value = JSON.parse(message);
  } catch (error) {
    return null;
  }

  const isObject = typeof value === 'object' && value !== null && !Array.isArray(value);

  return isObject && typeof value.type === 'string' ? value : null;
};

/**
 * Tells whether a value is the column of an `aim` message.
 * @param {unknown} column - The value sent.
 * @returns {boolean} `true` for a column number, or `null` when the player aims at none.
 */
const isAimColumn = (column) => column === null || isValidColumnNumber(column);

/**
 * Runs the live sockets of an online game: the `hello` that gives each socket its seat, the
 * presence of the seats, the aim of the player to play, the moves, the rematch and the quit. A
 * socket keeps in its attachment the seat of its `hello` and the round it came in, so that it
 * keeps them while the Durable Object hibernates, and its seat follows the colors that swap at
 * each round. A seat is online while one of its sockets is open, until its player quits. See
 * `docs/online-protocol.md`.
 * @param {object} params
 * @param {() => import('./StoredOnlineGame')} params.getGame - Gives the game of the object, which
 *   changes when it is deleted.
 * @param {() => LiveSocket[]} params.getSockets - Gives the open sockets of the object, such as
 *   `ctx.getWebSockets`.
 * @param {() => Promise<void>} params.deleteGame - Deletes the game of the object and closes its
 *   sockets, once its host cancelled the invitation.
 * @returns {object} The room: `receive`, `leave`, `broadcastState`, `getOnlineSeats` and
 *   `closeAll`.
 */
const createLiveRoom = ({ getGame, getSockets, deleteGame }) => {
  /**
   * @param {LiveSocket} socket - A socket.
   * @returns {string | null} The seat that its `hello` proved, in the colors of the round being
   *   played, `null` before its `hello`.
   */
  const getProvedSeat = (socket) => {
    const attachment = socket.deserializeAttachment();
    if (!attachment?.seat) {
      return null;
    }

    return getGame().getCurrentSeat({ seat: attachment.seat, round: attachment.round });
  };

  /**
   * @param {LiveSocket} socket - A socket.
   * @returns {string | null} Its seat in the round being played, `null` before its `hello` and
   *   once its player quit the game.
   */
  const getSeat = (socket) => {
    const seat = getProvedSeat(socket);
    const hasQuit = seat !== null && seat === getGame().getQuitter();

    return hasQuit ? null : seat;
  };

  /**
   * @param {object} [params]
   * @param {LiveSocket} [params.except] - A socket to leave out, such as one that closes.
   * @returns {Set<string>} The seats that have a socket open.
   */
  const getOnlineSeats = ({ except } = {}) => new Set(
    getSockets().filter((socket) => socket !== except).map(getSeat).filter(Boolean),
  );

  /**
   * @param {object} [params]
   * @param {LiveSocket} [params.except] - A socket to leave out.
   * @returns {LiveSocket[]} The sockets that sent their `hello`.
   */
  const getSeatedSockets = ({ except } = {}) => getSockets()
    .filter((socket) => socket !== except && getSeat(socket) !== null);

  /**
   * Sends a message, unless the socket closed meanwhile.
   * @param {LiveSocket} socket - The socket.
   * @param {object} message - The message, sent as JSON.
   */
  const send = (socket, message) => {
    try {
      socket.send(JSON.stringify(message));
    } catch (error) {
      // The socket closed: its `webSocketClose` updates the presence.
    }
  };

  /**
   * Closes a socket, unless it closed already.
   * @param {LiveSocket} socket - The socket.
   * @param {{ code: number, reason: string }} close - The code and the reason, from
   *   `LIVE_CLOSES`.
   */
  const close = (socket, { code, reason }) => {
    try {
      socket.close(code, reason);
    } catch (error) {
      // The socket closed already.
    }
  };

  /**
   * Sends the state of the game to a seated socket.
   * @param {object} params
   * @param {LiveSocket} params.socket - The socket.
   * @param {Set<string>} params.onlineSeats - The seats online.
   */
  const sendState = ({ socket, onlineSeats }) => {
    const game = getGame();
    send(socket, {
      type: LIVE_MESSAGE_TYPES.STATE,
      you: getSeat(socket),
      game: game.getGame(),
      players: game.getPlayers(onlineSeats),
      score: game.getScore(),
      round: game.getRound(),
      rematch: game.getRematch(),
    });
  };

  /**
   * Sends the state of the game to every seated socket, after a change. A deleted game has no
   * state: its sockets, which `closeAll` closed, then get nothing.
   * @param {object} [params]
   * @param {LiveSocket} [params.except] - A socket that closes, which neither gets the state nor
   *   counts as online.
   */
  const broadcastState = ({ except } = {}) => {
    if (!getGame().isCreated()) {
      return;
    }

    const onlineSeats = getOnlineSeats({ except });
    getSeatedSockets({ except }).forEach((socket) => sendState({ socket, onlineSeats }));
  };

  /**
   * Refuses a message.
   * @param {LiveSocket} socket - The socket that sent it.
   * @param {string} code - Why, from `ERROR_CODES` or `LIVE_ERROR_CODES`.
   */
  const sendError = (socket, code) => send(socket, { type: LIVE_MESSAGE_TYPES.ERROR, code });

  /**
   * Gives a socket its seat from its `hello`, then the state: to every seat when the seat comes
   * online, to this socket alone when the seat was online already.
   * @param {object} params
   * @param {LiveSocket} params.socket - The socket, without a seat yet.
   * @param {{ type: string, seatKey?: unknown } | null} params.message - Its first message.
   * @returns {Promise<void>} Resolves once the socket is seated or closed.
   */
  const greet = async ({ socket, message }) => {
    if (message?.type !== LIVE_MESSAGE_TYPES.HELLO) {
      close(socket, LIVE_CLOSES.HELLO_REQUIRED);
      return;
    }

    const seat = await getGame().findSeat(message.seatKey);
    if (!seat) {
      close(socket, LIVE_CLOSES.SEAT_KEY_INVALID);
      return;
    }

    const wasOnline = getOnlineSeats().has(seat);
    socket.serializeAttachment({ seat, round: getGame().getRound() });
    if (wasOnline) {
      sendState({ socket, onlineSeats: getOnlineSeats() });
      return;
    }

    broadcastState();
  };

  /**
   * Shows the aim of the player to play to the other seat. An aim out of turn is dropped: the
   * opponent only shows the aim of the player who plays next.
   * @param {object} params
   * @param {LiveSocket} params.socket - The socket that aims.
   * @param {string} params.seat - Its seat.
   * @param {unknown} params.column - The column aimed at, or `null`.
   */
  const relayAim = ({ socket, seat, column }) => {
    if (!isAimColumn(column)) {
      sendError(socket, ERROR_CODES.INVALID_COLUMN);
      return;
    }

    if (!getGame().isTurnOf(seat)) {
      return;
    }

    getSeatedSockets()
      .filter((otherSocket) => getSeat(otherSocket) !== seat)
      .forEach((otherSocket) => send(otherSocket, { type: LIVE_MESSAGE_TYPES.AIM, seat, column }));
  };

  /**
   * Plays a move, then sends the new state to every seat, or the refusal to the socket.
   * @param {object} params
   * @param {LiveSocket} params.socket - The socket that plays.
   * @param {string} params.seat - Its seat.
   * @param {unknown} params.column - The column of the move.
   * @returns {Promise<void>} Resolves once the move is played or refused.
   */
  const play = async ({ socket, seat, column }) => {
    const result = await getGame().play({ seat, column });
    if (!result) {
      return;
    }

    if (result.refusal) {
      sendError(socket, result.refusal.code);
      return;
    }

    broadcastState();
  };

  /**
   * Runs a step of the rematch: a new round goes to every seat as its state, an offer or its end
   * as a `rematch` message, and a refusal to the socket alone.
   * @param {object} params
   * @param {LiveSocket} params.socket - The socket of the step.
   * @param {string} params.seat - Its seat.
   * @param {unknown} params.action - What the seat asks, one of `REMATCH_ACTIONS`.
   * @returns {Promise<void>} Resolves once the step is run or refused.
   */
  const rematch = async ({ socket, seat, action }) => {
    const result = await getGame().rematch({ seat, action });
    if (!result) {
      return;
    }

    if (result.refusal) {
      sendError(socket, result.refusal.code);
      return;
    }

    if (result.status === REMATCH_STATUSES.STARTED) {
      broadcastState();
      return;
    }

    const message = { type: LIVE_MESSAGE_TYPES.REMATCH, status: result.status, by: seat };
    getSeatedSockets().forEach((seatedSocket) => send(seatedSocket, message));
  };

  /**
   * Ends the game on the quit of a seat: every socket of that seat closes, and the other seat gets
   * the round won by forfeit. Before the guest joins, the quit cancels the invitation: the game
   * is deleted, with every socket closed. A refusal goes to the socket alone.
   * @param {object} params
   * @param {LiveSocket} params.socket - The socket that quits.
   * @param {string} params.seat - Its seat.
   * @returns {Promise<void>} Resolves once the quit is run or refused.
   */
  const quit = async ({ socket, seat }) => {
    const result = await getGame().quit({ seat });
    if (!result) {
      return;
    }

    if (result.refusal) {
      sendError(socket, result.refusal.code);
      return;
    }

    if (result.isCancelled) {
      await deleteGame();
      return;
    }

    getSockets()
      .filter((quitterSocket) => getProvedSeat(quitterSocket) === seat)
      .forEach((quitterSocket) => close(quitterSocket, LIVE_CLOSES.SEAT_QUIT));
    broadcastState();
  };

  return {
    getOnlineSeats,
    broadcastState,

    /**
     * Handles a message of a socket: its `hello` first, then `aim`, `play`, `rematch` and
     * `quit`.
     * @param {object} params
     * @param {LiveSocket} params.socket - The socket.
     * @param {unknown} params.message - The message, a string for a text message.
     * @returns {Promise<void>} Resolves once the message is handled.
     */
    async receive({ socket, message }) {
      const parsedMessage = parseLiveMessage(message);
      const seat = getSeat(socket);
      if (seat === null) {
        await greet({ socket, message: parsedMessage });
        return;
      }

      switch (parsedMessage?.type) {
        case LIVE_MESSAGE_TYPES.AIM:
          relayAim({ socket, seat, column: parsedMessage.column });
          return;
        case LIVE_MESSAGE_TYPES.PLAY:
          await play({ socket, seat, column: parsedMessage.column });
          return;
        case LIVE_MESSAGE_TYPES.REMATCH:
          await rematch({ socket, seat, action: parsedMessage.action });
          return;
        case LIVE_MESSAGE_TYPES.QUIT:
          await quit({ socket, seat });
          return;
        default:
          sendError(socket, LIVE_ERROR_CODES.INVALID_MESSAGE);
      }
    },

    /**
     * Tells the other seat that a seat went offline, when the socket that closes was its last.
     * @param {LiveSocket} socket - The socket that closes.
     */
    leave(socket) {
      const seat = getSeat(socket);
      if (seat === null) {
        return;
      }

      const isStillOnline = getOnlineSeats({ except: socket }).has(seat);
      if (isStillOnline) {
        return;
      }

      broadcastState({ except: socket });
    },

    /**
     * Closes every socket, such as when the game is deleted.
     * @param {{ code: number, reason: string }} closeReason - The code and the reason.
     */
    closeAll(closeReason) {
      getSockets().forEach((socket) => close(socket, closeReason));
    },
  };
};

module.exports = { createLiveRoom, parseLiveMessage };
