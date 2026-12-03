const {
  ONLINE_CODE_ALPHABET, ONLINE_CODE_LENGTH, ONLINE_CODE_PATTERN, UNBIASED_BYTE_LIMIT,
} = require('./onlineConstants');

/**
 * Fills an array with random bytes, from the cryptographic generator of the runtime.
 * @param {Uint8Array} bytes - The array to fill.
 * @returns {Uint8Array} The same array.
 */
const getCryptoRandomValues = (bytes) => crypto.getRandomValues(bytes);

/**
 * Turns a random byte into a character of the code.
 * @param {number} byte - A byte below `UNBIASED_BYTE_LIMIT`.
 * @returns {string} Its character of `ONLINE_CODE_ALPHABET`.
 */
const toCodeCharacter = (byte) => ONLINE_CODE_ALPHABET[byte % ONLINE_CODE_ALPHABET.length];

/**
 * Draws the code of a new online game: `ONLINE_CODE_LENGTH` characters of
 * `ONLINE_CODE_ALPHABET`, each as likely as the others. A byte from `UNBIASED_BYTE_LIMIT` up
 * would favor the first characters, so it is drawn again.
 * @param {object} [params]
 * @param {(bytes: Uint8Array) => Uint8Array} [params.getRandomValues] - Fills an array with
 *   random bytes. `crypto.getRandomValues` by default.
 * @returns {string} The code, such as `K7M2QX`.
 */
const drawOnlineCode = ({ getRandomValues = getCryptoRandomValues } = {}) => {
  const characters = [];
  while (characters.length < ONLINE_CODE_LENGTH) {
    const usableBytes = getRandomValues(new Uint8Array(ONLINE_CODE_LENGTH))
      .filter((byte) => byte < UNBIASED_BYTE_LIMIT);
    characters.push(...Array.from(usableBytes, toCodeCharacter));
  }

  return characters.slice(0, ONLINE_CODE_LENGTH).join('');
};

/**
 * Reads the code of an online game that a client sends, in capitals or not, since a player may
 * type it.
 * @param {unknown} value - The code sent.
 * @returns {string | null} The code in capitals, or `null` for any value that is not a code.
 * @example normalizeOnlineCode('k7m2qx') // 'K7M2QX'
 */
const normalizeOnlineCode = (value) => {
  if (typeof value !== 'string') {
    return null;
  }

  const code = value.toUpperCase();

  return ONLINE_CODE_PATTERN.test(code) ? code : null;
};

module.exports = { drawOnlineCode, normalizeOnlineCode };
