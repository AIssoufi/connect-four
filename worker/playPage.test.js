import {
  describe, it, expect, vi,
} from 'vitest';
import { isPlayPageRequest, servePlayPage } from './playPage';

const ORIGIN = 'https://connect-four.example';

describe('isPlayPageRequest', () => {
  it.each([
    ['a GET of a code', 'GET', '/p/K7M2QX'],
    ['a HEAD of a code', 'HEAD', '/p/K7M2QX'],
    ['a code in small letters', 'GET', '/p/k7m2qx'],
    ['a value that is no code, which the page explains', 'GET', '/p/not-a-code'],
    ['a query string', 'GET', '/p/K7M2QX?from=share'],
    ['the page that creates a game', 'GET', '/online/new'],
  ])('takes %s', (_case, method, route) => {
    expect(isPlayPageRequest(new Request(`${ORIGIN}${route}`, { method }))).toBe(true);
  });

  it.each([
    ['a POST', 'POST', '/p/K7M2QX'],
    ['a path without a code', 'GET', '/p/'],
    ['a longer path', 'GET', '/p/K7M2QX/live'],
    ['the online API', 'GET', '/online/K7M2QX'],
    ['a POST to the page that creates a game', 'POST', '/online/new'],
    ['a longer path of the online API', 'GET', '/online/new/join'],
    ['the page file itself', 'GET', '/play'],
    ['another page', 'GET', '/pK7M2QX'],
  ])('leaves %s', (_case, method, route) => {
    expect(isPlayPageRequest(new Request(`${ORIGIN}${route}`, { method }))).toBe(false);
  });
});

describe('servePlayPage', () => {
  it('fetches /play from the assets, with the method and the headers of the request', async () => {
    const page = new Response('<!DOCTYPE html>');
    const assets = { fetch: vi.fn(async () => page) };
    const request = new Request(`${ORIGIN}/p/K7M2QX?from=share`, {
      method: 'HEAD',
      headers: { Accept: 'text/html' },
    });

    expect(await servePlayPage({ request, assets })).toBe(page);
    const [assetRequest] = assets.fetch.mock.calls[0];
    expect(assetRequest.url).toBe(`${ORIGIN}/play`);
    expect(assetRequest.method).toBe('HEAD');
    expect(assetRequest.headers.get('Accept')).toBe('text/html');
  });
});
