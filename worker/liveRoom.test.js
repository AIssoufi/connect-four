import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import { createLiveRoom, parseLiveMessage } from './liveRoom';
import StoredOnlineGame from './StoredOnlineGame';
import { createMapStorage } from './testDoubles';
import { RED_WINS_MOVES, readMoves } from '../app/testMoves';

const CODE = 'K7M2QX';
const HELLO_REQUIRED = { code: 4001, reason: 'hello_required' };
const SEAT_KEY_INVALID = { code: 4001, reason: 'seat_key_invalid' };
const GAME_DELETED = { code: 4004, reason: 'game_not_found' };
const SEAT_QUIT = { code: 4001, reason: 'seat_quit' };

/**
 * Builds a stand-in for a hibernatable WebSocket of the runtime, which records what the room
 * sends it and keeps its attachment as a copy, as the runtime does.
 * @returns {object} The socket: `sent` holds the parsed messages, `closed` the close, if any.
 */
const createFakeSocket = () => {
  let attachment = null;

  return {
    sent: [],
    closed: null,
    send(text) {
      if (this.closed) {
        throw new TypeError('WebSocket send() after close');
      }

      this.sent.push(JSON.parse(text));
    },
    close(code, reason) {
      if (this.closed) {
        throw new TypeError('WebSocket already closed');
      }

      this.closed = { code, reason };
    },
    serializeAttachment(value) {
      attachment = structuredClone(value);
    },
    deserializeAttachment() {
      return attachment;
    },
  };
};

/**
 * @param {object} socket - A fake socket.
 * @returns {string[]} The types of the messages it received.
 */
const getSentTypes = (socket) => socket.sent.map(({ type }) => type);

/**
 * @param {object} socket - A fake socket.
 * @returns {object | undefined} The last message it received.
 */
const getLastSent = (socket) => socket.sent.at(-1);

describe('parseLiveMessage', () => {
  it.each([
    ['a message with a type', '{"type":"play","column":4}', { type: 'play', column: 4 }],
    ['a message with a type only', '{"type":"hello"}', { type: 'hello' }],
  ])('reads %s', (_case, message, expected) => {
    expect(parseLiveMessage(message)).toEqual(expected);
  });

  it.each([
    ['invalid JSON', '{"type":'],
    ['an empty text', ''],
    ['a JSON array', '[{"type":"play"}]'],
    ['JSON null', 'null'],
    ['a JSON string', '"play"'],
    ['an object without a type', '{"column":4}'],
    ['a type that is not text', '{"type":4}'],
    ['a binary message', new ArrayBuffer(8)],
    ['undefined', undefined],
  ])('refuses %s', (_case, message) => {
    expect(parseLiveMessage(message)).toBeNull();
  });
});

describe('createLiveRoom', () => {
  let game;
  let sockets;
  let room;
  let deleteGame;
  let host;
  let guest;

  /**
   * Opens a socket in the room, as the runtime does when it accepts one.
   * @returns {object} The fake socket.
   */
  const openSocket = () => {
    const socket = createFakeSocket();
    sockets.push(socket);

    return socket;
  };

  /**
   * Closes a socket, as the runtime does before it calls `webSocketClose`.
   * @param {object} socket - The fake socket.
   */
  const closeSocket = (socket) => {
    sockets = sockets.filter((openedSocket) => openedSocket !== socket);
    room.leave(socket);
  };

  /**
   * Sends a message from a socket.
   * @param {object} socket - The fake socket.
   * @param {object | string} message - The message, sent as JSON unless it is text.
   * @returns {Promise<void>} Resolves once the room handled it.
   */
  const send = (socket, message) => room.receive({
    socket,
    message: typeof message === 'string' ? message : JSON.stringify(message),
  });

  /**
   * Opens a socket and sends its `hello` with a seat key.
   * @param {string} seatKey - The key.
   * @returns {Promise<object>} The fake socket.
   */
  const connect = async (seatKey) => {
    const socket = openSocket();
    await send(socket, { type: 'hello', seatKey });

    return socket;
  };

  /**
   * Gives the yellow seat to the guest.
   * @returns {Promise<void>} Resolves once the guest joined.
   */
  const joinGuest = async () => {
    guest = await game.join({ nickname: 'Grace' });
  };

  beforeEach(async () => {
    game = new StoredOnlineGame({ storage: createMapStorage(), scheduleDeletion: async () => {} });
    host = await game.create({ code: CODE, nickname: 'Ada' });
    guest = null;
    sockets = [];
    deleteGame = vi.fn(async () => room.closeAll(GAME_DELETED));
    room = createLiveRoom({ getGame: () => game, getSockets: () => sockets, deleteGame });
  });

  describe('hello', () => {
    it('seats the socket of a key, then sends it the state', async () => {
      const socket = await connect(host.seatKey);

      expect(socket.closed).toBeNull();
      expect(socket.sent).toEqual([{
        type: 'state',
        you: 'red',
        game: game.getGame(),
        players: { red: { nickname: 'Ada', online: true }, yellow: null },
        score: { red: 0, yellow: 0 },
        round: 1,
        rematch: { offeredBy: null },
      }]);
    });

    it('shows the other seat that a player came online', async () => {
      await joinGuest();
      const hostSocket = await connect(host.seatKey);

      const guestSocket = await connect(guest.seatKey);

      expect(getLastSent(hostSocket)).toMatchObject({
        you: 'red',
        players: { red: { online: true }, yellow: { nickname: 'Grace', online: true } },
      });
      expect(getLastSent(guestSocket)).toMatchObject({ type: 'state', you: 'yellow' });
    });

    it('sends the state to a second socket of a seat alone, since the seat was online', async () => {
      await joinGuest();
      const guestSocket = await connect(guest.seatKey);
      const firstHostSocket = await connect(host.seatKey);
      const sentBefore = guestSocket.sent.length;

      const secondHostSocket = await connect(host.seatKey);

      expect(guestSocket.sent).toHaveLength(sentBefore);
      expect(firstHostSocket.sent).toHaveLength(1);
      expect(secondHostSocket.sent).toEqual([expect.objectContaining({ type: 'state', you: 'red' })]);
    });

    it.each([
      ['another type', { type: 'play', column: 4 }],
      ['invalid JSON', '{"type":'],
      ['a message without a type', { seatKey: 'x' }],
    ])('closes a socket whose first message is %s', async (_case, message) => {
      const socket = openSocket();

      await send(socket, message);

      expect(socket.closed).toEqual(HELLO_REQUIRED);
      expect(socket.sent).toEqual([]);
    });

    it.each([
      ['a key of no seat', 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'],
      ['no key', undefined],
      ['a key that is not text', 42],
    ])('closes a socket whose hello gives %s', async (_case, seatKey) => {
      const socket = await connect(seatKey);

      expect(socket.closed).toEqual(SEAT_KEY_INVALID);
      expect(socket.sent).toEqual([]);
    });

    it('closes a socket that gives the key of the guest before the guest joins', async () => {
      const otherGame = new StoredOnlineGame({
        storage: createMapStorage(),
        scheduleDeletion: async () => {},
      });
      await otherGame.create({ code: CODE });
      const otherGuest = await otherGame.join();

      const socket = await connect(otherGuest.seatKey);

      expect(socket.closed).toEqual(SEAT_KEY_INVALID);
    });

    it('refuses a second hello of a seated socket', async () => {
      const socket = await connect(host.seatKey);

      await send(socket, { type: 'hello', seatKey: host.seatKey });

      expect(getLastSent(socket)).toEqual({ type: 'error', code: 'invalid_message' });
    });
  });

  describe('aim', () => {
    let hostSocket;
    let guestSocket;

    beforeEach(async () => {
      await joinGuest();
      hostSocket = await connect(host.seatKey);
      guestSocket = await connect(guest.seatKey);
    });

    it.each([
      ['a column', 4],
      ['no column', null],
    ])('shows the opponent the aim of the player to play, at %s', async (_case, column) => {
      const hostSentBefore = hostSocket.sent.length;

      await send(hostSocket, { type: 'aim', column });

      expect(getLastSent(guestSocket)).toEqual({ type: 'aim', seat: 'red', column });
      expect(hostSocket.sent).toHaveLength(hostSentBefore);
    });

    it('drops the aim of the player who does not play next', async () => {
      const guestSentBefore = guestSocket.sent.length;
      const hostSentBefore = hostSocket.sent.length;

      await send(guestSocket, { type: 'aim', column: 2 });

      expect(guestSocket.sent).toHaveLength(guestSentBefore);
      expect(hostSocket.sent).toHaveLength(hostSentBefore);
    });

    it.each([
      ['a column out of the board', 8],
      ['a column that is not a number', '4'],
      ['no column field', undefined],
    ])('refuses an aim at %s with invalid_column', async (_case, column) => {
      await send(hostSocket, { type: 'aim', column });

      expect(getLastSent(hostSocket)).toEqual({ type: 'error', code: 'invalid_column' });
      expect(getSentTypes(guestSocket)).not.toContain('aim');
    });

    it('shows the aim to every socket of the opponent', async () => {
      const secondGuestSocket = await connect(guest.seatKey);

      await send(hostSocket, { type: 'aim', column: 3 });

      expect(getLastSent(guestSocket)).toEqual({ type: 'aim', seat: 'red', column: 3 });
      expect(getLastSent(secondGuestSocket)).toEqual({ type: 'aim', seat: 'red', column: 3 });
    });
  });

  it('drops an aim before the guest joins', async () => {
    const hostSocket = await connect(host.seatKey);

    await send(hostSocket, { type: 'aim', column: 4 });

    expect(getSentTypes(hostSocket)).toEqual(['state']);
  });

  describe('play', () => {
    let hostSocket;
    let guestSocket;

    beforeEach(async () => {
      await joinGuest();
      hostSocket = await connect(host.seatKey);
      guestSocket = await connect(guest.seatKey);
    });

    it('plays the move of the seat and sends the new state to both seats', async () => {
      await send(hostSocket, { type: 'play', column: 4 });

      const expectedGame = expect.objectContaining({ lastPlayerWhoPlayed: 'red' });
      expect(getLastSent(hostSocket)).toMatchObject({ type: 'state', you: 'red' });
      expect(getLastSent(hostSocket).game).toEqual(expectedGame);
      expect(getLastSent(guestSocket)).toMatchObject({ type: 'state', you: 'yellow' });
      expect(getLastSent(guestSocket).game).toEqual(expectedGame);
    });

    it('plays a game until a seat wins, and counts its win', async () => {
      const socketsBySeat = { red: hostSocket, yellow: guestSocket };

      await readMoves(RED_WINS_MOVES).reduce(
        (previous, { playerId, column }) => previous
          .then(() => send(socketsBySeat[playerId], { type: 'play', column })),
        Promise.resolve(),
      );

      expect(getLastSent(guestSocket)).toMatchObject({
        game: { state: 'won', winner: 'red', endReason: 'alignment' },
        score: { red: 1, yellow: 0 },
      });
    });

    it.each([
      ['a move out of turn', 'guest', { type: 'play', column: 4 }, 'not_your_turn'],
      ['a column out of the board', 'host', { type: 'play', column: 0 }, 'invalid_column'],
      ['a move without a column', 'host', { type: 'play' }, 'invalid_column'],
    ])('refuses %s to its sender alone', async (_case, sender, message, code) => {
      const socketsBySender = { host: hostSocket, guest: guestSocket };
      const senderSocket = socketsBySender[sender];
      const otherSocket = senderSocket === hostSocket ? guestSocket : hostSocket;
      const otherSentBefore = otherSocket.sent.length;

      await send(senderSocket, message);

      expect(getLastSent(senderSocket)).toEqual({ type: 'error', code });
      expect(otherSocket.sent).toHaveLength(otherSentBefore);
    });
  });

  describe('rematch', () => {
    let hostSocket;
    let guestSocket;

    /**
     * Plays the moves of a round from the sockets of their seats.
     * @param {string} moves - The moves, such as `R1 Y2`.
     * @param {{ red: object, yellow: object }} socketsBySeat - The socket of each seat.
     * @returns {Promise<void>} Resolves once every move is played.
     */
    const playRound = (moves, socketsBySeat) => readMoves(moves).reduce(
      (previous, { playerId, column }) => previous
        .then(() => send(socketsBySeat[playerId], { type: 'play', column })),
      Promise.resolve(),
    );

    /**
     * Offers a rematch from the host and accepts it from the guest.
     * @returns {Promise<void>} Resolves once the next round started.
     */
    const agreeOnRematch = async () => {
      await send(hostSocket, { type: 'rematch', action: 'offer' });
      await send(guestSocket, { type: 'rematch', action: 'accept' });
    };

    beforeEach(async () => {
      await joinGuest();
      hostSocket = await connect(host.seatKey);
      guestSocket = await connect(guest.seatKey);
      await playRound(RED_WINS_MOVES, { red: hostSocket, yellow: guestSocket });
    });

    it('sends the offer of a seat to every socket of both seats', async () => {
      const secondGuestSocket = await connect(guest.seatKey);

      await send(hostSocket, { type: 'rematch', action: 'offer' });

      const offer = { type: 'rematch', status: 'offered', by: 'red' };
      expect(getLastSent(hostSocket)).toEqual(offer);
      expect(getLastSent(guestSocket)).toEqual(offer);
      expect(getLastSent(secondGuestSocket)).toEqual(offer);
    });

    it('gives the offer in the state of a socket that comes after it', async () => {
      await send(hostSocket, { type: 'rematch', action: 'offer' });

      const lateSocket = await connect(guest.seatKey);

      expect(getLastSent(lateSocket)).toMatchObject({
        type: 'state', you: 'yellow', rematch: { offeredBy: 'red' },
      });
    });

    it.each([
      ['declines', 'guest', 'decline', 'declined', 'yellow'],
      ['cancels', 'host', 'cancel', 'cancelled', 'red'],
    ])('tells both seats that a seat %s the offer', async (_case, sender, action, status, by) => {
      await send(hostSocket, { type: 'rematch', action: 'offer' });
      const senderSocket = sender === 'host' ? hostSocket : guestSocket;

      await send(senderSocket, { type: 'rematch', action });

      expect(getLastSent(hostSocket)).toEqual({ type: 'rematch', status, by });
      expect(getLastSent(guestSocket)).toEqual({ type: 'rematch', status, by });
    });

    it('starts the next round for both seats, colors and score swapped', async () => {
      await agreeOnRematch();

      expect(getLastSent(hostSocket)).toMatchObject({
        type: 'state',
        you: 'yellow',
        round: 2,
        score: { red: 0, yellow: 1 },
        rematch: { offeredBy: null },
        players: { red: { nickname: 'Grace' }, yellow: { nickname: 'Ada' } },
        game: { state: 'playing', lastPlayerWhoPlayed: 'nobody' },
      });
      expect(getLastSent(guestSocket)).toMatchObject({ type: 'state', you: 'red', round: 2 });
    });

    it('lets the guest play first with red in the next round, and refuses the host', async () => {
      await agreeOnRematch();

      await send(hostSocket, { type: 'play', column: 4 });

      expect(getLastSent(hostSocket)).toEqual({ type: 'error', code: 'not_your_turn' });

      await send(guestSocket, { type: 'aim', column: 3 });
      await send(guestSocket, { type: 'play', column: 3 });

      expect(hostSocket.sent.at(-2)).toEqual({ type: 'aim', seat: 'red', column: 3 });
      expect(getLastSent(hostSocket).game.lastPlayerWhoPlayed).toBe('red');
    });

    it('seats a socket that comes in the next round with its new color', async () => {
      await agreeOnRematch();

      const lateHostSocket = await connect(host.seatKey);
      await playRound(RED_WINS_MOVES, { red: guestSocket, yellow: lateHostSocket });
      await send(lateHostSocket, { type: 'rematch', action: 'offer' });
      await send(guestSocket, { type: 'rematch', action: 'accept' });

      expect(getLastSent(lateHostSocket)).toMatchObject({ you: 'red', round: 3 });
      expect(getLastSent(hostSocket)).toMatchObject({ you: 'red', round: 3 });
      expect(getLastSent(guestSocket))
        .toMatchObject({ you: 'yellow', score: { red: 1, yellow: 1 } });
    });

    it('shows the new seat of a player who goes offline after the swap', async () => {
      await agreeOnRematch();

      closeSocket(hostSocket);

      expect(getLastSent(guestSocket)).toMatchObject({
        you: 'red', players: { red: { online: true }, yellow: { nickname: 'Ada', online: false } },
      });
    });

    it('refuses an offer while the round goes on to its sender alone', async () => {
      await agreeOnRematch();
      const guestSentBefore = guestSocket.sent.length;

      await send(hostSocket, { type: 'rematch', action: 'offer' });

      expect(getLastSent(hostSocket)).toEqual({ type: 'error', code: 'round_not_over' });
      expect(guestSocket.sent).toHaveLength(guestSentBefore);
    });

    it('refuses an unknown action to its sender alone, with invalid_message', async () => {
      const guestSentBefore = guestSocket.sent.length;

      await send(hostSocket, { type: 'rematch', action: 'again' });

      expect(getLastSent(hostSocket)).toEqual({ type: 'error', code: 'invalid_message' });
      expect(guestSocket.sent).toHaveLength(guestSentBefore);
    });

    it('refuses to accept an offer that is not there, with no_rematch_offer', async () => {
      await send(guestSocket, { type: 'rematch', action: 'accept' });

      expect(getLastSent(guestSocket)).toEqual({ type: 'error', code: 'no_rematch_offer' });
      expect(getLastSent(hostSocket)).toMatchObject({ type: 'state', round: 1 });
    });
  });

  describe('quit', () => {
    let hostSocket;
    let hostTabSocket;
    let guestSocket;

    beforeEach(async () => {
      await joinGuest();
      hostSocket = await connect(host.seatKey);
      hostTabSocket = await connect(host.seatKey);
      guestSocket = await connect(guest.seatKey);
      await send(hostSocket, { type: 'play', column: 4 });
      await send(guestSocket, { type: 'play', column: 4 });
    });

    it('closes every socket of the seat that quits, and gives the round to the other seat', async () => {
      const hostSentBefore = hostSocket.sent.length;
      const hostTabSentBefore = hostTabSocket.sent.length;

      await send(hostSocket, { type: 'quit' });

      expect(hostSocket.closed).toEqual(SEAT_QUIT);
      expect(hostTabSocket.closed).toEqual(SEAT_QUIT);
      expect(hostSocket.sent).toHaveLength(hostSentBefore);
      expect(hostTabSocket.sent).toHaveLength(hostTabSentBefore);
      expect(deleteGame).not.toHaveBeenCalled();
      expect(guestSocket.closed).toBeNull();
      expect(getLastSent(guestSocket)).toEqual(expect.objectContaining({
        type: 'state',
        you: 'yellow',
        game: expect.objectContaining({ state: 'won', winner: 'yellow', endReason: 'forfeit' }),
        players: {
          red: { nickname: 'Ada', online: false },
          yellow: { nickname: 'Grace', online: true },
        },
        score: { red: 0, yellow: 1 },
      }));
    });

    it('lets the guest quit too', async () => {
      await send(guestSocket, { type: 'quit' });

      expect(guestSocket.closed).toEqual(SEAT_QUIT);
      expect(hostSocket.closed).toBeNull();
      expect(getLastSent(hostSocket).game).toEqual(expect.objectContaining({
        winner: 'red', endReason: 'forfeit',
      }));
      expect(getLastSent(hostTabSocket)).toEqual(getLastSent(hostSocket));
    });

    it('refuses the key of the player who quit, and gives the forfeit to the other one', async () => {
      await send(hostSocket, { type: 'quit' });

      const returningHostSocket = await connect(host.seatKey);
      const guestTabSocket = await connect(guest.seatKey);

      expect(returningHostSocket.closed).toEqual(SEAT_KEY_INVALID);
      expect(returningHostSocket.sent).toEqual([]);
      expect(getLastSent(guestTabSocket).game.endReason).toBe('forfeit');
    });

    it('sends nothing for the sockets of the seat that quit, which the runtime closes later', async () => {
      await send(hostSocket, { type: 'quit' });
      const guestSentBefore = guestSocket.sent.length;

      await send(hostTabSocket, { type: 'play', column: 5 });
      closeSocket(hostSocket);
      closeSocket(hostTabSocket);

      expect(guestSocket.sent).toHaveLength(guestSentBefore);
      expect(game.getGame().board[5][4]).toBe(0);
    });

    it('refuses a quit once the round is over with game_over, to its socket alone', async () => {
      await send(hostSocket, { type: 'play', column: 1 });
      await send(guestSocket, { type: 'play', column: 2 });
      await send(hostSocket, { type: 'play', column: 1 });
      await send(guestSocket, { type: 'play', column: 2 });
      await send(hostSocket, { type: 'play', column: 1 });
      await send(guestSocket, { type: 'play', column: 2 });
      await send(hostSocket, { type: 'play', column: 1 });
      const guestSentBefore = guestSocket.sent.length;

      await send(guestSocket, { type: 'quit' });

      expect(getLastSent(guestSocket)).toEqual({ type: 'error', code: 'game_over' });
      expect(guestSocket.closed).toBeNull();
      expect(guestSocket.sent).toHaveLength(guestSentBefore + 1);
      expect(getLastSent(hostSocket).game.endReason).toBe('alignment');
    });
  });

  it('deletes the game that the host quits before the guest joins, and closes its tabs', async () => {
    const hostSocket = await connect(host.seatKey);
    const hostTabSocket = await connect(host.seatKey);
    const hostTabSentBefore = hostTabSocket.sent.length;

    await send(hostSocket, { type: 'quit' });

    expect(deleteGame).toHaveBeenCalledOnce();
    expect(game.isCreated()).toBe(false);
    expect(hostSocket.closed).toEqual(GAME_DELETED);
    expect(hostTabSocket.closed).toEqual(GAME_DELETED);
    expect(hostTabSocket.sent).toHaveLength(hostTabSentBefore);
  });

  it.each([
    ['no hello', [], HELLO_REQUIRED],
    ['a wrong key', [{ type: 'hello', seatKey: 'A'.repeat(43) }], SEAT_KEY_INVALID],
    ['no key', [{ type: 'hello' }], SEAT_KEY_INVALID],
    ['the code as its key', [{ type: 'hello', seatKey: CODE }], SEAT_KEY_INVALID],
  ])('deletes nothing for the quit of a socket with %s', async (_case, messagesBefore, expectedClose) => {
    const socket = openSocket();
    await messagesBefore.reduce(
      (previous, message) => previous.then(() => send(socket, message)),
      Promise.resolve(),
    );

    await send(socket, { type: 'quit' });

    expect(socket.closed).toEqual(expectedClose);
    expect(deleteGame).not.toHaveBeenCalled();
    expect(game.isCreated()).toBe(true);
    expect(await game.findSeat(host.seatKey)).toBe('red');
  });

  it('refuses a move before the guest joins, with waiting_for_opponent', async () => {
    const hostSocket = await connect(host.seatKey);

    await send(hostSocket, { type: 'play', column: 4 });

    expect(getLastSent(hostSocket)).toEqual({ type: 'error', code: 'waiting_for_opponent' });
  });

  it.each([
    ['an unknown type', { type: 'chat', text: 'hi' }],
    ['invalid JSON', 'not json'],
    ['a binary message', new ArrayBuffer(4)],
  ])('refuses %s of a seated socket with invalid_message', async (_case, message) => {
    const socket = await connect(host.seatKey);

    await room.receive({
      socket,
      message: message instanceof ArrayBuffer || typeof message === 'string'
        ? message
        : JSON.stringify(message),
    });

    expect(getLastSent(socket)).toEqual({ type: 'error', code: 'invalid_message' });
    expect(socket.closed).toBeNull();
  });

  describe('leave', () => {
    let hostSocket;
    let guestSocket;

    beforeEach(async () => {
      await joinGuest();
      hostSocket = await connect(host.seatKey);
      guestSocket = await connect(guest.seatKey);
    });

    it('shows the other seat that a player went offline with their last socket', () => {
      closeSocket(guestSocket);

      expect(getLastSent(hostSocket).players).toEqual({
        red: { nickname: 'Ada', online: true },
        yellow: { nickname: 'Grace', online: false },
      });
    });

    it('sends nothing while the player keeps another socket open', async () => {
      const secondGuestSocket = await connect(guest.seatKey);
      const hostSentBefore = hostSocket.sent.length;

      closeSocket(guestSocket);

      expect(hostSocket.sent).toHaveLength(hostSentBefore);
      expect(room.getOnlineSeats()).toEqual(new Set(['red', 'yellow']));
      closeSocket(secondGuestSocket);
      expect(getLastSent(hostSocket).players.yellow.online).toBe(false);
    });

    it('counts the socket that closes as offline while the runtime still lists it', () => {
      const guestSentBefore = guestSocket.sent.length;

      room.leave(guestSocket);

      expect(getLastSent(hostSocket).players.yellow.online).toBe(false);
      expect(guestSocket.sent).toHaveLength(guestSentBefore);
    });

    it('sends nothing when a socket closes before its hello', () => {
      const socket = openSocket();
      const hostSentBefore = hostSocket.sent.length;

      closeSocket(socket);

      expect(hostSocket.sent).toHaveLength(hostSentBefore);
    });

    it('keeps sending to the other sockets when one of them closed meanwhile', async () => {
      guestSocket.closed = { code: 1006, reason: '' };

      await send(hostSocket, { type: 'play', column: 4 });

      expect(getLastSent(hostSocket).game.lastPlayerWhoPlayed).toBe('red');
    });
  });

  it('sends nothing when a seated socket closes after the game was deleted', async () => {
    await joinGuest();
    const hostSocket = await connect(host.seatKey);
    const guestSocket = await connect(guest.seatKey);
    const hostSentBefore = hostSocket.sent.length;
    game = new StoredOnlineGame({ storage: createMapStorage(), scheduleDeletion: async () => {} });

    expect(() => closeSocket(guestSocket)).not.toThrow();
    expect(hostSocket.sent).toHaveLength(hostSentBefore);
  });

  it('closes every socket, seated or not, when the game is deleted', async () => {
    const hostSocket = await connect(host.seatKey);
    const newSocket = openSocket();
    const closedSocket = openSocket();
    closedSocket.closed = { code: 1000, reason: '' };

    room.closeAll(GAME_DELETED);

    expect(hostSocket.closed).toEqual(GAME_DELETED);
    expect(newSocket.closed).toEqual(GAME_DELETED);
    expect(closedSocket.closed).toEqual({ code: 1000, reason: '' });
  });
});
