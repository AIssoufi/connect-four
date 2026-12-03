const { SEAT_KEY_BYTES, SEAT_KEY_HASH_ALGORITHM } = require('./onlineConstants');

/**
 * Creates the key of a seat: `SEAT_KEY_BYTES` random bytes in base64url, which only the player
 * of the seat receives, once.
 * @returns {string} The key, 43 characters long.
 */
const createSeatKey = () => Buffer
  .from(crypto.getRandomValues(new Uint8Array(SEAT_KEY_BYTES)))
  .toString('base64url');

/**
 * Hashes a seat key, so that an online game keeps the hash and never the key.
 * @param {string} seatKey - The key.
 * @returns {Promise<string>} Its `SEAT_KEY_HASH_ALGORITHM` hash, in hexadecimal.
 */
const hashSeatKey = async (seatKey) => {
  const digest = await crypto.subtle.digest(
    SEAT_KEY_HASH_ALGORITHM,
    new TextEncoder().encode(seatKey),
  );

  return Buffer.from(digest).toString('hex');
};

module.exports = { createSeatKey, hashSeatKey };
