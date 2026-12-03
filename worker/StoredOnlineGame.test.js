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
});
