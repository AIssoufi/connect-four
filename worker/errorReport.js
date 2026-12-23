/** The name of the entry of a thrown value that is not an error, such as a string. */
const UNKNOWN_ERROR_NAME = 'NonError';

/**
 * @typedef {object} ErrorEntry
 * @property {string} name - The class of the error, such as `TypeError`.
 * @property {string} message - Its message.
 * @property {string | null} stack - Its stack, `null` when it has none.
 */

/**
 * Describes an unexpected error for the logs. It keeps these three fields alone: the other
 * properties of an error may hold a part of the request, such as the `body` that the parser of
 * Express adds.
 * @param {unknown} error - What was thrown.
 * @returns {ErrorEntry} The entry to write.
 * @example describeError(new TypeError('x is not a function')).name // 'TypeError'
 */
const describeError = (error) => {
  if (!(error instanceof Error)) {
    return { name: UNKNOWN_ERROR_NAME, message: String(error), stack: null };
  }

  return { name: error.name, message: error.message, stack: error.stack ?? null };
};

/**
 * Builds the function that sends the unexpected errors of the server to the logs, without the
 * request that caused them.
 * @param {object} params
 * @param {() => { write: (entry: ErrorEntry) => Promise<void> }} params.getErrorLog - Gives the
 *   `ErrorLog` entrypoint of the Worker, read at each error: the `exports` of the Worker do not
 *   hold it yet while its modules load.
 * @param {(promise: Promise<unknown>) => void} params.waitUntil - Keeps the Worker alive until the
 *   entry is written, after the answer is sent.
 * @returns {(error: unknown) => void} Reports an error. It never throws, and a failed write leaves
 *   no trace: the host would log it with the address of the request.
 */
const createErrorReporter = ({ getErrorLog, waitUntil }) => (error) => {
  const writeEntry = async () => getErrorLog().write(describeError(error));

  waitUntil(writeEntry().catch(() => {}));
};

module.exports = { describeError, createErrorReporter };
