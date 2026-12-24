import { getPageStorage } from './browser-storage.js';
import { PLAYER_COLOR_NAMES, STORAGE_NAMES } from './constants.js';
import { NICKNAME_CONTROL_CHARACTERS, NICKNAME_MAX_LENGTH, STORAGE_KEYS } from './online-constants.js';
import { hasOwnKey } from './utils.js';

/**
 * Builds the key under which the seat of a game is kept.
 * @param {string} code - The code of the game, upper-cased.
 * @returns {string} The key, such as `connect-four:seat:K7M2QX`.
 */
const getSeatStorageKey = (code) => `${STORAGE_KEYS.seatPrefix}${code}`;

/**
 * Tells whether a key of the storage is the one of a seat, of the game of a code or of any game.
 * @param {object} params
 * @param {string} params.key - The key, such as `connect-four:seat:K7M2QX`.
 * @param {string|null} [params.code] - The code of the game, none for the seat of any game.
 * @returns {boolean} `false` for every other key, such as the nickname.
 */
export const isSeatKey = ({ key, code = null }) => (code === null
  ? key.startsWith(STORAGE_KEYS.seatPrefix)
  : key === getSeatStorageKey(code));

/**
 * Tells whether a value read from the storage is a seat: a known color and a key.
 * @param {unknown} value - The value, as JSON parsed it.
 * @returns {boolean} `true` for `{ seat, seatKey }` with a color of `PLAYER_COLOR_NAMES` and a
 *   key that is a string, not empty.
 */
const isStoredSeat = (value) => {
  const isObject = typeof value === 'object' && value !== null;
  if (!isObject) return false;

  const isKnownSeat = typeof value.seat === 'string'
    && hasOwnKey({ table: PLAYER_COLOR_NAMES, key: value.seat });
  const hasKey = typeof value.seatKey === 'string' && value.seatKey !== '';
  return isKnownSeat && hasKey;
};

/**
 * Runs a write to the storage, which a full or blocked storage refuses: the page then plays on,
 * without keeping its seat for a reload.
 * @param {() => void} write - The write.
 */
const tryWrite = (write) => {
  try {
    write();
  } catch {
    // Nothing to keep: the seat lasts as long as the page.
  }
};

/**
 * Reads the seat that this device holds in an online game.
 * @param {object} params
 * @param {string} params.code - The code of the game, upper-cased.
 * @param {Storage|null} [params.storage] - The storage, `localStorage` by default.
 * @returns {{ seat: string, seatKey: string }|null} The seat and its key, or `null` when the
 *   device holds none, or holds a value that is not a seat.
 * @example readSeat({ code: 'K7M2QX' }) // { seat: 'red', seatKey: '...' }
 */
export const readSeat = ({ code, storage = getPageStorage(STORAGE_NAMES.local) }) => {
  try {
    const value = JSON.parse(storage?.getItem(getSeatStorageKey(code)) ?? 'null');
    return isStoredSeat(value) ? { seat: value.seat, seatKey: value.seatKey } : null;
  } catch {
    return null;
  }
};

/**
 * Keeps the seat of an online game on this device, so that a reload or a lost connection gets
 * it back.
 * @param {object} params
 * @param {string} params.code - The code of the game, upper-cased.
 * @param {string} params.seat - The color of the seat, such as `red`.
 * @param {string} params.seatKey - The key of the seat, which the server gave once.
 * @param {Storage|null} [params.storage] - The storage, `localStorage` by default.
 */
export const saveSeat = ({
  code, seat, seatKey, storage = getPageStorage(STORAGE_NAMES.local),
}) => {
  tryWrite(() => storage?.setItem(getSeatStorageKey(code), JSON.stringify({ seat, seatKey })));
};

/**
 * Forgets the seat of an online game, such as when the server refuses its key.
 * @param {object} params
 * @param {string} params.code - The code of the game, upper-cased.
 * @param {Storage|null} [params.storage] - The storage, `localStorage` by default.
 */
export const forgetSeat = ({ code, storage = getPageStorage(STORAGE_NAMES.local) }) => {
  tryWrite(() => storage?.removeItem(getSeatStorageKey(code)));
};

/**
 * Cleans a nickname as the server does: its control characters and its outer spaces out, then
 * cut to the longest length that the server takes.
 * @param {unknown} nickname - The nickname that the player typed.
 * @returns {string} The nickname, empty for a value that is no string or only spaces.
 * @example cleanNickname('  Karim ') // 'Karim'
 */
export const cleanNickname = (nickname) => {
  if (typeof nickname !== 'string') return '';

  const visibleNickname = nickname.replace(NICKNAME_CONTROL_CHARACTERS, '').trim();
  return [...visibleNickname].slice(0, NICKNAME_MAX_LENGTH).join('').trim();
};

/**
 * Reads the nickname that this device gave last.
 * @param {object} [params]
 * @param {Storage|null} [params.storage] - The storage, `localStorage` by default.
 * @returns {string} The nickname, empty when the device kept none.
 */
export const readNickname = ({ storage = getPageStorage(STORAGE_NAMES.local) } = {}) => {
  try {
    return cleanNickname(storage?.getItem(STORAGE_KEYS.nickname));
  } catch {
    return '';
  }
};

/**
 * Keeps the nickname of the player on this device, for their next games. An empty nickname
 * forgets it.
 * @param {object} params
 * @param {string} params.nickname - The nickname, cleaned with `cleanNickname`.
 * @param {Storage|null} [params.storage] - The storage, `localStorage` by default.
 */
export const saveNickname = ({ nickname, storage = getPageStorage(STORAGE_NAMES.local) }) => {
  const cleanName = cleanNickname(nickname);
  tryWrite(() => {
    if (cleanName) {
      storage?.setItem(STORAGE_KEYS.nickname, cleanName);
    } else {
      storage?.removeItem(STORAGE_KEYS.nickname);
    }
  });
};
