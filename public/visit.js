import { VISIT_TYPES } from './constants.js';

/**
 * Reads how the browser opened the page.
 * @param {Performance} [timings] - The timings of the browser.
 * @returns {string|undefined} The type, such as `reload`; none when the browser does not say it.
 */
const readVisitType = (timings) => {
  const [navigation] = timings?.getEntriesByType?.('navigation') ?? [];
  return navigation?.type;
};

/**
 * Tells whether the player opened the page by a link or its address. The Back button and a reload
 * only show again the setup of an earlier visit, which the player may have erased since on the
 * privacy page.
 * @param {Performance} [timings] - The timings of the browser, those of the page by default.
 * @returns {boolean} `false` as well when the browser does not say how it opened the page.
 */
export const isNewVisit = (timings = window.performance) => (
  readVisitType(timings) === VISIT_TYPES.new
);

/**
 * Tells whether the player came back to the page with the Back or the Forward button.
 * @param {Performance} [timings] - The timings of the browser, those of the page by default.
 * @returns {boolean} `false` as well when the browser does not say how it opened the page.
 */
export const isReturnVisit = (timings = window.performance) => (
  readVisitType(timings) === VISIT_TYPES.return
);
