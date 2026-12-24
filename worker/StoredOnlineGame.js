const Engine = require('../app/engine');
const GameError = require('../app/GameError');
const {
  GAME_STATES, NO_WINNER, ERROR_CODES, PLAYER_IDS,
} = require('../app/constants');
const { GAME_TTL_MS } = require('./constants');
const {
  ONLINE_GAME_STORAGE_KEY, HOST_SEAT, GUEST_SEAT, FIRST_ROUND, NO_WINS, REMATCH_ACTIONS,
  REMATCH_STATUSES, END_REASONS, LIVE_ERROR_CODES,
} = require('./onlineConstants');
const { createSeatKey, hashSeatKey } = require('./seatKeys');

/** Why a round ended, by the state of the engine at its end. */
const END_REASONS_BY_STATE = Object.freeze({
  [GAME_STATES.WON]: END_REASONS.ALIGNMENT,
  [GAME_STATES.DRAW]: END_REASONS.DRAW,
});

/**
 * Swaps the values of the two seats, such as the seats themselves or the rounds they won, as the
 * colors of the players swap at each new round.
 * @template T
 * @param {{ red: T, yellow: T }} bySeat - A value for each seat.
 * @returns {{ red: T, yellow: T }} The value of red for yellow, and the other way round.
 */
const swapSeats = (bySeat) => ({
  [PLAYER_IDS.RED]: bySeat[PLAYER_IDS.YELLOW],
  [PLAYER_IDS.YELLOW]: bySeat[PLAYER_IDS.RED],
});

/**
 * Gives the other seat.
 * @param {string} seat - A seat.
 * @returns {string} `yellow` for `red`, `red` for any other value.
 */
const getOtherSeat = (seat) => (seat === PLAYER_IDS.RED ? PLAYER_IDS.YELLOW : PLAYER_IDS.RED);

/**
 * @typedef {object} Seat
 * @property {string | null} keyHash - The hash of the key of the seat, `null` once its player
 *   quit the game. See `hashSeatKey()`.
 * @property {string | null} nickname - The nickname of its player, `null` when they gave none.
 */

/**
 * @typedef {object} OnlineGameRecord
 * @property {string} code - The code of the game, which names its Durable Object.
 * @property {{ red: Seat, yellow: Seat | null }} seats - The seats, `yellow` empty until the
 *   guest joins.
 * @property {Array<{ seat: string, column: number }>} moves - The moves of the round, in the
 *   order played.
 * @property {number} [round] - The number of the round, from `FIRST_ROUND`. A game saved before
 *   the rematches has none: it plays its first round.
 * @property {{ red: number, yellow: number }} [wins] - The rounds that each seat won before this
 *   one, `NO_WINS` when the record has none.
 * @property {string | null} [rematchOfferedBy] - The seat that offered a rematch, `null` or
 *   missing when none did.
 * @property {string | null} [quitBy] - The seat whose player quit the game, which the other
 *   seat won by forfeit, `null` or missing while nobody quit.
 */

/**
 * One online game, saved in a key-value storage so that it outlives the Durable Object that
 * holds it: its code, its two seats and the moves of its round, which a new instance plays
 * again. Its creation, the join of its guest, each move and each step of a rematch schedule its
 * deletion `GAME_TTL_MS` later.
 *
 * A seat is a color. Once a round is over, both seats can agree on a rematch: the next round
 * starts on the same code with the players swapped, so the guest plays red and starts, and the
 * rounds that each player won follow them.
 *
 * During a round, a player may quit the game: the other seat wins the round by forfeit, the key
 * of the player who quit stops working, and the game takes no more moves and no rematch. Before
 * the guest joins, the host who quits cancels the invitation, which deletes the game.
 *
 * A Durable Object may deliver another event while a method waits, such as while it hashes a
 * key. So each method that changes the game checks it after its last wait, then saves the change
 * at once, before it schedules the deletion: two joins can never take the same seat. `create()`
 * alone schedules first, so that a game whose deletion cannot be scheduled is never saved.
 */
class StoredOnlineGame {
  /**
   * @param {object} params
   * @param {{ get: (key: string) => unknown, put: (key: string, value: unknown) => void,
   *   delete: (key: string) => unknown }} params.storage - A synchronous key-value storage, such
   *   as `ctx.storage.kv`.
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

  /**
   * Deletes the game at once, in memory and in the storage: it then answers as one that was never
   * created. A join or a creation that waits, such as for the hash of its key, finds no game when
   * it goes on, so it cannot save the deleted one again.
   */
  delete() {
    this.record = undefined;
    this.engine = new Engine();
    this.storage.delete(ONLINE_GAME_STORAGE_KEY);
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

    await this.postponeDeletion();
    // Another creation may have saved its game during the wait.
    if (this.isCreated()) {
      return null;
    }

    this.save({
      code,
      seats: { [HOST_SEAT]: { keyHash, nickname }, [GUEST_SEAT]: null },
      moves: [],
      round: FIRST_ROUND,
      wins: NO_WINS,
      rematchOfferedBy: null,
      quitBy: null,
    });
    this.engine = new Engine();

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
      state: this.getGame().state,
      players: this.getPlayers(onlineSeats),
    };
  }

  /** @returns {string | null} The seat whose player quit the game, `null` while nobody quit. */
  getQuitter() {
    return this.record?.quitBy ?? null;
  }

  /**
   * Gives the game as the local API does, plus why it ended. Once a player quit, the round is
   * won by the other seat, without a winning line.
   * @returns {object} The status of `Engine.getStatus()`, with `endReason`, one of
   *   `END_REASONS`, or `null` while the game goes on.
   */
  getGame() {
    const status = this.engine.getStatus();
    const quitter = this.getQuitter();
    if (quitter !== null) {
      return {
        ...status,
        state: GAME_STATES.WON,
        winner: getOtherSeat(quitter),
        winningCells: [],
        endReason: END_REASONS.FORFEIT,
      };
    }

    return { ...status, endReason: END_REASONS_BY_STATE[status.state] ?? null };
  }

  /**
   * @returns {{ red: number, yellow: number }} The rounds that the player of each seat won, this
   *   one included once it is won.
   */
  getScore() {
    const wins = this.record?.wins ?? NO_WINS;
    const { winner } = this.getGame();
    const countWins = (seat) => wins[seat] + (winner !== NO_WINNER && winner === seat ? 1 : 0);

    return {
      [PLAYER_IDS.RED]: countWins(PLAYER_IDS.RED),
      [PLAYER_IDS.YELLOW]: countWins(PLAYER_IDS.YELLOW),
    };
  }

  /** @returns {number} The number of the round being played, or that ended last. */
  getRound() {
    return this.record?.round ?? FIRST_ROUND;
  }

  /**
   * Finds the seat that a player holds now, from the seat they held in an earlier round: the
   * colors swap at each new round.
   * @param {object} params
   * @param {string} params.seat - The seat held then.
   * @param {number} [params.round] - That round. Defaults to the first one.
   * @returns {string} The seat held now.
   * @example game.getCurrentSeat({ seat: 'red', round: 1 }) // 'yellow' in round 2
   */
  getCurrentSeat({ seat, round = FIRST_ROUND }) {
    const hasSwapped = (this.getRound() - round) % 2 !== 0;

    return hasSwapped ? getOtherSeat(seat) : seat;
  }

  /** @returns {{ offeredBy: string | null }} The seat that offered a rematch, `null` for none. */
  getRematch() {
    return { offeredBy: this.record?.rematchOfferedBy ?? null };
  }

  /** @returns {boolean} `true` once the round is won or a draw, until the next one starts. */
  isRoundOver() {
    return this.hasGuest() && this.getGame().state !== GAME_STATES.PLAYING;
  }

  /**
   * Tells whether a seat plays next.
   * @param {string} seat - The seat.
   * @returns {boolean} `true` while the game goes on, both seats are taken and the seat plays
   *   next.
   */
  isTurnOf(seat) {
    const isPlaying = this.getGame().state === GAME_STATES.PLAYING;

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

    if (this.getQuitter() !== null) {
      return { refusal: { code: ERROR_CODES.GAME_OVER } };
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

  /**
   * Starts the next round: an empty board, the players swapped between the seats with the rounds
   * they won, the result of the round that ended added to them, and no offer left.
   */
  startNextRound() {
    const { seats } = this.record;
    this.save({
      ...this.record,
      seats: swapSeats(seats),
      wins: swapSeats(this.getScore()),
      moves: [],
      round: this.getRound() + 1,
      rematchOfferedBy: null,
    });
    this.engine = new Engine();
  }

  /**
   * Runs a step of the rematch of a seat, once the round is over. An offer made while the other
   * seat offered already counts as its acceptance, and a second offer of the same seat changes
   * nothing.
   * @param {object} params
   * @param {string} params.seat - The seat, as its key proved it.
   * @param {unknown} params.action - One of `REMATCH_ACTIONS`.
   * @returns {Promise<{ status: string } | { refusal: { code: string } } | null>} The change, one
   *   of `REMATCH_STATUSES`, the code of the rule that the step breaks (the game does not change
   *   then), or `null` when no game was created.
   */
  async rematch({ seat, action }) {
    if (!this.isCreated()) {
      return null;
    }

    if (!Object.values(REMATCH_ACTIONS).includes(action)) {
      return { refusal: { code: LIVE_ERROR_CODES.INVALID_MESSAGE } };
    }

    if (this.getQuitter() !== null) {
      return { refusal: { code: ERROR_CODES.GAME_OVER } };
    }

    if (!this.isRoundOver()) {
      return { refusal: { code: LIVE_ERROR_CODES.ROUND_NOT_OVER } };
    }

    const { offeredBy } = this.getRematch();
    const isOpponentOffer = offeredBy !== null && offeredBy !== seat;
    const isOwnOffer = offeredBy === seat;
    const isAnswer = action === REMATCH_ACTIONS.ACCEPT || action === REMATCH_ACTIONS.DECLINE;
    const hasNoOfferToAnswer = isAnswer && !isOpponentOffer;
    const hasNoOfferToCancel = action === REMATCH_ACTIONS.CANCEL && !isOwnOffer;
    if (hasNoOfferToAnswer || hasNoOfferToCancel) {
      return { refusal: { code: LIVE_ERROR_CODES.NO_REMATCH_OFFER } };
    }

    const status = this.applyRematchStep({ seat, action, isOpponentOffer });
    await this.postponeDeletion();

    return { status };
  }

  /**
   * Ends the game for good on the quit of a seat. During a round, the other seat wins it by
   * forfeit, and the key of the seat that quit stops working. Before the guest joins, the host
   * cancels the invitation: the game is deleted. The check of the guest and the deletion run
   * without a wait between them, so a game that a guest joined is never deleted here.
   * @param {object} params
   * @param {string} params.seat - The seat that quits, as its key proved it.
   * @returns {Promise<{ game: object } | { isCancelled: true } | { refusal: { code: string } }
   *   | null>} The game won by the other seat, `isCancelled` when the quit deleted a game without
   *   a guest, `game_over` once the round is over (the game does not change then), or `null` when
   *   no game was created.
   */
  async quit({ seat }) {
    if (!this.isCreated()) {
      return null;
    }

    if (!this.hasGuest()) {
      this.delete();
      return { isCancelled: true };
    }

    if (this.isRoundOver()) {
      return { refusal: { code: ERROR_CODES.GAME_OVER } };
    }

    const { seats } = this.record;
    this.save({
      ...this.record,
      seats: { ...seats, [seat]: { ...seats[seat], keyHash: null } },
      quitBy: seat,
    });
    await this.postponeDeletion();

    return { game: this.getGame() };
  }

  /**
   * Saves a step of the rematch that `rematch()` checked.
   * @param {object} params
   * @param {string} params.seat - The seat that takes the step.
   * @param {string} params.action - One of `REMATCH_ACTIONS`.
   * @param {boolean} params.isOpponentOffer - Whether the other seat offered a rematch.
   * @returns {string} The change, one of `REMATCH_STATUSES`.
   */
  applyRematchStep({ seat, action, isOpponentOffer }) {
    const isAgreement = action === REMATCH_ACTIONS.ACCEPT
      || (action === REMATCH_ACTIONS.OFFER && isOpponentOffer);
    if (isAgreement) {
      this.startNextRound();
      return REMATCH_STATUSES.STARTED;
    }

    if (action === REMATCH_ACTIONS.OFFER) {
      this.save({ ...this.record, rematchOfferedBy: seat });
      return REMATCH_STATUSES.OFFERED;
    }

    this.save({ ...this.record, rematchOfferedBy: null });

    return action === REMATCH_ACTIONS.DECLINE
      ? REMATCH_STATUSES.DECLINED
      : REMATCH_STATUSES.CANCELLED;
  }
}

module.exports = StoredOnlineGame;
