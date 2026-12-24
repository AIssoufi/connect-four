import {
  afterEach, describe, it, expect, vi,
} from 'vitest';
import { ERROR_CODES } from '../app/constants.js';
import { LIVE_ERROR_CODES } from '../worker/onlineConstants.js';
import {
  getErrorCode, getErrorMessage, getPlayRoute, getStatusRoute, requestGame,
  shouldReadStatusAfterMove,
} from './api.js';
import {
  CONNECTION_ERROR_MESSAGE, ERROR_MESSAGES_BY_CODE, GAME_NOT_FOUND_MESSAGE, MOVE_REFUSED_MESSAGE,
  REQUEST_TIMEOUT_MS, SERVER_ERROR_MESSAGE, TOO_MANY_STARTS_MESSAGE,
} from './constants.js';

/** The result of a request that got no answer. */
const UNANSWERED = { error: CONNECTION_ERROR_MESSAGE, isConnectionError: true };

/** A game status of the API, being played on a board of 1 row and 2 columns. */
const GAME = {
  id: 'abc',
  players: ['red', 'yellow'],
  lastPlayerWhoPlayed: 'red',
  winner: 'no winner',
  state: 'playing',
  board: [['red', 0]],
};

/**
 * Builds a fake `fetch` that answers every request with the same response.
 * @param {object} params
 * @param {number} params.status - The HTTP status of the response.
 * @param {() => Promise<unknown>} params.json - Reads the body of the response.
 * @returns {typeof fetch} The fake.
 */
const fakeFetch = ({ status, json }) => async () => ({
  ok: status >= 200 && status < 300,
  status,
  json,
});

/**
 * A fake `fetch` that never answers, as a server that a phone lost, until the signal of the
 * request aborts it, as `fetch` does, at once for a signal that aborted already.
 * @param {string} route - The path of the request.
 * @param {RequestInit} init - The options, with their signal.
 * @returns {Promise<never>} A promise that rejects once the signal aborts.
 */
const unansweredFetch = (route, init) => new Promise((resolve, reject) => {
  const rejectAsAborted = () => {
    reject(new DOMException('The operation was aborted.', 'AbortError'));
  };
  if (init.signal.aborted) {
    rejectAsAborted();
  }
  init.signal.addEventListener('abort', rejectAsAborted);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ERROR_MESSAGES_BY_CODE', () => {
  it('explains every error code of the API and of the live socket, and no other', () => {
    const codes = [...Object.values(ERROR_CODES), ...Object.values(LIVE_ERROR_CODES)];

    expect(Object.keys(ERROR_MESSAGES_BY_CODE).sort()).toEqual(codes.sort());
  });

  it('gives each code its French text', () => {
    expect(ERROR_MESSAGES_BY_CODE).toEqual({
      invalid_player: 'Joueur inconnu du serveur\u00a0: recharge la page.',
      invalid_column: 'Cette colonne n’existe pas\u00a0: recharge la page.',
      game_over: 'La partie est terminée\u00a0: lance une nouvelle partie.',
      not_your_turn: 'Ce n’est pas le tour de ce joueur.',
      no_token_left: 'Ce joueur n’a plus de jeton\u00a0: lance une nouvelle partie.',
      column_full: 'Cette colonne est pleine.',
      invalid_move: 'Coup illisible pour le serveur\u00a0: recharge la page.',
      invalid_json: 'Coup illisible pour le serveur\u00a0: recharge la page.',
      body_too_large: 'Requête trop volumineuse pour le serveur\u00a0: recharge la page.',
      unsupported_encoding: 'Format de requête refusé par le serveur\u00a0: recharge la page.',
      unsupported_charset: 'Format de requête refusé par le serveur\u00a0: recharge la page.',
      unsupported_media_type: 'Format de requête refusé par le serveur\u00a0: recharge la page.',
      invalid_request: 'Requête illisible pour le serveur\u00a0: recharge la page.',
      game_not_found: 'Cette partie n’existe plus\u00a0: lance une nouvelle partie.',
      route_not_found: 'Adresse inconnue du serveur\u00a0: recharge la page.',
      method_not_allowed: 'Adresse inconnue du serveur\u00a0: recharge la page.',
      too_many_starts: 'Trop de parties lancées depuis cette adresse\u00a0: réessaie dans une minute.',
      game_full: 'Cette partie a déjà deux joueurs\u00a0: demande un nouveau code.',
      invalid_nickname: 'Pseudo refusé\u00a0: choisis-en un de 1 à 20 caractères.',
      upgrade_required: 'Connexion en direct impossible\u00a0: recharge la page.',
      waiting_for_opponent: 'Ton adversaire n’est pas encore arrivé.',
      invalid_message: 'Message refusé par le serveur\u00a0: recharge la page.',
      round_not_over: 'La manche n’est pas finie\u00a0: la revanche attendra.',
      no_rematch_offer: 'Cette revanche n’est plus proposée.',
    });
  });
});

describe('getErrorCode', () => {
  it.each(Object.values(ERROR_CODES))('reads the code %s', (code) => {
    expect(getErrorCode({ code, message: 'Any message.' })).toBe(code);
  });

  it.each([
    undefined, null, '', 'column_full', 42, [], ['column_full'], {}, { message: 'Refused.' },
    { code: 'teapot' }, { code: 'COLUMN_FULL' }, { code: '' }, { code: null },
    { code: ['column_full'] }, { code: 'toString' }, { code: '__proto__' },
  ])('reads no code from the body %o', (body) => {
    expect(getErrorCode(body)).toBeNull();
  });
});

describe('getErrorMessage', () => {
  it.each(Object.entries(ERROR_MESSAGES_BY_CODE))('explains the code %s by its text', (
    code,
    text,
  ) => {
    expect(getErrorMessage({ status: 400, body: { code, message: 'Any message.' } })).toBe(text);
  });

  it('prefers the code to the status', () => {
    const body = { code: 'column_full', message: 'The column 1 is full!' };

    expect(getErrorMessage({ status: 500, body })).toBe(ERROR_MESSAGES_BY_CODE.column_full);
  });

  it('explains each error status of the API without a body', () => {
    expect(getErrorMessage({ status: 400 })).toBe(MOVE_REFUSED_MESSAGE);
    expect(getErrorMessage({ status: 404 })).toBe(GAME_NOT_FOUND_MESSAGE);
    expect(getErrorMessage({ status: 429 })).toBe(TOO_MANY_STARTS_MESSAGE);
  });

  it.each([
    { code: 'teapot', message: 'Refused.' }, { message: 'Refused.' }, null, 'x',
  ])('falls back to the text of the status for the body %o', (body) => {
    expect(getErrorMessage({ status: 400, body })).toBe(MOVE_REFUSED_MESSAGE);
  });

  it('falls back to the server error message for any other status', () => {
    expect(getErrorMessage({ status: 500 })).toBe(SERVER_ERROR_MESSAGE);
    expect(getErrorMessage({ status: 401, body: { code: 'teapot' } })).toBe(SERVER_ERROR_MESSAGE);
    expect(getErrorMessage({ status: undefined })).toBe(SERVER_ERROR_MESSAGE);
    expect(getErrorMessage({ status: 'toString' })).toBe(SERVER_ERROR_MESSAGE);
  });
});

describe('getPlayRoute', () => {
  it('builds the play route of a game', () => {
    expect(getPlayRoute('abc')).toBe('/game/abc/play');
  });

  it('encodes an id that holds a slash or a space', () => {
    expect(getPlayRoute('a/b c')).toBe('/game/a%2Fb%20c/play');
  });
});

describe('getStatusRoute', () => {
  it('builds the status route of a game', () => {
    expect(getStatusRoute('abc')).toBe('/game/abc/status');
  });

  it('encodes an id that holds a slash or a space', () => {
    expect(getStatusRoute('a/b c')).toBe('/game/a%2Fb%20c/status');
  });
});

describe('shouldReadStatusAfterMove', () => {
  it.each([
    ['a move that got no answer', UNANSWERED],
    ['a move refused as not the turn of its player', { error: 'x', code: 'not_your_turn' }],
    ['a move in a column that the server finds full', { error: 'x', code: 'column_full' }],
    ['a move in a game that ended on the server', { error: 'x', code: 'game_over' }],
    ['a move of a player without tokens on the server', { error: 'x', code: 'no_token_left' }],
    ['a move that the server failed on', { error: 'x', code: null, isServerError: true }],
  ])('reads the game again after %s', (name, result) => {
    expect(shouldReadStatusAfterMove(result)).toBe(true);
  });

  it.each([
    ['a move played', { game: GAME }],
    ['a move refused for its body', { error: 'x', code: 'invalid_move' }],
    ['a move in a game that no longer exists', { error: 'x', code: 'game_not_found' }],
    ['a refusal without a known code', { error: 'x', code: null }],
    ['an answer that holds no game', { error: SERVER_ERROR_MESSAGE }],
    ['a client error', { error: 'x', code: null, isServerError: false }],
    ['a connection flag that is not true', { error: 'x', isConnectionError: 'yes' }],
    ['a server flag that is not true', { error: 'x', isServerError: 1 }],
    ['no result', undefined],
    ['a null result', null],
  ])('keeps the game after %s', (name, result) => {
    expect(shouldReadStatusAfterMove(result)).toBe(false);
  });
});

describe('requestGame', () => {
  const route = '/game';

  it('returns the game status of a successful response', async () => {
    const fetchGame = fakeFetch({ status: 201, json: async () => GAME });

    expect(await requestGame({ route, fetchGame })).toEqual({ game: GAME });
  });

  it('passes the route and the options to fetch, past the HTTP cache, with its signal', async () => {
    const calls = [];
    const init = { method: 'POST', headers: { 'Content-Type': 'application/json' } };
    const fetchGame = async (...args) => {
      calls.push(args);
      return { ok: true, status: 200, json: async () => GAME };
    };

    await requestGame({ route, init, fetchGame });

    expect(calls).toEqual([
      [route, { cache: 'no-store', ...init, signal: expect.any(AbortSignal) }],
    ]);
  });

  it('reads a game from the server, never from the HTTP cache that Back prefers', async () => {
    const calls = [];
    const fetchGame = async (...args) => {
      calls.push(args);
      return { ok: true, status: 200, json: async () => GAME };
    };

    await requestGame({ route, fetchGame });

    expect(calls).toEqual([[route, { cache: 'no-store', signal: expect.any(AbortSignal) }]]);
  });

  it('explains a refused move by the code of its body, and gives that code', async () => {
    const json = async () => ({ code: 'not_your_turn', message: "red: it's not your turn!" });

    expect(await requestGame({ route, fetchGame: fakeFetch({ status: 400, json }) }))
      .toEqual({
        error: ERROR_MESSAGES_BY_CODE.not_your_turn, code: 'not_your_turn', isServerError: false,
      });
  });

  it('explains a refused move with an unknown code by the generic text', async () => {
    const json = async () => ({ code: 'teapot', message: 'Refused.' });

    expect(await requestGame({ route, fetchGame: fakeFetch({ status: 400, json }) }))
      .toEqual({ error: MOVE_REFUSED_MESSAGE, code: null, isServerError: false });
  });

  it('explains a refused move whose body is missing or not JSON by the generic text', async () => {
    const missingBody = async () => {
      throw new SyntaxError('Unexpected end of JSON input');
    };
    const htmlBody = async () => {
      throw new SyntaxError('Unexpected token \'<\', "<!doctype "... is not valid JSON');
    };

    const results = await Promise.all([missingBody, htmlBody].map((json) => requestGame({
      route, fetchGame: fakeFetch({ status: 400, json }),
    })));

    expect(results).toEqual([
      { error: MOVE_REFUSED_MESSAGE, code: null, isServerError: false },
      { error: MOVE_REFUSED_MESSAGE, code: null, isServerError: false },
    ]);
  });

  it('explains an error response without a code by its status', async () => {
    const json = async () => ({ message: 'The column 1 is full!' });

    expect(await requestGame({ route, fetchGame: fakeFetch({ status: 400, json }) }))
      .toEqual({ error: MOVE_REFUSED_MESSAGE, code: null, isServerError: false });
    expect(await requestGame({ route, fetchGame: fakeFetch({ status: 404, json }) }))
      .toEqual({ error: GAME_NOT_FOUND_MESSAGE, code: null, isServerError: false });
    expect(await requestGame({ route, fetchGame: fakeFetch({ status: 429, json }) }))
      .toEqual({ error: TOO_MANY_STARTS_MESSAGE, code: null, isServerError: false });
    expect(await requestGame({ route, fetchGame: fakeFetch({ status: 500, json }) }))
      .toEqual({ error: SERVER_ERROR_MESSAGE, code: null, isServerError: true });
  });

  it.each([
    [499, false],
    [500, true],
    [502, true],
    [503, true],
    [504, true],
    [599, true],
  ])('flags an answer with the status %s as a server error: %s', async (status, isServerError) => {
    const json = async () => ({ message: 'Server error.' });

    const result = await requestGame({ route, fetchGame: fakeFetch({ status, json }) });

    expect(result.isServerError).toBe(isServerError);
  });

  it('explains a request that does not reach the server', async () => {
    const fetchGame = async () => {
      throw new TypeError('Failed to fetch');
    };

    expect(await requestGame({ route, fetchGame })).toEqual(UNANSWERED);
  });

  it('explains a fetch that resolves without a response as a server error', async () => {
    expect(await requestGame({ route, fetchGame: async () => undefined }))
      .toEqual({ error: SERVER_ERROR_MESSAGE, code: null, isServerError: false });
  });

  it('ends a request that gets no answer once the time is up, as a connection error', async () => {
    vi.useFakeTimers();
    const pending = requestGame({ route, fetchGame: unansweredFetch });

    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);
    let isSettled = false;
    pending.then(() => { isSettled = true; });
    await Promise.resolve();
    expect(isSettled).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toEqual(UNANSWERED);
  });

  it('waits for the time given instead of the default one', async () => {
    vi.useFakeTimers();
    const pending = requestGame({ route, fetchGame: unansweredFetch, timeoutMs: 50 });

    await vi.advanceTimersByTimeAsync(50);

    expect(await pending).toEqual(UNANSWERED);
  });

  it('leaves no timer behind once the answer came', async () => {
    vi.useFakeTimers();

    await requestGame({ route, fetchGame: fakeFetch({ status: 200, json: async () => GAME }) });

    expect(vi.getTimerCount()).toBe(0);
  });

  it('ends a request whose signal aborts, as a connection error', async () => {
    const controller = new AbortController();
    const pending = requestGame({ route, fetchGame: unansweredFetch, signal: controller.signal });

    controller.abort();

    expect(await pending).toEqual(UNANSWERED);
  });

  it('sends a request whose signal already aborted with a signal that aborted too', async () => {
    const controller = new AbortController();
    controller.abort();

    expect(await requestGame({ route, fetchGame: unansweredFetch, signal: controller.signal }))
      .toEqual(UNANSWERED);
  });

  it('explains a successful response that holds no game status', async () => {
    const invalidJson = async () => {
      throw new SyntaxError('Unexpected token <');
    };

    const bodies = [invalidJson, async () => ({}), async () => null];
    const results = await Promise.all(bodies.map((json) => requestGame({
      route, fetchGame: fakeFetch({ status: 200, json }),
    })));

    expect(results).toEqual(bodies.map(() => ({ error: SERVER_ERROR_MESSAGE })));
  });
});
