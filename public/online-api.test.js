import {
  describe, expect, it, vi,
} from 'vitest';
import {
  CONNECTION_ERROR_MESSAGE, GAME_FULL_MESSAGE, GAME_NOT_FOUND_MESSAGE, INVALID_NICKNAME_MESSAGE,
  SERVER_ERROR_MESSAGE, TOO_MANY_STARTS_MESSAGE,
} from './constants.js';
import {
  createOnlineGame, getLiveUrl, getOnlineGameRoute, isOnlineGameGone, joinOnlineGame,
  normalizeCode, readOnlineGame,
} from './online-api.js';

const CREATED = { code: 'K7M2QX', seat: 'red', seatKey: 'red-key' };
const JOINED = { seat: 'yellow', seatKey: 'yellow-key' };
const SUMMARY = {
  code: 'K7M2QX',
  state: 'playing',
  players: { red: { nickname: 'Issoufi', online: true }, yellow: null },
};

/**
 * Builds a fake `fetch` that answers once.
 * @param {object} params
 * @param {number} [params.status] - The HTTP status, 200 by default.
 * @param {unknown} [params.body] - The JSON body; `undefined` for a body that is no JSON.
 * @returns {import('vitest').Mock} The fake.
 */
const answer = ({ status = 200, body }) => vi.fn(async () => ({
  ok: status < 400,
  status,
  json: async () => {
    if (body === undefined) throw new SyntaxError('Unexpected end of JSON input');
    return body;
  },
}));

describe('normalizeCode', () => {
  it.each([
    ['K7M2QX', 'K7M2QX'],
    ['k7m2qx', 'K7M2QX'],
    ['23456Z', '23456Z'],
  ])('reads %s as %s', (value, expected) => {
    expect(normalizeCode(value)).toBe(expected);
  });

  it.each([
    ['a code with an O', 'K7M2QO'],
    ['a code with a 1', 'K7M21X'],
    ['a short code', 'K7M2Q'],
    ['a long code', 'K7M2QXA'],
    ['spaces', ' K7M2QX'],
    ['an empty text', ''],
    ['no text', undefined],
    ['a number', 234567],
  ])('refuses %s', (_case, value) => {
    expect(normalizeCode(value)).toBeNull();
  });
});

describe('getOnlineGameRoute and getLiveUrl', () => {
  it('builds the route of a game, with the code encoded', () => {
    expect(getOnlineGameRoute('K7M2QX')).toBe('/online/K7M2QX');
    expect(getOnlineGameRoute('a/b')).toBe('/online/a%2Fb');
  });

  it.each([
    ['https:', 'wss://connect-four.example/online/K7M2QX/live'],
    ['http:', 'ws://connect-four.example/online/K7M2QX/live'],
  ])('opens the live socket of a page on %s with %s', (protocol, url) => {
    const location = { protocol, host: 'connect-four.example' };

    expect(getLiveUrl({ code: 'K7M2QX', location })).toBe(url);
  });

  it('keeps the port of the page', () => {
    const location = { protocol: 'http:', host: 'localhost:8787' };

    expect(getLiveUrl({ code: 'K7M2QX', location })).toBe('ws://localhost:8787/online/K7M2QX/live');
  });
});

describe('createOnlineGame', () => {
  it('posts the nickname of the host and gives the code and the seat', async () => {
    const fetchApi = answer({ status: 201, body: CREATED });

    expect(await createOnlineGame({ nickname: 'Issoufi', fetchApi })).toEqual({ data: CREATED });
    const [route, init] = fetchApi.mock.calls[0];
    expect(route).toBe('/online');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(JSON.parse(init.body)).toEqual({ nickname: 'Issoufi' });
  });

  it('posts an empty object for a host without a nickname', async () => {
    const fetchApi = answer({ status: 201, body: CREATED });

    await createOnlineGame({ fetchApi });

    expect(JSON.parse(fetchApi.mock.calls[0][1].body)).toEqual({});
  });

  it.each([
    ['without a code', { seat: 'red', seatKey: 'key' }],
    ['with an invalid code', { ...CREATED, code: 'nope' }],
    ['without a key', { code: 'K7M2QX', seat: 'red' }],
    ['with an unknown seat', { ...CREATED, seat: 'green' }],
    ['that is no JSON', undefined],
    ['that is null', null],
  ])('explains an answer %s as an error of the server', async (_case, body) => {
    const fetchApi = answer({ status: 201, body });

    expect(await createOnlineGame({ fetchApi }))
      .toEqual({ error: SERVER_ERROR_MESSAGE, errorCode: null });
  });

  it('explains a refused start', async () => {
    const fetchApi = answer({ status: 429, body: { code: 'too_many_starts', message: '...' } });

    expect(await createOnlineGame({ fetchApi }))
      .toEqual({ error: TOO_MANY_STARTS_MESSAGE, errorCode: 'too_many_starts' });
  });

  it('explains a network failure', async () => {
    const fetchApi = vi.fn(async () => { throw new TypeError('Failed to fetch'); });

    expect(await createOnlineGame({ fetchApi }))
      .toEqual({ error: CONNECTION_ERROR_MESSAGE, errorCode: null });
  });
});

describe('readOnlineGame', () => {
  it('reads the game of a code', async () => {
    const fetchApi = answer({ body: SUMMARY });

    expect(await readOnlineGame({ code: 'K7M2QX', fetchApi })).toEqual({ data: SUMMARY });
    expect(fetchApi).toHaveBeenCalledWith('/online/K7M2QX', undefined);
  });

  it('gives the code of a game that does not exist', async () => {
    const fetchApi = answer({ status: 404, body: { code: 'game_not_found', message: '...' } });

    expect(await readOnlineGame({ code: 'K7M2QX', fetchApi }))
      .toEqual({ error: GAME_NOT_FOUND_MESSAGE, errorCode: 'game_not_found' });
  });

  it.each([
    ['without a state', { players: SUMMARY.players }],
    ['without players', { state: 'playing' }],
    ['without a red player', { state: 'playing', players: { red: null, yellow: null } }],
    ['without a yellow seat', { state: 'playing', players: { red: SUMMARY.players.red } }],
  ])('explains an answer %s as an error of the server', async (_case, body) => {
    const fetchApi = answer({ body });

    expect(await readOnlineGame({ code: 'K7M2QX', fetchApi }))
      .toEqual({ error: SERVER_ERROR_MESSAGE, errorCode: null });
  });
});

describe('isOnlineGameGone', () => {
  it('is true once the server says that no game has the code', async () => {
    const fetchApi = answer({ status: 404, body: { code: 'game_not_found', message: '...' } });

    expect(await isOnlineGameGone({ code: 'K7M2QX', fetchApi })).toBe(true);
    expect(fetchApi).toHaveBeenCalledWith('/online/K7M2QX', undefined);
  });

  it.each([
    ['a game that exists', { body: SUMMARY }],
    ['a success that the page cannot read', { body: null }],
    ['a 404 without the code of the API', { status: 404, body: {} }],
    ['a 404 without a body', { status: 404, body: undefined }],
    ['a 404 with another code', { status: 404, body: { code: 'route_not_found' } }],
    ['too many requests', { status: 429, body: { code: 'too_many_starts' } }],
    ['a server that fails', { status: 500, body: { code: 'internal_error' } }],
    ['a host that is down', { status: 503, body: undefined }],
  ])('is false for %s', async (_case, response) => {
    expect(await isOnlineGameGone({ code: 'K7M2QX', fetchApi: answer(response) })).toBe(false);
  });

  it('is false when the network is cut', async () => {
    const fetchApi = async () => { throw new TypeError('Failed to fetch'); };

    expect(await isOnlineGameGone({ code: 'K7M2QX', fetchApi })).toBe(false);
  });
});

describe('joinOnlineGame', () => {
  it('posts the nickname of the guest and gives the yellow seat', async () => {
    const fetchApi = answer({ body: JOINED });

    expect(await joinOnlineGame({ code: 'K7M2QX', nickname: 'Karim', fetchApi }))
      .toEqual({ data: JOINED });
    const [route, init] = fetchApi.mock.calls[0];
    expect(route).toBe('/online/K7M2QX/join');
    expect(JSON.parse(init.body)).toEqual({ nickname: 'Karim' });
  });

  it.each([
    [409, 'game_full', GAME_FULL_MESSAGE],
    [400, 'invalid_nickname', INVALID_NICKNAME_MESSAGE],
    [404, 'game_not_found', GAME_NOT_FOUND_MESSAGE],
  ])('explains a %i %s', async (status, code, message) => {
    const fetchApi = answer({ status, body: { code, message: '...' } });

    expect(await joinOnlineGame({ code: 'K7M2QX', fetchApi }))
      .toEqual({ error: message, errorCode: code });
  });
});
