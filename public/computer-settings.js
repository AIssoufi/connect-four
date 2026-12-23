import { getPageStorage } from './browser-storage.js';
import {
  COMPUTER_LEVELS, COMPUTER_PARAMS, COMPUTER_PATH, COMPUTER_SIDES, COMPUTER_START_CHANCE,
  COMPUTER_STORAGE_KEYS, DEFAULT_COMPUTER_SETTINGS, FIRST_COLOR, FIRST_PLAYERS, LEVEL_PARAM_VALUES,
  NEW_VISIT_TYPE,
} from './computer-constants.js';
import { PLAYER_COLOR_NAMES, STORAGE_NAMES } from './constants.js';
import { hasOwnKey } from './utils.js';

/**
 * Reads a value that the page stored as JSON.
 * @param {object} params
 * @param {Storage|null} params.storage - The storage.
 * @param {string} params.key - The key of the value.
 * @returns {unknown} The value, or `null` when there is none or it is no JSON.
 */
const readStoredValue = ({ storage, key }) => {
  try {
    return JSON.parse(storage?.getItem(key) ?? 'null');
  } catch {
    return null;
  }
};

/**
 * Stores a value as JSON, unless the browser refuses, such as for a full storage.
 * @param {object} params
 * @param {Storage|null} params.storage - The storage.
 * @param {string} params.key - The key of the value.
 * @param {unknown} params.value - The value.
 */
const storeValue = ({ storage, key, value }) => {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    // A refused storage keeps the settings for this page only.
  }
};

/**
 * @param {unknown} level - A value.
 * @returns {boolean} Whether it is the id of a level of `COMPUTER_LEVELS`.
 */
export const isLevel = (level) => typeof level === 'string'
  && hasOwnKey({ table: COMPUTER_LEVELS, key: level });

/**
 * @param {unknown} first - A value.
 * @returns {boolean} Whether it is an id of who starts, from `FIRST_PLAYERS`.
 */
export const isFirstPlayer = (first) => typeof first === 'string'
  && hasOwnKey({ table: FIRST_PLAYERS, key: first });

/**
 * Keeps the fields of a setup that are known values.
 * @param {unknown} value - A setup, such as one read from the storage.
 * @returns {{ level: string|null, first: string|null }} Its level and who starts, each `null`
 *   when it is missing or unknown.
 */
const readSettingsValue = (value) => ({
  level: isLevel(value?.level) ? value.level : null,
  first: isFirstPlayer(value?.first) ? value.first : null,
});

/**
 * Reads the setup in the address of the page, such as `?level=moyen&first=me`.
 * @param {string} search - The query of the address, with or without its `?`.
 * @returns {{ level: string|null, first: string|null }} The id of the level and who starts, each
 *   `null` when the address does not give a known value.
 * @example readSettingsFromSearch('?level=difficile') // { level: 'hard', first: null }
 */
export const readSettingsFromSearch = (search) => {
  const params = new URLSearchParams(typeof search === 'string' ? search : '');
  const levelValue = params.get(COMPUTER_PARAMS.level);
  const level = Object.keys(LEVEL_PARAM_VALUES)
    .find((id) => LEVEL_PARAM_VALUES[id] === levelValue) ?? null;
  return readSettingsValue({ level, first: params.get(COMPUTER_PARAMS.first) });
};

/**
 * Reads the last setup that the player chose, in `localStorage`.
 * @param {Storage|null} [storage] - The storage, `localStorage` by default.
 * @returns {{ level: string|null, first: string|null }} The id of the level and who starts, each
 *   `null` when the storage holds no known value.
 */
export const readStoredSettings = (storage = getPageStorage(STORAGE_NAMES.local)) => (
  readSettingsValue(readStoredValue({ storage, key: COMPUTER_STORAGE_KEYS.settings }))
);

/**
 * Keeps a setup in `localStorage`, which the setup dialog checks the next time.
 * @param {object} params
 * @param {{ level: string, first: string }} params.settings - The setup.
 * @param {Storage|null} [params.storage] - The storage, `localStorage` by default.
 */
export const storeSettings = ({ settings, storage = getPageStorage(STORAGE_NAMES.local) }) => {
  storeValue({
    storage,
    key: COMPUTER_STORAGE_KEYS.settings,
    value: { level: settings.level, first: settings.first },
  });
};

/**
 * Tells whether the player opened the page by a link or its address. The Back button and a reload
 * only show again the setup of an earlier visit, which the player may have erased since on the
 * privacy page.
 * @param {Performance} [timings] - The timings of the browser, those of the page by default.
 * @returns {boolean} `false` as well when the browser does not say how it opened the page.
 */
export const isNewVisit = (timings = window.performance) => {
  const [navigation] = timings?.getEntriesByType?.('navigation') ?? [];
  return navigation?.type === NEW_VISIT_TYPE;
};

/**
 * Finds the setup of a game: each field from the address, else from the last setup stored, else
 * from the default one.
 * @param {object} params
 * @param {string} params.search - The query of the address of the page.
 * @param {Storage|null} [params.storage] - The storage, `localStorage` by default.
 * @returns {{ level: string, first: string }} The id of the level and who starts.
 * @example resolveSettings({ search: '?first=computer' }) // the first visit
 *   // { level: 'medium', first: 'computer' }
 */
export const resolveSettings = ({ search, storage = getPageStorage(STORAGE_NAMES.local) }) => {
  const fromSearch = readSettingsFromSearch(search);
  const stored = readStoredSettings(storage);
  return {
    level: fromSearch.level ?? stored.level ?? DEFAULT_COMPUTER_SETTINGS.level,
    first: fromSearch.first ?? stored.first ?? DEFAULT_COMPUTER_SETTINGS.first,
  };
};

/**
 * Writes the address of a game against the computer.
 * @param {{ level: string, first: string }} settings - The setup, with known values.
 * @returns {string} The path and its query.
 * @example getComputerUrl({ level: 'medium', first: 'me' }) // '/computer?level=moyen&first=me'
 */
export const getComputerUrl = ({ level, first }) => {
  const params = new URLSearchParams({
    [COMPUTER_PARAMS.level]: LEVEL_PARAM_VALUES[level],
    [COMPUTER_PARAMS.first]: first,
  });
  return `${COMPUTER_PATH}?${params}`;
};

/**
 * Gives the colors of a game from who starts: the one who starts plays red, as in every game, and
 * « Au hasard » draws who that is.
 * @param {object} params
 * @param {string} params.first - Who starts, from `FIRST_PLAYERS`.
 * @param {() => number} [params.random] - Draws a number from 0 included to 1 excluded.
 * @returns {{ you: string, computer: string }} The color of the player and the computer's.
 * @example drawColors({ first: 'computer' }) // { you: 'yellow', computer: 'red' }
 */
export const drawColors = ({ first, random = Math.random }) => {
  const [firstColor, secondColor] = [
    FIRST_COLOR, ...Object.keys(PLAYER_COLOR_NAMES).filter((color) => color !== FIRST_COLOR),
  ];
  const doesComputerStart = first === FIRST_PLAYERS.computer
    || (first === FIRST_PLAYERS.random && random() < COMPUTER_START_CHANCE);
  return doesComputerStart
    ? { you: secondColor, computer: firstColor }
    : { you: firstColor, computer: secondColor };
};

/**
 * @param {unknown} count - A value read from the storage.
 * @returns {number} The value when it is a count of games, else 0.
 */
const readCount = (count) => (Number.isInteger(count) && count >= 0 ? count : 0);

/**
 * Reads the score of the session at a level: the games that the player and the computer won
 * since the tab opened, in `sessionStorage`.
 * @param {object} params
 * @param {string} params.level - The id of the level.
 * @param {Storage|null} [params.storage] - The storage, `sessionStorage` by default.
 * @returns {{ you: number, computer: number }} The games won by each side, 0 for none.
 */
export const readScore = ({ level, storage = getPageStorage(STORAGE_NAMES.session) }) => {
  const scores = readStoredValue({ storage, key: COMPUTER_STORAGE_KEYS.score });
  const score = isLevel(level) && hasOwnKey({ table: scores ?? {}, key: level })
    ? scores[level]
    : null;
  return { you: readCount(score?.you), computer: readCount(score?.computer) };
};

/**
 * Counts a game won in the score of the session at its level. A draw counts for nobody.
 * @param {object} params
 * @param {string} params.level - The id of the level.
 * @param {'you'|'computer'} params.winner - The side that won.
 * @param {Storage|null} [params.storage] - The storage, `sessionStorage` by default.
 * @returns {{ you: number, computer: number }} The score of the level, with the game counted.
 */
export const recordWin = ({ level, winner, storage = getPageStorage(STORAGE_NAMES.session) }) => {
  const score = readScore({ level, storage });
  const isKnownWinner = Object.values(COMPUTER_SIDES).includes(winner);
  if (!isLevel(level) || !isKnownWinner) return score;

  const newScore = { ...score, [winner]: score[winner] + 1 };
  const scores = readStoredValue({ storage, key: COMPUTER_STORAGE_KEYS.score });
  const isObject = typeof scores === 'object' && scores !== null && !Array.isArray(scores);
  storeValue({
    storage,
    key: COMPUTER_STORAGE_KEYS.score,
    value: { ...(isObject ? scores : {}), [level]: newScore },
  });
  return newScore;
};
