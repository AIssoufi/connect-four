import { PLAYER_COLOR_NAMES } from './constants.js';
import {
  AIM_SEND_INTERVAL_MS, LIVE_FINAL_CLOSE_CODES, LIVE_MESSAGE_TYPES, LIVE_PING,
  LIVE_PING_INTERVAL_MS, LIVE_RECONNECT_DELAYS_MS, LIVE_STATUSES, NORMAL_CLOSE_CODE,
  SOCKET_OPEN_STATE,
} from './online-constants.js';
import { hasOwnKey, isDrawableBoard } from './utils.js';

/**
 * Gives the wait before a new try to open the live socket.
 * @param {number} attempt - The number of tries that failed in a row, from 0.
 * @returns {number} The wait in milliseconds: 1, 2, 4, then 8 seconds for every next try.
 * @example getReconnectDelay(5) // 8000
 */
export const getReconnectDelay = (attempt) => {
  const lastIndex = LIVE_RECONNECT_DELAYS_MS.length - 1;
  const index = Number.isInteger(attempt) ? Math.min(Math.max(attempt, 0), lastIndex) : lastIndex;
  return LIVE_RECONNECT_DELAYS_MS[index];
};

/**
 * Tells whether a close of the live socket ends the connection for good: the server refused the
 * key of the seat, or deleted the game.
 * @param {number} code - The close code.
 * @returns {boolean} `true` for the codes of `LIVE_FINAL_CLOSE_CODES`.
 */
export const isFinalClose = (code) => Object.values(LIVE_FINAL_CLOSE_CODES).includes(code);

/**
 * Reads a message of the server.
 * @param {unknown} data - The data of the message event.
 * @returns {object|null} The message, a JSON object with a string `type`, or `null` for anything
 *   else, such as a pong or a binary message.
 */
export const parseServerMessage = (data) => {
  if (typeof data !== 'string') return null;

  try {
    const message = JSON.parse(data);
    const isMessage = typeof message === 'object' && message !== null
      && typeof message.type === 'string';
    return isMessage ? message : null;
  } catch {
    return null;
  }
};

/**
 * Tells whether a message of the server is a `state` that the page can show: the seat of the page,
 * a game with a board it can draw, and the players with the host.
 * @param {object} message - A message of the server, from `parseServerMessage`.
 * @returns {boolean} `true` for a `state` of that shape.
 */
export const isStateMessage = (message) => {
  const isKnownSeat = typeof message.you === 'string'
    && hasOwnKey({ table: PLAYER_COLOR_NAMES, key: message.you });
  const hasHost = typeof message.players?.red === 'object' && message.players.red !== null;
  const hasGame = typeof message.game?.state === 'string' && isDrawableBoard(message.game.board);
  return message.type === LIVE_MESSAGE_TYPES.state && isKnownSeat && hasHost && hasGame;
};

/**
 * Opens the live socket of a seat and keeps it open: it sends the `hello` of the seat at each
 * opening, pings the server every 20 seconds, and opens the socket again after a close, with a
 * growing wait, until the server ends the connection for good or the page stops it.
 *
 * A browser does not tell a page why a socket could not open: a deleted game, whose `404` takes
 * the place of the upgrade, closes it as a network that is cut does. So after each try that never
 * got its first `state`, the client asks whether the game is gone, without delaying the next try,
 * and ends the connection as the close of a deleted game does once the answer is yes.
 * @param {object} params
 * @param {string} params.url - The URL of the live socket, from `getLiveUrl`.
 * @param {string} params.seatKey - The key of the seat.
 * @param {(message: object) => void} params.onMessage - Called with each message of the server.
 * @param {(change: { status: string, closeCode?: number }) => void} params.onStatusChange -
 *   Called with each new state of `LIVE_STATUSES`: `live` comes with the first `state` after a
 *   `hello`, and `closed` with the close code that ended the connection.
 * @param {() => Promise<boolean>} [params.checkGameGone] - Asks the server whether it no longer
 *   has the game: `true` only when it says so, never for a server that does not answer. Without
 *   it, the client tries again for ever.
 * @param {(url: string) => WebSocket} [params.createSocket] - Opens a socket, a `WebSocket` by
 *   default.
 * @param {Pick<typeof globalThis, 'setTimeout' | 'clearTimeout' | 'setInterval'
 *   | 'clearInterval'>} [params.timers] - The timers, those of the page by default.
 * @returns {{ send: (message: object) => boolean, stop: () => void }} `send` sends a message
 *   while the socket is open, and tells whether it could; `stop` closes the socket for good.
 */
export const createLiveClient = ({
  url,
  seatKey,
  onMessage,
  onStatusChange,
  checkGameGone = async () => false,
  createSocket = (socketUrl) => new WebSocket(socketUrl),
  timers = globalThis,
}) => {
  let socket = null;
  let failedAttempts = 0;
  let pingTimer = null;
  let reconnectTimer = null;
  let isStopped = false;
  let isLive = false;

  const stopPings = () => {
    timers.clearInterval(pingTimer);
    pingTimer = null;
  };

  const sendText = (text) => {
    const isOpen = socket?.readyState === SOCKET_OPEN_STATE;
    if (isOpen) socket.send(text);
    return isOpen;
  };

  const stop = () => {
    isStopped = true;
    timers.clearTimeout(reconnectTimer);
    stopPings();
    socket?.close(NORMAL_CLOSE_CODE);
  };

  const endIfGameGone = async () => {
    const isGone = await checkGameGone();
    const isAnswerUseless = isStopped || isLive;
    if (!isGone || isAnswerUseless) return;

    stop();
    onStatusChange({
      status: LIVE_STATUSES.closed,
      closeCode: LIVE_FINAL_CLOSE_CODES.gameNotFound,
    });
  };

  let open;

  const scheduleReconnect = () => {
    const delay = getReconnectDelay(failedAttempts);
    failedAttempts += 1;
    onStatusChange({ status: LIVE_STATUSES.reconnecting });
    reconnectTimer = timers.setTimeout(open, delay);
  };

  const onOpen = () => {
    sendText(JSON.stringify({ type: LIVE_MESSAGE_TYPES.hello, seatKey }));
    pingTimer = timers.setInterval(() => sendText(LIVE_PING), LIVE_PING_INTERVAL_MS);
  };

  const onSocketMessage = (event) => {
    const message = parseServerMessage(event.data);
    if (!message) return;

    const isFirstState = message.type === LIVE_MESSAGE_TYPES.state && !isLive;
    if (isFirstState) {
      isLive = true;
      failedAttempts = 0;
      onStatusChange({ status: LIVE_STATUSES.live });
    }
    onMessage(message);
  };

  const onClose = (event) => {
    const wasLive = isLive;
    stopPings();
    socket = null;
    isLive = false;
    if (isStopped) return;

    if (isFinalClose(event.code)) {
      isStopped = true;
      onStatusChange({ status: LIVE_STATUSES.closed, closeCode: event.code });
      return;
    }
    scheduleReconnect();
    if (!wasLive) endIfGameGone();
  };

  open = () => {
    reconnectTimer = null;
    try {
      socket = createSocket(url);
    } catch {
      scheduleReconnect();
      return;
    }
    socket.addEventListener('open', onOpen);
    socket.addEventListener('message', onSocketMessage);
    // An error is always followed by a close, which tries again.
    socket.addEventListener('close', onClose);
  };

  onStatusChange({ status: LIVE_STATUSES.connecting });
  open();

  return {
    send: (message) => sendText(JSON.stringify(message)),
    stop,
  };
};

/**
 * Sends the column that the player aims at to the opponent: only when it changes, and at most one
 * aim every 100 ms, the last one winning.
 * @param {object} params
 * @param {(message: object) => void} params.send - Sends a message on the live socket.
 * @param {Pick<typeof globalThis, 'setTimeout' | 'clearTimeout'>} [params.timers] - The timers,
 *   those of the page by default.
 * @param {() => number} [params.now] - The current time in milliseconds, `Date.now` by default.
 * @returns {{ aim: (column: number|null) => void, reset: () => void }} `aim` takes the column,
 *   numbered from 1, or `null` once the player aims at none; `reset` forgets what the opponent
 *   saw, such as when the turn changes, so that the next aim is sent again.
 */
export const createAimSender = ({ send, timers = globalThis, now = Date.now }) => {
  let sentColumn = null;
  let wantedColumn = null;
  let lastSentAt = -Infinity;
  let timer = null;

  const flush = () => {
    timer = null;
    if (wantedColumn === sentColumn) return;

    sentColumn = wantedColumn;
    lastSentAt = now();
    send({ type: LIVE_MESSAGE_TYPES.aim, column: wantedColumn });
  };

  return {
    aim: (column) => {
      wantedColumn = column;
      if (timer !== null) return;

      const wait = lastSentAt + AIM_SEND_INTERVAL_MS - now();
      if (wait <= 0) {
        flush();
        return;
      }
      timer = timers.setTimeout(flush, wait);
    },
    reset: () => {
      timers.clearTimeout(timer);
      timer = null;
      sentColumn = null;
      wantedColumn = null;
    },
  };
};
