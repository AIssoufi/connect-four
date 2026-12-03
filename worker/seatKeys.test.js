import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { createSeatKey, hashSeatKey } from './seatKeys';

/** A seat key: 32 bytes in base64url, without padding. */
const SEAT_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;
/** Keys created to check that they differ. */
const KEY_COUNT = 100;

describe('createSeatKey', () => {
  it('creates a key of 32 random bytes in base64url', () => {
    const seatKey = createSeatKey();

    expect(seatKey).toMatch(SEAT_KEY_PATTERN);
    expect(Buffer.from(seatKey, 'base64url')).toHaveLength(32);
  });

  it('creates a new key each time', () => {
    const seatKeys = new Set(Array.from({ length: KEY_COUNT }, createSeatKey));

    expect(seatKeys.size).toBe(KEY_COUNT);
  });
});

describe('hashSeatKey', () => {
  it('gives the SHA-256 hash of the key, in hexadecimal', async () => {
    const seatKey = createSeatKey();

    expect(await hashSeatKey(seatKey)).toBe(createHash('sha256').update(seatKey).digest('hex'));
  });

  it('gives the same hash for the same key, and another one for another key', async () => {
    const seatKey = createSeatKey();

    expect(await hashSeatKey(seatKey)).toBe(await hashSeatKey(seatKey));
    expect(await hashSeatKey(seatKey)).not.toBe(await hashSeatKey(createSeatKey()));
  });

  it.each([
    ['an empty key', ''],
    ['a key with accents', 'clé-à-hacher'],
  ])('hashes %s', async (_case, seatKey) => {
    expect(await hashSeatKey(seatKey)).toMatch(/^[0-9a-f]{64}$/);
  });
});
