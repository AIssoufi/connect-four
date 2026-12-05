import { DROP_MOTION_PROPERTIES, REDUCED_MOTION_QUERY } from './computer-constants.js';

/** The number of milliseconds in a second, for a duration written in seconds. */
const MS_PER_SECOND = 1000;

/**
 * Reads a duration of CSS, such as `200ms` or `0.2s`.
 * @param {unknown} value - The value of a custom property.
 * @returns {number} The duration in milliseconds, 0 for a value that is no duration.
 * @example parseDuration(' 0.12s') // 120
 */
export const parseDuration = (value) => {
  const match = /^\s*(\d+(?:\.\d+)?)(ms|s)\s*$/.exec(typeof value === 'string' ? value : '');
  if (!match) return 0;

  const [, amount, unit] = match;
  return unit === 's' ? Number(amount) * MS_PER_SECOND : Number(amount);
};

/**
 * Tells how long the token played last takes to land: it falls through the strip and its rows,
 * then settles, as `.cell.is-dropping .token` of `public/style.css` animates it.
 * @param {object} params
 * @param {number} params.rowIndex - The row of its cell, from 0 for the top one.
 * @param {(property: string) => string} [params.readProperty] - Reads a custom property of the
 *   page, from `public/tokens.css`.
 * @param {boolean} [params.isReducedMotion] - Whether the visitor asks for no motion, where the
 *   token lands at once.
 * @returns {number} The time in milliseconds, 0 without motion or for an unknown row.
 * @example getDropDurationMs({ rowIndex: 5 }) // with the tokens of tokens.css: 530
 */
export const getDropDurationMs = ({
  rowIndex,
  readProperty = (property) => getComputedStyle(document.documentElement)
    .getPropertyValue(property),
  isReducedMotion = globalThis.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false,
}) => {
  if (isReducedMotion || !Number.isInteger(rowIndex) || rowIndex < 0) return 0;

  const base = parseDuration(readProperty(DROP_MOTION_PROPERTIES.base));
  const perRow = parseDuration(readProperty(DROP_MOTION_PROPERTIES.perRow));
  const settle = parseDuration(readProperty(DROP_MOTION_PROPERTIES.settle));
  return base + perRow * (rowIndex + 1) + settle;
};
