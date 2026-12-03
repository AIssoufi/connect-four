const Engine = require('../app/engine');
const GameError = require('../app/GameError');
const { GAME_STATES, NO_WINNER, ERROR_CODES } = require('../app/constants');
const { GAME_TTL_MS } = require('./constants');
const {
  ONLINE_GAME_STORAGE_KEY, HOST_SEAT, GUEST_SEAT, FIRST_ROUND, END_REASONS, LIVE_ERROR_CODES,
} = require('./onlineConstants');
const { createSeatKey, hashSeatKey } = require('./seatKeys');

/** Why a round ended, by the state of the engine at its end. */
const END_REASONS_BY_STATE = Object.freeze({
  [GAME_STATES.WON]: END_REASONS.ALIGNMENT,
  [GAME_STATES.DRAW]: END_REASONS.DRAW,
});

/**
 * @typedef {object} Seat
 * @property {string} keyHash - The hash of the key of the seat. See `hashSeatKey()`.
 * @property {string | null} nickname - The nickname of its player, `null` when they gave none.
 */

/**
 * @typedef {object} OnlineGameRecord
 * @property {string} code - The code of the game, which names its Durable Object.
 * @property {{ red: Seat, yellow: Seat | null }} seats - The seats, `yellow` empty until the
 *   guest joins.
 * @property {Array<{ seat: string, column: number }>} moves - The moves, in the order played.
 */

/**
 * One online game, saved in a key-value storage so that it outlives the Durable Object that
 * holds it: its code, its two seats and its moves, which a new instance plays again. Its
 * creation, the join of its guest and each move schedule its deletion `GAME_TTL_MS` later.
 *
 * A Durable Object may deliver another event while a method waits, such as while it hashes a
 * key. So each method that changes the game checks it after its last wait, then saves the change
 * at once, before it schedules the deletion: two joins can never take the same seat.
 */
class StoredOnlineGame {
  /**
   * @param {object} params
   * @param {{ get: (key: string) => unknown, put: (key: string, value: unknown) => void }}
   *   params.storage - A synchronous key-value storage, such as `ctx.storage.kv`.
   * @param {(time: number) => Promise<void>} params.scheduleDeletion - Schedules the deletion of
   *   the game at a time in ms since the epoch, such as `ctx.storage.setAlarm`.
   * @param {() => number} [params.now] - Gives the current time in ms since the epoch. Defaults
   *   to `Date.now`.
   */
  constructor({ storage, scheduleDeletion, now = Date.now }) {
    this.storage = storage;
    this.scheduleDeletion = scheduleDeletion;
    this.now = now;
    /** @type {OnlineGameRecord | undefined} */
    this.record = storage.get(ONLINE_GAME_STORAGE_KEY);
    this.engine = new Engine();
    if (this.isCreated()) {
      this.record.moves.forEach(({ seat, column }) => this.engine.play({ playerId: seat, column }));
    }
  }

  /** @returns {boolean} `true` once `create()` has run, until the game is deleted. */
  isCreated() {
    return this.record !== undefined;
  }

  /** @returns {boolean} `true` once the guest has taken the yellow seat. */
  hasGuest() {
    return this.isCreated() && this.record.seats[GUEST_SEAT] !== null;
  }

  /**
   * Saves a new state of the game.
   * @param {OnlineGameRecord} record - The new state.
   */
  save(record) {
    this.record = record;
    this.storage.put(ONLINE_GAME_STORAGE_KEY, record);
  }

  /** @returns {Promise<void>} Resolves once the deletion is moved to `GAME_TTL_MS` from now. */
  postponeDeletion() {
    return this.scheduleDeletion(this.now() + GAME_TTL_MS);
  }

  /**
   * Creates the game, with its host in the red seat.
   * @param {object} params
   * @param {string} params.code - The code of the game.
   * @param {string | null} [params.nickname] - The nickname of the host.
   * @returns {Promise<{ seat: string, seatKey: string } | null>} The seat of the host and its
   *   key, or `null` when this object already holds a game, so that the code is taken.
   */
  async create({ code, nickname = null }) {
    const seatKey = createSeatKey();
    const keyHash = await hashSeatKey(seatKey);
    if (this.isCreated()) {
      return null;
    }

    this.save({
      code,
      seats: { [HOST_SEAT]: { keyHash, nickname }, [GUEST_SEAT]: null },
      moves: [],
    });
    this.engine = new Engine();
    await this.postponeDeletion();

    return { seat: HOST_SEAT, seatKey };
  }

  /**
   * Gives the yellow seat to a guest.
   * @param {object} [params]
   * @param {string | null} [params.nickname] - The nickname of the guest.
   * @returns {Promise<{ seat: string, seatKey: string } | { refusal: { code: string } } | null>}
   *   The seat of the guest and its key, `game_full` when a guest already joined, or `null` when
   *   no game was created.
   */
  async join({ nickname = null } = {}) {
    const seatKey = createSeatKey();
    const keyHash = await hashSeatKey(seatKey);
    if (!this.isCreated()) {
      return null;
    }

    if (this.hasGuest()) {
      return { refusal: { code: ERROR_CODES.GAME_FULL } };
    }

    this.save({
      ...this.record,
      seats: { ...this.record.seats, [GUEST_SEAT]: { keyHash, nickname } },
    });
    await this.postponeDeletion();

    return { seat: GUEST_SEAT, seatKey };
  }

  /**
   * Finds the seat of a key.
   * @param {unknown} seatKey - The key that a client sent.
   * @returns {Promise<string | null>} The seat, `red` or `yellow`, or `null` for a key of no seat
   *   of this game.
   */
  async findSeat(seatKey) {
    if (typeof seatKey !== 'string') {
      return null;
    }

    const keyHash = await hashSeatKey(seatKey);
    const seats = this.isCreated() ? this.record.seats : {};

    return Object.keys(seats).find((seat) => seats[seat]?.keyHash === keyHash) ?? null;
  }

  /**
   * Describes the players, for the summary and the live state.
   * @param {Set<string>} [onlineSeats] - The seats that have a live socket open.
   * @returns {{ red: object, yellow: object | null }} The nickname of each player and whether
   *   it is online; `yellow` is `null` until the guest joins.
   */
  getPlayers(onlineSeats = new Set()) {
    const describe = (seat) => {
      const seatRecord = this.record.seats[seat];
      if (!seatRecord) {
        return null;
      }

      return { nickname: seatRecord.nickname, online: onlineSeats.has(seat) };
    };

    return { [HOST_SEAT]: describe(HOST_SEAT), [GUEST_SEAT]: describe(GUEST_SEAT) };
  }

  /**
   * Describes the game for a visitor who has its code, such as the guest before joining.
   * @param {Set<string>} [onlineSeats] - The seats that have a live socket open.
   * @returns {{ code: string, state: string, players: object } | null} The code, the state of
   *   the game and its players, or `null` when no game was created.
   */
  getSummary(onlineSeats) {
    if (!this.isCreated()) {
      return null;
    }

    return {
      code: this.record.code,
      state: this.engine.getStatus().state,
      players: this.getPlayers(onlineSeats),
    };
  }

  /**
   * Gives the game as the local API does, plus why it ended.
   * @returns {object} The status of `Engine.getStatus()`, with `endReason`, one of
   *   `END_REASONS`, or `null` while the game goes on.
   */
  getGame() {
    const status = this.engine.getStatus();

    return { ...status, endReason: END_REASONS_BY_STATE[status.state] ?? null };
  }

  /** @returns {{ red: number, yellow: number }} The rounds that each seat won. */
  getScore() {
    const { winner } = this.engine.getStatus();
    const countWin = (seat) => (winner !== NO_WINNER && winner === seat ? 1 : 0);

    return { [HOST_SEAT]: countWin(HOST_SEAT), [GUEST_SEAT]: countWin(GUEST_SEAT) };
  }

  /** @returns {number} The number of the round being played. */
  // eslint-disable-next-line class-methods-use-this
  getRound() {
    return FIRST_ROUND;
  }

  /**
   * Tells whether a seat plays next.
   * @param {string} seat - The seat.
   * @returns {boolean} `true` while the game goes on, both seats are taken and the seat plays
   *   next.
   */
  isTurnOf(seat) {
    const isPlaying = this.engine.getStatus().state === GAME_STATES.PLAYING;

    return isPlaying && this.hasGuest() && this.engine.isYourTurn(seat);
  }

  /**
   * Plays a move of a seat, then saves it.
   * @param {object} params
   * @param {string} params.seat - The seat that plays, as its key proved it.
   * @param {unknown} params.column - The column, from 1 (left) to 7.
   * @returns {Promise<{ game: object } | { refusal: { code: string, message?: string } } | null>}
   *   The game after the move, the code of the rule it breaks (the game does not change then),
   *   or `null` when no game was created.
   * @throws {Error} Any error of the engine that is not a `GameError`.
   */
  async play({ seat, column }) {
    if (!this.isCreated()) {
      return null;
    }

    if (!this.hasGuest()) {
      return { refusal: { code: LIVE_ERROR_CODES.WAITING_FOR_OPPONENT } };
    }

    try {
      this.engine.play({ playerId: seat, column });
    } catch (error) {
      const isBrokenRule = error instanceof GameError;
      if (!isBrokenRule) {
        throw error;
      }

      return { refusal: { code: error.code, message: error.message } };
    }

    this.save({ ...this.record, moves: [...this.record.moves, { seat, column }] });
    await this.postponeDeletion();

    return { game: this.getGame() };
  }
}

module.exports = StoredOnlineGame;
