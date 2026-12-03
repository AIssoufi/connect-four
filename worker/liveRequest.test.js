import {
  describe, it, expect, vi,
} from 'vitest';
import { findLiveCode, connectLiveRequest } from './liveRequest';

/**
 * Builds a request to the Worker.
 * @param {object} params
 * @param {string} params.route - The path.
 * @param {string} [params.method] - The method, `GET` by default.
 * @param {object} [params.headers] - The headers.
 * @returns {Request} The request.
 */
const createRequest = ({ route, method = 'GET', headers = {} }) => new Request(
  `https://connect-four.example${route}`,
  { method, headers },
);

const UPGRADE = { Upgrade: 'websocket' };

describe('findLiveCode', () => {
  it.each([
    ['a code in capitals', '/online/K7M2QX/live', 'K7M2QX'],
    ['a code in small letters', '/online/k7m2qx/live', 'k7m2qx'],
    ['a value that the store refuses later', '/online/not-a-code/live', 'not-a-code'],
  ])('finds %s in a WebSocket upgrade of the live route', (_case, route, code) => {
    expect(findLiveCode(createRequest({ route, headers: UPGRADE }))).toBe(code);
  });

  it('reads the Upgrade header in any case', () => {
    const request = createRequest({ route: '/online/K7M2QX/live', headers: { Upgrade: 'WebSocket' } });

    expect(findLiveCode(request)).toBe('K7M2QX');
  });

  it.each([
    ['a GET without an upgrade', { route: '/online/K7M2QX/live' }],
    ['another upgrade', { route: '/online/K7M2QX/live', headers: { Upgrade: 'h2c' } }],
    ['a POST with an upgrade', { route: '/online/K7M2QX/live', method: 'POST', headers: UPGRADE }],
    ['an upgrade of another route', { route: '/online/K7M2QX', headers: UPGRADE }],
    ['an upgrade of a longer path', { route: '/online/K7M2QX/live/x', headers: UPGRADE }],
    ['an upgrade without a code', { route: '/online//live', headers: UPGRADE }],
    ['an upgrade of a local game', { route: '/game/K7M2QX/live', headers: UPGRADE }],
  ])('leaves %s to Express', (_case, params) => {
    expect(findLiveCode(createRequest(params))).toBeNull();
  });
});

describe('connectLiveRequest', () => {
  it('gives the answer of the game', async () => {
    const response = new Response(null, { status: 204 });
    const onlineGames = { connect: vi.fn(async () => response) };
    const request = createRequest({ route: '/online/K7M2QX/live', headers: UPGRADE });

    expect(await connectLiveRequest({ request, code: 'K7M2QX', onlineGames })).toBe(response);
    expect(onlineGames.connect).toHaveBeenCalledExactlyOnceWith({ code: 'K7M2QX', request });
  });

  it('answers 404 in JSON when no game can have this code', async () => {
    const onlineGames = { connect: vi.fn(async () => null) };
    const request = createRequest({ route: '/online/K7M2Q0/live', headers: UPGRADE });

    const response = await connectLiveRequest({ request, code: 'K7M2Q0', onlineGames });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      code: 'game_not_found',
      message: 'No online game has this code.',
    });
  });
});
