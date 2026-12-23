import { STORAGE_NAMES } from './constants.js';

/**
 * Finds a storage of the page, which a browser may refuse, such as for a page whose site data is
 * blocked.
 * @param {string} name - A name of `STORAGE_NAMES`.
 * @returns {Storage|null} The storage, or `null` when the browser gives none.
 */
export const getPageStorage = (name) => {
  try {
    return globalThis[name] ?? null;
  } catch {
    return null;
  }
};

/** @returns {Array<Storage|null>} The storages of the site, `null` for one that is refused. */
const getPageStorages = () => Object.values(STORAGE_NAMES).map(getPageStorage);

/**
 * @param {Storage|null} storage - A storage.
 * @returns {boolean} Whether the browser lets the page look into it.
 */
const isStorageOpen = (storage) => {
  try {
    return Number.isInteger(storage?.length);
  } catch {
    return false;
  }
};

/**
 * Empties a storage, then checks that nothing is left in it.
 * @param {Storage} storage - The storage.
 * @returns {boolean} Whether it is empty.
 */
const clearStorage = (storage) => {
  try {
    storage.clear();
    return storage.length === 0;
  } catch {
    return false;
  }
};

/**
 * Tells whether the browser lets the page reach what the site keeps in it.
 * @param {Array<Storage|null>} [storages] - The storages, those of `STORAGE_NAMES` by default.
 * @returns {boolean} `false` as soon as one storage is refused.
 */
export const isBrowserDataOpen = (storages = getPageStorages()) => storages.every(isStorageOpen);

/**
 * @param {string} name - A name of `STORAGE_NAMES`.
 * @returns {string[]} The keys that the storage holds, none for one that is refused.
 */
const listKeys = (name) => {
  try {
    const storage = getPageStorage(name);
    return Array.from({ length: storage?.length ?? 0 }, (_, index) => storage.key(index));
  } catch {
    return [];
  }
};

/**
 * Lists what the site keeps in the browser at this moment, without its values.
 * @returns {Array<{ name: string, key: string }>} Each key, with the name of its storage.
 */
export const listKeptKeys = () => Object.values(STORAGE_NAMES)
  .flatMap((name) => listKeys(name).map((key) => ({ name, key })));

/**
 * Tells whether a key that the browser kept is gone.
 * @param {object} keptKey - A key of `listKeptKeys`.
 * @param {string} keptKey.name - The name of its storage.
 * @param {string} keptKey.key - The key.
 * @returns {boolean} `false` as well for a storage that is refused: nothing says that it is gone.
 */
export const isKeyErased = ({ name, key }) => {
  try {
    const storage = getPageStorage(name);
    return storage !== null && storage.getItem(key) === null;
  } catch {
    return false;
  }
};

/**
 * Forgets the player in this browser: the nickname, the settings and the score of the game against
 * the computer, and the seats of the online games. It empties the storages of the site instead of
 * removing known keys, so that a key added later goes too. Nothing goes when a storage is refused,
 * so that the page can say that nothing could be erased.
 * @param {Array<Storage|null>} [storages] - The storages, those of `STORAGE_NAMES` by default.
 * @returns {boolean} Whether everything is gone, also when there was nothing to erase.
 */
export const forgetBrowserData = (storages = getPageStorages()) => {
  if (!isBrowserDataOpen(storages)) return false;

  return storages.map(clearStorage).every(Boolean);
};
