import {
  describe, it, expect, beforeEach, vi,
} from 'vitest';
import createOnlineGameStore from './createOnlineGameStore';
import { createFakeOnlineGameNamespace } from './testDoubles';
import { ONLINE_CODE_PATTERN } from './onlineConstants';

const SEAT_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Builds a stand-in for `drawOnlineCode` that gives codes from a list, in order.
 * @param {string[]} codes - The codes to give.
 * @returns {() => string} The stand-in, which counts its calls.
 */
const giveCodes = (codes) => vi.fn(() => codes.shift());

describe('createOnlineGameStore', () => {
  let namespace;

  beforeEach(() => {
    namespace = createFakeOnlineGameNamespace();
  });

  describe('create', () => {
    it('creates a game under a new code and gives the red seat to its host', async () => {
      const onlineGames = createOnlineGameStore({ namespace });

      const created = await onlineGames.create({ nickname: 'Ada' });

      expect(created).toEqual({
        code: expect.stringMatching(ONLINE_CODE_PATTERN),
        seat: 'red',
        seatKey: expect.stringMatching(SEAT_KEY_PATTERN),
      });
      expect((await onlineGames.getSummary(created.code)).players.red.nickname).toBe('Ada');
    });

    it('draws another code while the one drawn is taken', async () => {
      const drawCode = giveCodes(['AAAAAA', 'AAAAAA', 'BBBBBB']);
      const onlineGames = createOnlineGameStore({ namespace, drawCode });
      const first = await onlineGames.create({ nickname: 'Ada' });

      const second = await onlineGames.create({ nickname: 'Grace' });

      expect(first.code).toBe('AAAAAA');
      expect(second.code).toBe('BBBBBB');
      expect(drawCode).toHaveBeenCalledTimes(3);
      expect((await onlineGames.getSummary('AAAAAA')).players.red.nickname).toBe('Ada');
    });

    it('fails after 5 codes taken, without a sixth draw', async () => {
      const drawCode = vi.fn(() => 'AAAAAA');
      const onlineGames = createOnlineGameStore({ namespace, drawCode });
      await onlineGames.create({ nickname: 'Ada' });
      drawCode.mockClear();

      await expect(onlineGames.create({ nickname: 'Eve' }))
        .rejects.toThrow('No free code for an online game after 5 draws.');
      expect(drawCode).toHaveBeenCalledTimes(5);
    });
  });

  describe('with a game', () => {
    let onlineGames;
    let code;

    beforeEach(async () => {
      onlineGames = createOnlineGameStore({ namespace, drawCode: giveCodes(['K7M2QX']) });
      ({ code } = await onlineGames.create({ nickname: 'Ada' }));
    });

    it.each([
      ['its code', 'K7M2QX'],
      ['its code in small letters', 'k7m2qx'],
    ])('describes the game from %s', async (_case, sentCode) => {
      expect(await onlineGames.getSummary(sentCode)).toEqual({
        code,
        state: 'playing',
        players: { red: { nickname: 'Ada', online: false }, yellow: null },
      });
    });

    it('gives the yellow seat to a guest, then refuses the next one', async () => {
      const guest = await onlineGames.join({ code: 'k7m2qx', nickname: 'Grace' });

      expect(guest).toEqual({ seat: 'yellow', seatKey: expect.stringMatching(SEAT_KEY_PATTERN) });
      expect(await onlineGames.join({ code, nickname: 'Eve' }))
        .toEqual({ refusal: { code: 'game_full' } });
    });

    it('sends a WebSocket upgrade to the game of its code', async () => {
      const request = new Request('http://localhost/online/k7m2qx/live');

      const response = await onlineGames.connect({ code: 'k7m2qx', request });

      expect(response.status).toBe(204);
      expect(namespace.upgrades).toEqual([{ name: code, request }]);
    });

    it('finds no game for a free code', async () => {
      expect(await onlineGames.getSummary('ZZZZZZ')).toBeNull();
      expect(await onlineGames.join({ code: 'ZZZZZZ', nickname: 'Eve' })).toBeNull();
    });

    it.each([
      ['a value that is not a code', 'K7M2Q0'],
      ['a code too long', 'K7M2QXA'],
      ['no code', undefined],
      ['a number', 123456],
    ])('reaches no Durable Object for %s', async (_case, sentCode) => {
      const idFromName = vi.spyOn(namespace, 'idFromName');
      const request = new Request('http://localhost/online/x/live');

      expect(await onlineGames.getSummary(sentCode)).toBeNull();
      expect(await onlineGames.join({ code: sentCode, nickname: 'Eve' })).toBeNull();
      expect(await onlineGames.connect({ code: sentCode, request })).toBeNull();
      expect(idFromName).not.toHaveBeenCalled();
      expect(namespace.upgrades).toEqual([]);
    });
  });
});
