import {
  describe, it, expect, beforeEach, afterEach, vi,
} from 'vitest';
import createApp from './createApp';
import listen from './testServer';
import createGameStore from '../worker/createGameStore';
import createOnlineGameStore from '../worker/createOnlineGameStore';
import { createFakeGameNamespace, createFakeOnlineGameNamespace } from '../worker/testDoubles';
import { ONLINE_CODE_PATTERN } from '../worker/onlineConstants';
import {
  OK_STATUS, CREATED_STATUS, NO_CONTENT_STATUS, BAD_REQUEST_STATUS, NOT_FOUND_STATUS,
  METHOD_NOT_ALLOWED_STATUS, CONFLICT_STATUS, UNSUPPORTED_MEDIA_TYPE_STATUS,
  TOO_MANY_REQUESTS_STATUS, UPGRADE_REQUIRED_STATUS,
} from './constants';

const SEAT_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const CLIENT_IP = '203.0.113.7';
const ONLINE_GAME_NOT_FOUND = { code: 'game_not_found', message: 'No online game has this code.' };
const INVALID_NICKNAME = {
  code: 'invalid_nickname',
  message: 'The nickname must be text of 1 to 20 characters.',
};
const NOT_AN_OBJECT = { code: 'invalid_request', message: 'The body must be a JSON object.' };
const TOO_MANY_STARTS = {
  code: 'too_many_starts',
  message: 'Too many games started from this address: try again later.',
};
const WRITE_ALLOW = 'POST, OPTIONS';
const READ_ALLOW = 'GET, HEAD, OPTIONS';
/** A code that no game has: the store draws random ones. */
const FREE_CODE = 'ZZZZZZ';

describe('online routes', () => {
  let server;
  let onlineGames;
  let startLimiter;

  /**
   * Calls the API and reads its JSON answer.
   * @param {object} params
   * @param {string} params.route - The path, from `/online` on.
   * @param {RequestInit} [params.init] - The method, the headers and the body.
   * @returns {Promise<{ status: number, body: object, headers: Headers }>} The response.
   */
  const call = async ({ route, init }) => {
    const response = await fetch(`${server.baseUrl}${route}`, init);
    const text = await response.text();

    const body = text ? JSON.parse(text) : null;

    return { status: response.status, body, headers: response.headers };
  };

  /**
   * Posts a body to a route of the API.
   * @param {object} params
   * @param {string} params.route - The path.
   * @param {unknown} [params.body] - The body, sent as JSON; none when `undefined`.
   * @param {object} [params.headers] - More headers, such as the address of the visitor.
   * @returns {Promise<{ status: number, body: object, headers: Headers }>} The response.
   */
  const post = ({ route, body, headers = {} }) => call({
    route,
    init: {
      method: 'POST',
      headers: body === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  });

  const createGame = (body, headers) => post({ route: '/online', body, headers });

  const joinGame = ({ code, body, headers }) => post({ route: `/online/${code}/join`, body, headers });

  const getSummary = (code) => call({ route: `/online/${code}` });

  beforeEach(async () => {
    onlineGames = createOnlineGameStore({ namespace: createFakeOnlineGameNamespace() });
    startLimiter = { limit: vi.fn(async () => ({ success: true })) };
    server = await listen(createApp({
      games: createGameStore({ namespace: createFakeGameNamespace() }),
      onlineGames,
      startLimiter,
    }));
  });

  afterEach(() => server.close());

  describe('POST /online', () => {
    it('creates a game and gives its code, the red seat and its key, kept out of the caches', async () => {
      const { status, body, headers } = await createGame({ nickname: 'Ada' });

      expect(status).toBe(CREATED_STATUS);
      expect(body).toEqual({
        code: expect.stringMatching(ONLINE_CODE_PATTERN),
        seat: 'red',
        seatKey: expect.stringMatching(SEAT_KEY_PATTERN),
      });
      expect(headers.get('Location')).toBe(`/online/${body.code}`);
      expect(headers.get('Cache-Control')).toBe('no-store');
      expect((await getSummary(body.code)).body.players.red).toEqual({ nickname: 'Ada', online: false });
    });

    it.each([
      ['no body', undefined],
      ['an empty object', {}],
      ['a null nickname', { nickname: null }],
    ])('creates a game whose host has no nickname, with %s', async (_case, body) => {
      const { status, body: created } = await createGame(body);

      expect(status).toBe(CREATED_STATUS);
      expect((await getSummary(created.code)).body.players.red.nickname).toBeNull();
    });

    it.each([
      ['spaces at both ends', '  Ada  ', 'Ada'],
      ['a line feed and a tab', 'A\nd\ta', 'Ada'],
      ['20 characters', 'A'.repeat(20), 'A'.repeat(20)],
      ['20 emojis, of two UTF-16 units each', '🙂'.repeat(20), '🙂'.repeat(20)],
      ['a nickname with HTML, shown as text by the page', '<b>Ada</b>', '<b>Ada</b>'],
    ])('cleans a nickname with %s', async (_case, nickname, cleanNickname) => {
      const { body } = await createGame({ nickname });

      expect((await getSummary(body.code)).body.players.red.nickname).toBe(cleanNickname);
    });

    it.each([
      ['an empty nickname', ''],
      ['spaces only', '   '],
      ['control characters only', '\n\t'],
      ['21 characters', 'A'.repeat(21)],
      ['a number', 42],
      ['a list', ['Ada']],
      ['an object', { name: 'Ada' }],
      ['true', true],
    ])('refuses %s with invalid_nickname', async (_case, nickname) => {
      expect(await createGame({ nickname })).toMatchObject({
        status: BAD_REQUEST_STATUS,
        body: INVALID_NICKNAME,
      });
    });

    it.each([
      ['null', null],
      ['a string', 'Ada'],
      ['a list', [{ nickname: 'Ada' }]],
      ['a number', 1],
    ])('refuses a body of JSON %s with invalid_request', async (_case, body) => {
      expect(await createGame(body)).toMatchObject({
        status: BAD_REQUEST_STATUS,
        body: NOT_AN_OBJECT,
      });
    });

    it('refuses invalid JSON with invalid_json', async () => {
      const response = await call({
        route: '/online',
        init: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"nickname":' },
      });

      expect(response).toMatchObject({ status: BAD_REQUEST_STATUS, body: { code: 'invalid_json' } });
    });

    it('refuses a body that is not sent as JSON with 415', async () => {
      const response = await call({
        route: '/online',
        init: { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{"nickname":"Ada"}' },
      });

      expect(response).toMatchObject({
        status: UNSUPPORTED_MEDIA_TYPE_STATUS,
        body: { code: 'unsupported_media_type' },
      });
    });

    it('counts the creation by the address of the visitor', async () => {
      await createGame({ nickname: 'Ada' }, { 'CF-Connecting-IP': CLIENT_IP });

      expect(startLimiter.limit).toHaveBeenCalledExactlyOnceWith({ key: CLIENT_IP });
    });

    it('refuses a creation over the limit with 429, without creating a game', async () => {
      startLimiter.limit.mockResolvedValueOnce({ success: false });
      const create = vi.spyOn(onlineGames, 'create');

      const response = await createGame({ nickname: 'Ada' }, { 'CF-Connecting-IP': CLIENT_IP });

      expect(response).toMatchObject({ status: TOO_MANY_REQUESTS_STATUS, body: TOO_MANY_STARTS });
      expect(create).not.toHaveBeenCalled();
    });

    it('counts no creation whose nickname is refused', async () => {
      await createGame({ nickname: '' }, { 'CF-Connecting-IP': CLIENT_IP });

      expect(startLimiter.limit).not.toHaveBeenCalled();
    });
  });

  describe('GET /online/{code}', () => {
    it.each([
      ['its code', (code) => code],
      ['its code in small letters', (code) => code.toLowerCase()],
    ])('describes a game from %s', async (_case, toSentCode) => {
      const { body: host } = await createGame({ nickname: 'Ada' });

      expect(await getSummary(toSentCode(host.code))).toMatchObject({
        status: OK_STATUS,
        body: {
          code: host.code,
          state: 'playing',
          players: { red: { nickname: 'Ada', online: false }, yellow: null },
        },
      });
    });

    it('never gives a seat key', async () => {
      const { body: host } = await createGame({ nickname: 'Ada' });
      const { body: guest } = await joinGame({ code: host.code });

      const summary = JSON.stringify((await getSummary(host.code)).body);

      expect(summary).not.toContain(host.seatKey);
      expect(summary).not.toContain(guest.seatKey);
    });

    it.each([
      ['a code that no game has', FREE_CODE],
      ['a value that is not a code', 'not-a-code'],
      ['a code with a character that reads alike', 'K7M2Q0'],
      ['a code whose percent-encoding cannot be decoded', '%E0'],
    ])('answers 404 for %s', async (_case, code) => {
      expect(await getSummary(code)).toMatchObject({
        status: NOT_FOUND_STATUS,
        body: ONLINE_GAME_NOT_FOUND,
      });
    });
  });

  describe('POST /online/{code}/join', () => {
    let host;

    beforeEach(async () => {
      ({ body: host } = await createGame({ nickname: 'Ada' }));
    });

    it('gives the yellow seat and its key to the guest, kept out of the caches', async () => {
      const { status, body, headers } = await joinGame({ code: host.code, body: { nickname: 'Grace' } });

      expect(status).toBe(OK_STATUS);
      expect(body).toEqual({ seat: 'yellow', seatKey: expect.stringMatching(SEAT_KEY_PATTERN) });
      expect(headers.get('Cache-Control')).toBe('no-store');
      expect((await getSummary(host.code)).body.players.yellow)
        .toEqual({ nickname: 'Grace', online: false });
    });

    it('joins with the code in small letters and without a body', async () => {
      const { status } = await joinGame({ code: host.code.toLowerCase() });

      expect(status).toBe(OK_STATUS);
      expect((await getSummary(host.code)).body.players.yellow.nickname).toBeNull();
    });

    it('refuses a second guest with 409, and keeps the first one', async () => {
      await joinGame({ code: host.code, body: { nickname: 'Grace' } });

      const response = await joinGame({ code: host.code, body: { nickname: 'Eve' } });

      expect(response).toMatchObject({
        status: CONFLICT_STATUS,
        body: { code: 'game_full', message: 'Both seats of this game are taken.' },
      });
      expect((await getSummary(host.code)).body.players.yellow.nickname).toBe('Grace');
    });

    it('refuses a nickname with 400, and keeps the seat free', async () => {
      const response = await joinGame({ code: host.code, body: { nickname: ' ' } });

      expect(response).toMatchObject({ status: BAD_REQUEST_STATUS, body: INVALID_NICKNAME });
      expect((await getSummary(host.code)).body.players.yellow).toBeNull();
    });

    it.each([
      ['a code that no game has', FREE_CODE],
      ['a value that is not a code', 'not-a-code'],
      ['a code whose percent-encoding cannot be decoded', '%E0'],
    ])('answers 404 for %s', async (_case, code) => {
      expect(await joinGame({ code })).toMatchObject({
        status: NOT_FOUND_STATUS,
        body: ONLINE_GAME_NOT_FOUND,
      });
    });

    it('counts the join by the address of the visitor, and refuses one over the limit', async () => {
      startLimiter.limit.mockResolvedValueOnce({ success: false });
      const join = vi.spyOn(onlineGames, 'join');

      const response = await joinGame({ code: host.code, headers: { 'CF-Connecting-IP': CLIENT_IP } });

      expect(response).toMatchObject({ status: TOO_MANY_REQUESTS_STATUS, body: TOO_MANY_STARTS });
      expect(startLimiter.limit).toHaveBeenLastCalledWith({ key: CLIENT_IP });
      expect(join).not.toHaveBeenCalled();
    });
  });

  describe('GET /online/{code}/live', () => {
    it.each([
      ['a game', async () => (await createGame()).body.code],
      ['a code that no game has', async () => FREE_CODE],
    ])('answers 426 without a WebSocket upgrade, for %s', async (_case, getCode) => {
      const response = await call({ route: `/online/${await getCode()}/live` });

      expect(response).toMatchObject({
        status: UPGRADE_REQUIRED_STATUS,
        body: {
          code: 'upgrade_required',
          message: 'This route opens a WebSocket: send Upgrade: websocket.',
        },
      });
    });
  });

  it.each([
    ['GET', '/online', WRITE_ALLOW],
    ['DELETE', `/online/${FREE_CODE}`, READ_ALLOW],
    ['POST', `/online/${FREE_CODE}`, READ_ALLOW],
    ['GET', `/online/${FREE_CODE}/join`, WRITE_ALLOW],
    ['POST', `/online/${FREE_CODE}/live`, READ_ALLOW],
  ])('answers %s %s with 405 and Allow: %s', async (method, route, allow) => {
    const response = await call({ route, init: { method } });

    expect(response.status).toBe(METHOD_NOT_ALLOWED_STATUS);
    expect(response.headers.get('Allow')).toBe(allow);
    expect(response.body.code).toBe('method_not_allowed');
  });

  it.each([
    ['/online', WRITE_ALLOW],
    [`/online/${FREE_CODE}`, READ_ALLOW],
    [`/online/${FREE_CODE}/join`, WRITE_ALLOW],
    [`/online/${FREE_CODE}/live`, READ_ALLOW],
  ])('answers OPTIONS %s with 204 and Allow: %s', async (route, allow) => {
    const response = await call({ route, init: { method: 'OPTIONS' } });

    expect(response.status).toBe(NO_CONTENT_STATUS);
    expect(response.headers.get('Allow')).toBe(allow);
  });

  it('sends nosniff and HSTS with the online answers', async () => {
    const { headers } = await createGame();

    expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(headers.get('Strict-Transport-Security')).toBe('max-age=31536000');
  });
});

describe('an app without online games', () => {
  it('does not serve /online', async () => {
    const server = await listen(createApp({
      games: createGameStore({ namespace: createFakeGameNamespace() }),
    }));

    const response = await fetch(`${server.baseUrl}/online`, { method: 'POST' });
    const body = await response.json();
    await server.close();

    expect(response.status).toBe(NOT_FOUND_STATUS);
    expect(body).toMatchObject({ code: 'route_not_found' });
  });
});
