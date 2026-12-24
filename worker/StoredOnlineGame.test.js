import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import StoredOnlineGame from './StoredOnlineGame';
import Engine from '../app/engine';
import { createMapStorage } from './testDoubles';
import { hashSeatKey } from './seatKeys';
import { DRAW_MOVES, RED_WINS_MOVES, readMoves } from '../app/testMoves';
import { GAME_TTL_MS } from './constants';
import { ONLINE_GAME_STORAGE_KEY } from './onlineConstants';

const CODE = 'K7M2QX';
const NEW_GAME = { ...new Engine().getStatus(), endReason: null };
/** Time of the fake clock when a test starts, in ms since the epoch. */
const START_TIME_MS = Date.UTC(2026, 11, 3);
const ONE_HOUR_MS = 60 * 60 * 1000;
const SEAT_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Plays moves written as `R1 Y2` in an online game, one after the other, each by the seat of its
 * player.
 * @param {object} params
 * @param {StoredOnlineGame} params.game - The game to play.
 * @param {string} params.moves - The moves, separated by spaces.
 * @returns {Promise<object>} The result of the last move.
 */
const playMoves = ({ game, moves }) => readMoves(moves).reduce(
  (previous, { playerId, column }) => previous.then(() => game.play({ seat: playerId, column })),
  Promise.resolve(),
);

describe('StoredOnlineGame', () => {
  let storage;
  let scheduleDeletion;
  let currentTimeMs;

  /**
   * Builds a game over the storage, the deletion schedule and the fake clock of the test.
   * @returns {StoredOnlineGame} The game.
   */
  const createGame = () => new StoredOnlineGame({
    storage,
    scheduleDeletion,
    now: () => currentTimeMs,
  });

  /**
   * Creates a game, then gives its yellow seat to a guest.
   * @returns {Promise<{ game: StoredOnlineGame, host: object, guest: object }>} The game and
   *   both seats with their keys.
   */
  const createFullGame = async () => {
    const game = createGame();
    const host = await game.create({ code: CODE, nickname: 'Ada' });
    const guest = await game.join({ nickname: 'Grace' });

    return { game, host, guest };
  };

  beforeEach(() => {
    storage = createMapStorage();
    scheduleDeletion = vi.fn(async () => {});
    currentTimeMs = START_TIME_MS;
  });

  describe('before its creation', () => {
    it('has no game, no seat and no summary', async () => {
      const game = createGame();

      expect(game.isCreated()).toBe(false);
      expect(game.hasGuest()).toBe(false);
      expect(game.getSummary()).toBeNull();
      expect(await game.findSeat('any key')).toBeNull();
    });

    it('refuses a join and a move, and saves and schedules nothing', async () => {
      const game = createGame();

      expect(await game.join({ nickname: 'Grace' })).toBeNull();
      expect(await game.play({ seat: 'red', column: 4 })).toBeNull();
      expect(storage.get(ONLINE_GAME_STORAGE_KEY)).toBeUndefined();
      expect(scheduleDeletion).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('gives the red seat and its key to the host', async () => {
      const host = await createGame().create({ code: CODE, nickname: 'Ada' });

      expect(host).toEqual({ seat: 'red', seatKey: expect.stringMatching(SEAT_KEY_PATTERN) });
    });

    it('saves the code, the hash of the key and the nickname, never the key', async () => {
      const { seatKey } = await createGame().create({ code: CODE, nickname: 'Ada' });

      const record = storage.get(ONLINE_GAME_STORAGE_KEY);

      expect(record).toEqual({
        code: CODE,
        seats: { red: { keyHash: await hashSeatKey(seatKey), nickname: 'Ada' }, yellow: null },
        moves: [],
        round: 1,
        wins: { red: 0, yellow: 0 },
        rematchOfferedBy: null,
        quitBy: null,
      });
      expect(JSON.stringify(record)).not.toContain(seatKey);
    });

    it('keeps a host without a nickname as null', async () => {
      const game = createGame();
      await game.create({ code: CODE });

      expect(game.getPlayers().red).toEqual({ nickname: null, online: false });
    });

    it('schedules the deletion of the game 7 days later', async () => {
      await createGame().create({ code: CODE });

      expect(scheduleDeletion).toHaveBeenCalledExactlyOnceWith(START_TIME_MS + GAME_TTL_MS);
    });

    it('refuses a second creation, which keeps the first host', async () => {
      const game = createGame();
      const host = await game.create({ code: CODE, nickname: 'Ada' });

      expect(await game.create({ code: CODE, nickname: 'Eve' })).toBeNull();
      expect(await game.findSeat(host.seatKey)).toBe('red');
      expect(game.getPlayers().red.nickname).toBe('Ada');
      expect(scheduleDeletion).toHaveBeenCalledOnce();
    });

    it('saves no game when the creation cannot schedule its deletion', async () => {
      const scheduleError = new Error('Alarm not set');
      scheduleDeletion.mockRejectedValueOnce(scheduleError);
      const game = createGame();

      await expect(game.create({ code: CODE, nickname: 'Ada' })).rejects.toThrow(scheduleError);
      expect(storage.get(ONLINE_GAME_STORAGE_KEY)).toBeUndefined();
      expect(game.isCreated()).toBe(false);
    });

    it('keeps the game that another creation saved while this one scheduled its deletion', async () => {
      const game = createGame();
      let rival;
      scheduleDeletion.mockImplementationOnce(async () => {
        rival = await game.create({ code: CODE, nickname: 'Eve' });
      });

      expect(await game.create({ code: CODE, nickname: 'Ada' })).toBeNull();
      expect(await game.findSeat(rival.seatKey)).toBe('red');
      expect(game.getPlayers().red.nickname).toBe('Eve');
    });

    it('creates a single game when two creations come together', async () => {
      const game = createGame();

      const results = await Promise.all([
        game.create({ code: CODE, nickname: 'Ada' }),
        game.create({ code: CODE, nickname: 'Eve' }),
      ]);

      expect(results.filter(Boolean)).toHaveLength(1);
      expect(await game.findSeat(results.find(Boolean).seatKey)).toBe('red');
    });

    it('starts an empty game, where red plays first once the guest joins', async () => {
      const { game } = await createFullGame();

      expect(game.getGame()).toEqual(NEW_GAME);
      expect(game.isTurnOf('red')).toBe(true);
      expect(game.isTurnOf('yellow')).toBe(false);
    });
  });

  describe('join', () => {
    it('gives the yellow seat and its key to the guest', async () => {
      const { guest } = await createFullGame();

      expect(guest).toEqual({ seat: 'yellow', seatKey: expect.stringMatching(SEAT_KEY_PATTERN) });
    });

    it('saves the guest and moves the deletion to 7 days after the join', async () => {
      const game = createGame();
      await game.create({ code: CODE });
      currentTimeMs += ONE_HOUR_MS;

      const { seatKey } = await game.join({ nickname: 'Grace' });

      expect(storage.get(ONLINE_GAME_STORAGE_KEY).seats.yellow)
        .toEqual({ keyHash: await hashSeatKey(seatKey), nickname: 'Grace' });
      expect(scheduleDeletion).toHaveBeenLastCalledWith(START_TIME_MS + ONE_HOUR_MS + GAME_TTL_MS);
      expect(game.hasGuest()).toBe(true);
    });

    it('keeps a guest without a nickname as null', async () => {
      const game = createGame();
      await game.create({ code: CODE });

      await game.join();

      expect(game.getPlayers().yellow).toEqual({ nickname: null, online: false });
    });

    it('refuses a second guest with game_full, and keeps the first one', async () => {
      const { game, guest } = await createFullGame();

      expect(await game.join({ nickname: 'Eve' })).toEqual({ refusal: { code: 'game_full' } });
      expect(await game.findSeat(guest.seatKey)).toBe('yellow');
      expect(game.getPlayers().yellow.nickname).toBe('Grace');
    });

    it('gives the yellow seat to one guest only when two joins come together', async () => {
      const game = createGame();
      await game.create({ code: CODE });

      const results = await Promise.all([
        game.join({ nickname: 'Grace' }),
        game.join({ nickname: 'Eve' }),
      ]);
      const seated = results.filter((result) => result.seat);

      expect(seated).toHaveLength(1);
      expect(results).toContainEqual({ refusal: { code: 'game_full' } });
      expect(await game.findSeat(seated[0].seatKey)).toBe('yellow');
    });
  });

  describe('findSeat', () => {
    it('finds the seat of each key', async () => {
      const { game, host, guest } = await createFullGame();

      expect(await game.findSeat(host.seatKey)).toBe('red');
      expect(await game.findSeat(guest.seatKey)).toBe('yellow');
    });

    it.each([
      ['a key of no seat', 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'],
      ['an empty key', ''],
      ['a number', 42],
      ['null', null],
      ['undefined', undefined],
      ['an object', { seatKey: 'x' }],
    ])('finds no seat for %s', async (_case, seatKey) => {
      const { game } = await createFullGame();

      expect(await game.findSeat(seatKey)).toBeNull();
    });

    it('finds no seat for the hash of a key, which the storage holds', async () => {
      const { game } = await createFullGame();
      const { keyHash } = storage.get(ONLINE_GAME_STORAGE_KEY).seats.red;

      expect(await game.findSeat(keyHash)).toBeNull();
    });

    it('finds no yellow seat before the guest joins', async () => {
      const game = createGame();
      await game.create({ code: CODE });

      expect(await game.findSeat('any key')).toBeNull();
    });
  });

  describe('getSummary', () => {
    it('gives the code, the state and the players, with who is online', async () => {
      const { game } = await createFullGame();

      expect(game.getSummary(new Set(['yellow']))).toEqual({
        code: CODE,
        state: 'playing',
        players: {
          red: { nickname: 'Ada', online: false },
          yellow: { nickname: 'Grace', online: true },
        },
      });
    });

    it('gives no yellow player before the guest joins, and nobody online by default', async () => {
      const game = createGame();
      await game.create({ code: CODE, nickname: 'Ada' });

      expect(game.getSummary().players).toEqual({
        red: { nickname: 'Ada', online: false },
        yellow: null,
      });
    });

    it('gives the state of a won game', async () => {
      const { game } = await createFullGame();
      await playMoves({ game, moves: RED_WINS_MOVES });

      expect(game.getSummary().state).toBe('won');
    });
  });

  describe('play', () => {
    it('refuses a move before the guest joins, with waiting_for_opponent', async () => {
      const game = createGame();
      await game.create({ code: CODE });

      expect(await game.play({ seat: 'red', column: 4 }))
        .toEqual({ refusal: { code: 'waiting_for_opponent' } });
      expect(game.getGame()).toEqual(NEW_GAME);
    });

    it('plays a move of the seat, saves it and gives the game', async () => {
      const { game } = await createFullGame();

      const result = await game.play({ seat: 'red', column: 4 });

      expect(result.game).toMatchObject({ lastPlayerWhoPlayed: 'red', endReason: null });
      expect(storage.get(ONLINE_GAME_STORAGE_KEY).moves).toEqual([{ seat: 'red', column: 4 }]);
      expect(game.isTurnOf('yellow')).toBe(true);
    });

    it('moves the deletion to 7 days after the last move', async () => {
      const { game } = await createFullGame();
      currentTimeMs += ONE_HOUR_MS;

      await game.play({ seat: 'red', column: 4 });

      expect(scheduleDeletion).toHaveBeenLastCalledWith(START_TIME_MS + ONE_HOUR_MS + GAME_TTL_MS);
    });

    it.each([
      ['a seat out of turn', { seat: 'yellow', column: 4 }, 'not_your_turn'],
      ['a column out of the board', { seat: 'red', column: 8 }, 'invalid_column'],
      ['a column that is not a number', { seat: 'red', column: '4' }, 'invalid_column'],
      ['no column', { seat: 'red' }, 'invalid_column'],
    ])('refuses %s with its code, without saving it', async (_case, move, code) => {
      const { game } = await createFullGame();
      scheduleDeletion.mockClear();

      const result = await game.play(move);

      expect(result).toEqual({ refusal: { code, message: expect.any(String) } });
      expect(storage.get(ONLINE_GAME_STORAGE_KEY).moves).toEqual([]);
      expect(scheduleDeletion).not.toHaveBeenCalled();
    });

    it('ends the round with an alignment and counts the win of its seat', async () => {
      const { game } = await createFullGame();

      const { game: wonGame } = await playMoves({ game, moves: RED_WINS_MOVES });

      expect(wonGame).toMatchObject({ state: 'won', winner: 'red', endReason: 'alignment' });
      expect(game.getScore()).toEqual({ red: 1, yellow: 0 });
      expect(game.isTurnOf('yellow')).toBe(false);
      expect(await game.play({ seat: 'yellow', column: 1 }))
        .toEqual({ refusal: { code: 'game_over', message: expect.any(String) } });
    });

    it('ends the round in a draw, which no seat wins', async () => {
      const { game } = await createFullGame();

      const { game: drawnGame } = await playMoves({ game, moves: DRAW_MOVES });

      expect(drawnGame).toMatchObject({ state: 'draw', endReason: 'draw' });
      expect(game.getScore()).toEqual({ red: 0, yellow: 0 });
    });

    it('lets a failure of the engine that breaks no rule go through', async () => {
      const { game } = await createFullGame();
      vi.spyOn(game.engine, 'play').mockImplementation(() => {
        throw new TypeError('A bug of the engine');
      });

      await expect(game.play({ seat: 'red', column: 4 })).rejects.toThrow('A bug of the engine');
    });
  });

  describe('once its Durable Object is evicted', () => {
    it('keeps the seats, the nicknames and the moves', async () => {
      const { game, host, guest } = await createFullGame();
      await playMoves({ game, moves: 'R4 Y4 R3' });

      const reloadedGame = createGame();

      expect(reloadedGame.getGame()).toEqual(game.getGame());
      expect(reloadedGame.getSummary()).toEqual(game.getSummary());
      expect(await reloadedGame.findSeat(host.seatKey)).toBe('red');
      expect(await reloadedGame.findSeat(guest.seatKey)).toBe('yellow');
      expect(reloadedGame.isTurnOf('yellow')).toBe(true);
    });
  });

  it('plays its first round', async () => {
    expect(createGame().getRound()).toBe(1);
  });

  describe('rematch', () => {
    /**
     * Creates a full game whose first round red, the host, won.
     * @returns {Promise<{ game: StoredOnlineGame, host: object, guest: object }>} The game and
     *   both seats with their keys.
     */
    const createWonGame = async () => {
      const fullGame = await createFullGame();
      await playMoves({ game: fullGame.game, moves: RED_WINS_MOVES });
      scheduleDeletion.mockClear();

      return fullGame;
    };

    /**
     * Offers a rematch from one seat and accepts it from the other.
     * @param {object} params
     * @param {StoredOnlineGame} params.game - The game, whose round is over.
     * @param {string} [params.by] - The seat that offers. Defaults to red.
     * @returns {Promise<void>} Resolves once the next round started.
     */
    const playRematch = async ({ game, by = 'red' }) => {
      await game.rematch({ seat: by, action: 'offer' });
      await game.rematch({ seat: by === 'red' ? 'yellow' : 'red', action: 'accept' });
    };

    it('gives no game a rematch', async () => {
      expect(await createGame().rematch({ seat: 'red', action: 'offer' })).toBeNull();
    });

    it.each([
      ['before the guest joins', async () => {
        const game = createGame();
        await game.create({ code: CODE });
        return game;
      }],
      ['while the round goes on', async () => {
        const { game } = await createFullGame();
        await playMoves({ game, moves: 'R4 Y4' });
        return game;
      }],
    ])('refuses an offer %s with round_not_over, without saving it', async (_case, setUp) => {
      const game = await setUp();
      scheduleDeletion.mockClear();

      expect(await game.rematch({ seat: 'red', action: 'offer' }))
        .toEqual({ refusal: { code: 'round_not_over' } });
      expect(game.getRematch()).toEqual({ offeredBy: null });
      expect(scheduleDeletion).not.toHaveBeenCalled();
    });

    it.each([
      ['an unknown action', 'restart'],
      ['an action in capitals', 'OFFER'],
      ['a number', 4],
      ['null', null],
      ['no action', undefined],
    ])('refuses %s with invalid_message', async (_case, action) => {
      const { game } = await createWonGame();

      expect(await game.rematch({ seat: 'red', action }))
        .toEqual({ refusal: { code: 'invalid_message' } });
      expect(scheduleDeletion).not.toHaveBeenCalled();
    });

    it('saves the offer of a seat and moves the deletion to 7 days later', async () => {
      const { game } = await createWonGame();
      currentTimeMs += ONE_HOUR_MS;

      const result = await game.rematch({ seat: 'yellow', action: 'offer' });

      expect(result).toEqual({ status: 'offered' });
      expect(game.getRematch()).toEqual({ offeredBy: 'yellow' });
      expect(storage.get(ONLINE_GAME_STORAGE_KEY).rematchOfferedBy).toBe('yellow');
      expect(scheduleDeletion).toHaveBeenCalledWith(currentTimeMs + GAME_TTL_MS);
    });

    it('keeps the offer of a seat that offers again', async () => {
      const { game } = await createWonGame();
      await game.rematch({ seat: 'red', action: 'offer' });

      expect(await game.rematch({ seat: 'red', action: 'offer' })).toEqual({ status: 'offered' });
      expect(game.getRematch()).toEqual({ offeredBy: 'red' });
      expect(game.getRound()).toBe(1);
    });

    it.each([
      ['accept', 'yellow', 'without an offer', null],
      ['decline', 'yellow', 'without an offer', null],
      ['cancel', 'yellow', 'without an offer', null],
      ['accept', 'red', 'its own offer', 'red'],
      ['decline', 'red', 'its own offer', 'red'],
      ['cancel', 'yellow', 'the offer of the other seat', 'red'],
    ])('refuses to %s from %s %s, with no_rematch_offer', async (action, seat, _case, offeredBy) => {
      const { game } = await createWonGame();
      if (offeredBy) await game.rematch({ seat: offeredBy, action: 'offer' });
      scheduleDeletion.mockClear();

      expect(await game.rematch({ seat, action }))
        .toEqual({ refusal: { code: 'no_rematch_offer' } });
      expect(game.getRematch()).toEqual({ offeredBy });
      expect(game.getRound()).toBe(1);
      expect(scheduleDeletion).not.toHaveBeenCalled();
    });

    it.each([
      ['declines', 'yellow', 'decline', 'declined'],
      ['cancels', 'red', 'cancel', 'cancelled'],
    ])('drops the offer that a seat %s, and moves the deletion to 7 days later', async (_case, seat, action, status) => {
      const { game } = await createWonGame();
      await game.rematch({ seat: 'red', action: 'offer' });
      currentTimeMs += ONE_HOUR_MS;

      expect(await game.rematch({ seat, action })).toEqual({ status });
      expect(scheduleDeletion).toHaveBeenLastCalledWith(currentTimeMs + GAME_TTL_MS);
      expect(game.getRematch()).toEqual({ offeredBy: null });
      expect(game.getRound()).toBe(1);
      expect(game.getGame()).toMatchObject({ state: 'won', winner: 'red' });
    });

    it.each([
      ['the other seat accepts it', 'accept'],
      ['the other seat offers one too', 'offer'],
    ])('starts the next round once an offer is made and %s', async (_case, action) => {
      const { game, host, guest } = await createWonGame();
      await game.rematch({ seat: 'red', action: 'offer' });
      currentTimeMs += ONE_HOUR_MS;

      const result = await game.rematch({ seat: 'yellow', action });

      expect(result).toEqual({ status: 'started' });
      expect(game.getRound()).toBe(2);
      expect(game.getGame()).toEqual(NEW_GAME);
      expect(game.getRematch()).toEqual({ offeredBy: null });
      expect(await game.findSeat(guest.seatKey)).toBe('red');
      expect(await game.findSeat(host.seatKey)).toBe('yellow');
      expect(game.getPlayers()).toEqual({
        red: { nickname: 'Grace', online: false },
        yellow: { nickname: 'Ada', online: false },
      });
      expect(game.getScore()).toEqual({ red: 0, yellow: 1 });
      expect(game.isTurnOf('red')).toBe(true);
      expect(scheduleDeletion).toHaveBeenCalledWith(currentTimeMs + GAME_TTL_MS);
    });

    it('lets the guest, now red, play first in the next round', async () => {
      const { game } = await createWonGame();
      await playRematch({ game });

      const { game: playedGame } = await game.play({ seat: 'red', column: 4 });

      expect(playedGame.lastPlayerWhoPlayed).toBe('red');
      expect(storage.get(ONLINE_GAME_STORAGE_KEY).moves).toEqual([{ seat: 'red', column: 4 }]);
      expect(await game.play({ seat: 'red', column: 4 }))
        .toEqual({ refusal: { code: 'not_your_turn', message: expect.any(String) } });
    });

    it('adds no win after a draw', async () => {
      const { game } = await createFullGame();
      await playMoves({ game, moves: DRAW_MOVES });

      await playRematch({ game, by: 'yellow' });

      expect(game.getScore()).toEqual({ red: 0, yellow: 0 });
      expect(game.getRound()).toBe(2);
    });

    it('keeps the score of each player across rounds, and their seats every other round', async () => {
      const { game, host, guest } = await createWonGame();
      await playRematch({ game });
      await playMoves({ game, moves: RED_WINS_MOVES });

      expect(game.getScore()).toEqual({ red: 1, yellow: 1 });

      await playRematch({ game, by: 'yellow' });
      await playMoves({ game, moves: RED_WINS_MOVES });

      expect(game.getRound()).toBe(3);
      expect(await game.findSeat(host.seatKey)).toBe('red');
      expect(await game.findSeat(guest.seatKey)).toBe('yellow');
      expect(game.getScore()).toEqual({ red: 2, yellow: 1 });
    });

    it('keeps the round, the score and the offer once its Durable Object is evicted', async () => {
      const { game, guest } = await createWonGame();
      await playRematch({ game });
      await playMoves({ game, moves: RED_WINS_MOVES });
      await game.rematch({ seat: 'yellow', action: 'offer' });

      const reloadedGame = createGame();

      expect(reloadedGame.getRound()).toBe(2);
      expect(reloadedGame.getScore()).toEqual({ red: 1, yellow: 1 });
      expect(reloadedGame.getRematch()).toEqual({ offeredBy: 'yellow' });
      expect(reloadedGame.getGame()).toMatchObject({ state: 'won', winner: 'red' });
      expect(await reloadedGame.findSeat(guest.seatKey)).toBe('red');
    });

    it('reads a game saved before the rematches as a first round, which can have one', async () => {
      const { host } = await createFullGame();
      const { code, seats, moves } = storage.get(ONLINE_GAME_STORAGE_KEY);
      storage.put(ONLINE_GAME_STORAGE_KEY, { code, seats, moves });
      const oldGame = createGame();
      await playMoves({ game: oldGame, moves: RED_WINS_MOVES });

      expect(oldGame.getRound()).toBe(1);
      expect(oldGame.getScore()).toEqual({ red: 1, yellow: 0 });
      expect(oldGame.getRematch()).toEqual({ offeredBy: null });

      await playRematch({ game: oldGame, by: 'yellow' });

      expect(oldGame.getRound()).toBe(2);
      expect(oldGame.getScore()).toEqual({ red: 0, yellow: 1 });
      expect(await oldGame.findSeat(host.seatKey)).toBe('yellow');
    });

    describe('getCurrentSeat', () => {
      it.each([
        ['keeps a seat of the round being played', { seat: 'red', round: 2 }, 'red'],
        ['swaps a red seat of the round before', { seat: 'red', round: 1 }, 'yellow'],
        ['swaps a yellow seat of the round before', { seat: 'yellow', round: 1 }, 'red'],
        ['reads a seat without a round as one of the first round', { seat: 'yellow' }, 'red'],
        ['swaps a seat of a later round', { seat: 'red', round: 3 }, 'yellow'],
      ])('%s', async (_case, heldSeat, expected) => {
        const { game } = await createWonGame();
        await playRematch({ game });

        expect(game.getCurrentSeat(heldSeat)).toBe(expected);
      });

      it('gives back the seat of the first round two rounds later', async () => {
        const { game } = await createWonGame();
        await playRematch({ game });
        await playMoves({ game, moves: RED_WINS_MOVES });
        await playRematch({ game });

        expect(game.getCurrentSeat({ seat: 'red', round: 1 })).toBe('red');
      });
    });
  });

  describe('quit', () => {
    /** The board after `R4 Y4 R5`, top row first. */
    const BOARD_AFTER_THREE_MOVES = [
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 'yellow', 0, 0, 0],
      [0, 0, 0, 'red', 'red', 0, 0],
    ];

    /**
     * Creates a full game where red, the host, and yellow played three moves.
     * @returns {Promise<{ game: StoredOnlineGame, host: object, guest: object }>} The game and
     *   both seats with their keys.
     */
    const createPlayingGame = async () => {
      const fullGame = await createFullGame();
      await playMoves({ game: fullGame.game, moves: 'R4 Y4 R5' });
      scheduleDeletion.mockClear();

      return fullGame;
    };

    it('gives no game a quit', async () => {
      expect(await createGame().quit({ seat: 'red' })).toBeNull();
    });

    it.each([
      ['red', 'yellow'],
      ['yellow', 'red'],
    ])('lets %s quit, so that %s wins the round by forfeit', async (seat, winner) => {
      const { game } = await createPlayingGame();

      const result = await game.quit({ seat });

      expect(result).toEqual({ game: game.getGame() });
      expect(game.getGame()).toEqual(expect.objectContaining({
        state: 'won',
        winner,
        winningCells: [],
        endReason: 'forfeit',
        board: BOARD_AFTER_THREE_MOVES,
      }));
      expect(game.getQuitter()).toBe(seat);
      expect(game.getScore()).toEqual({ red: 0, yellow: 0, [winner]: 1 });
      expect(game.isRoundOver()).toBe(true);
      expect(scheduleDeletion).toHaveBeenCalledWith(START_TIME_MS + GAME_TTL_MS);
    });

    it('stops the key of the player who quit, and keeps their nickname', async () => {
      const { game, host, guest } = await createPlayingGame();

      await game.quit({ seat: 'red' });

      expect(await game.findSeat(host.seatKey)).toBeNull();
      expect(await game.findSeat(guest.seatKey)).toBe('yellow');
      expect(game.getPlayers()).toEqual({
        red: { nickname: 'Ada', online: false },
        yellow: { nickname: 'Grace', online: false },
      });
      expect(game.getSummary().state).toBe('won');
    });

    it('takes no more moves, aims or rematches', async () => {
      const { game } = await createPlayingGame();
      await game.quit({ seat: 'yellow' });
      scheduleDeletion.mockClear();

      expect(await game.play({ seat: 'yellow', column: 4 }))
        .toEqual({ refusal: { code: 'game_over' } });
      expect(await game.play({ seat: 'red', column: 4 }))
        .toEqual({ refusal: { code: 'game_over' } });
      expect(game.isTurnOf('yellow')).toBe(false);
      expect(await game.rematch({ seat: 'red', action: 'offer' }))
        .toEqual({ refusal: { code: 'game_over' } });
      expect(game.getGame().board).toEqual(BOARD_AFTER_THREE_MOVES);
      expect(scheduleDeletion).not.toHaveBeenCalled();
    });

    it('deletes the game that the host quits before the guest joins, nickname included', async () => {
      const game = createGame();
      const host = await game.create({ code: CODE, nickname: 'Ada' });
      scheduleDeletion.mockClear();

      expect(await game.quit({ seat: 'red' })).toEqual({ isCancelled: true });

      expect(storage.get(ONLINE_GAME_STORAGE_KEY)).toBeUndefined();
      expect(game.isCreated()).toBe(false);
      expect(game.getSummary()).toBeNull();
      expect(await game.findSeat(host.seatKey)).toBeNull();
      expect(await game.join({ nickname: 'Grace' })).toBeNull();
      expect(await game.quit({ seat: 'red' })).toBeNull();
      expect(createGame().isCreated()).toBe(false);
      expect(scheduleDeletion).not.toHaveBeenCalled();
    });

    it('never saves again a game cancelled while a join hashes its key', async () => {
      const game = createGame();
      await game.create({ code: CODE, nickname: 'Ada' });

      const joining = game.join({ nickname: 'Grace' });
      const quitting = game.quit({ seat: 'red' });

      expect(await quitting).toEqual({ isCancelled: true });
      expect(await joining).toBeNull();
      expect(storage.get(ONLINE_GAME_STORAGE_KEY)).toBeUndefined();
    });

    it('gives the game to a guest whose join is saved, even before its deletion is moved', async () => {
      const game = createGame();
      await game.create({ code: CODE, nickname: 'Ada' });
      let finishScheduling;
      scheduleDeletion.mockImplementationOnce(() => new Promise((resolve) => {
        finishScheduling = resolve;
      }));
      const joining = game.join({ nickname: 'Grace' });
      await vi.waitFor(() => expect(game.hasGuest()).toBe(true));

      const result = await game.quit({ seat: 'red' });
      finishScheduling();
      const guest = await joining;

      expect(result.game).toEqual(expect.objectContaining({
        state: 'won', winner: 'yellow', endReason: 'forfeit',
      }));
      expect(storage.get(ONLINE_GAME_STORAGE_KEY).quitBy).toBe('red');
      expect(await game.findSeat(guest.seatKey)).toBe('yellow');
    });

    it.each([
      ['won', RED_WINS_MOVES],
      ['a draw', DRAW_MOVES],
    ])('refuses a quit once the round is %s with game_over, without saving it', async (_case, moves) => {
      const { game } = await createFullGame();
      await playMoves({ game, moves });
      const gameBefore = game.getGame();
      scheduleDeletion.mockClear();

      expect(await game.quit({ seat: 'yellow' })).toEqual({ refusal: { code: 'game_over' } });
      expect(game.getGame()).toEqual(gameBefore);
      expect(game.getQuitter()).toBeNull();
      expect(scheduleDeletion).not.toHaveBeenCalled();
    });

    it('refuses a second quit with game_over', async () => {
      const { game } = await createPlayingGame();
      await game.quit({ seat: 'red' });

      expect(await game.quit({ seat: 'yellow' })).toEqual({ refusal: { code: 'game_over' } });
      expect(game.getQuitter()).toBe('red');
    });

    it('adds the forfeit to the rounds won before, in a later round', async () => {
      const { game, host } = await createFullGame();
      await playMoves({ game, moves: RED_WINS_MOVES });
      await game.rematch({ seat: 'red', action: 'offer' });
      await game.rematch({ seat: 'yellow', action: 'accept' });
      await playMoves({ game, moves: 'R4' });

      await game.quit({ seat: 'red' });

      expect(game.getGame().winner).toBe('yellow');
      expect(game.getScore()).toEqual({ red: 0, yellow: 2 });
      expect(await game.findSeat(host.seatKey)).toBe('yellow');
    });

    it('keeps the forfeit once its Durable Object is evicted', async () => {
      const { game, host } = await createPlayingGame();
      await game.quit({ seat: 'red' });

      const reloadedGame = createGame();

      expect(reloadedGame.getGame()).toEqual(game.getGame());
      expect(reloadedGame.getScore()).toEqual({ red: 0, yellow: 1 });
      expect(await reloadedGame.findSeat(host.seatKey)).toBeNull();
    });

    it('reads a record saved before the quits as a game that nobody quit', async () => {
      const { game } = await createPlayingGame();
      const { quitBy, ...oldRecord } = storage.get(ONLINE_GAME_STORAGE_KEY);
      storage.put(ONLINE_GAME_STORAGE_KEY, oldRecord);

      const oldGame = createGame();

      expect(quitBy).toBeNull();
      expect(oldGame.getQuitter()).toBeNull();
      expect(oldGame.getGame()).toEqual(game.getGame());
      expect(await oldGame.quit({ seat: 'yellow' })).toEqual({ game: oldGame.getGame() });
    });
  });
});
