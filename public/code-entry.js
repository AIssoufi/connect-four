import {
  LINK_CODE_PATTERN, ONLINE_CODE_ALPHABET, ONLINE_CODE_LENGTH, ONLINE_CODE_PATTERN,
  PLAY_PATH_PREFIX,
} from './online-constants.js';

/** The words of a text: its runs of letters and digits. */
const WORD_PATTERN = /[A-Za-z0-9]+/g;

/**
 * Keeps the characters of a text that a code can hold, upper-cased, up to the length of a code.
 * @param {string} text - The text.
 * @returns {string} The characters of the code, possibly fewer than a code holds.
 */
const keepCodeCharacters = (text) => [...text.toUpperCase()]
  .filter((character) => ONLINE_CODE_ALPHABET.includes(character))
  .slice(0, ONLINE_CODE_LENGTH)
  .join('');

/**
 * Tells whether a text is a whole code of an online game, in either case.
 * @param {unknown} code - The text.
 * @returns {boolean} Whether it holds the characters of a code, as many as a code holds.
 */
export const isCompleteCode = (code) => typeof code === 'string'
  && ONLINE_CODE_PATTERN.test(code.toUpperCase());

/**
 * Reads the code of an online game in what the player typed or pasted: the code of a link to
 * the game, the last word of the text that is a whole code, or else the characters of the text
 * that a code can hold. Either way upper-cased, and cut to the length of a code.
 * @param {unknown} text - What the field holds.
 * @returns {string} The code, possibly not complete yet; empty for a value that is no string.
 * @example readTypedCode(' k7m-2qx ') // 'K7M2QX'
 * @example readTypedCode('https://connect-four.issoufi.fr/p/k7m2qx') // 'K7M2QX'
 * @example readTypedCode('Le code : K7M2QX') // 'K7M2QX'
 */
export const readTypedCode = (text) => {
  if (typeof text !== 'string') return '';

  const linkCode = text.match(LINK_CODE_PATTERN)?.[1];
  if (linkCode !== undefined) return keepCodeCharacters(linkCode);

  const codeWord = text.match(WORD_PATTERN)?.filter(isCompleteCode).pop();
  return keepCodeCharacters(codeWord ?? text);
};

/**
 * Builds the path of the page of an online game.
 * @param {string} code - The code of the game.
 * @returns {string} The path, such as `/p/K7M2QX`.
 */
export const getPlayPath = (code) => `${PLAY_PATH_PREFIX}${code}`;
