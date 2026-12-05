import { COMPUTER_LEVELS, COMPUTER_WORKER_URL } from './computer-constants.js';
import { hasOwnKey } from './utils.js';

/**
 * Starts the Web Worker of the search, as a module.
 * @returns {Worker} The worker.
 */
const startSearchWorker = () => new Worker(COMPUTER_WORKER_URL, { type: 'module' });

/**
 * Searches in the page, for a browser that refuses the worker: the page freezes while it thinks,
 * but the game goes on.
 * @param {{ board: Array<Array<string|number>>, player: string, level: object }} request - The
 *   board, the color of the computer and its level.
 * @returns {Promise<number|null>} The column, from 0.
 */
const searchInPage = async (request) => {
  const { chooseColumn } = await import('./computer-search.js');
  return chooseColumn(request);
};

/**
 * Creates the player of the computer: it searches its moves in a Web Worker, one at a time, and
 * in the page when the browser refuses the worker.
 * @param {object} [params]
 * @param {() => Worker} [params.createWorker] - Starts the worker, which tests replace.
 * @param {(request: object) => Promise<number|null>} [params.search] - Searches in the page.
 * @returns {{ chooseColumn: (request: { board: Array<Array<string|number>>, player: string,
 *   level: string }) => Promise<number|null>, stop: () => void }} `chooseColumn` searches the
 *   column of the computer at a level, by its id; it gives `null` for an unknown level, a board
 *   that the search cannot play, or a search that `stop` or a later search ended. `stop` ends
 *   the search under way, and the worker with it, so that its answer never plays in a new game.
 */
export const createComputerPlayer = ({
  createWorker = startSearchWorker, search = searchInPage,
} = {}) => {
  let worker = null;
  let isWorkerRefused = false;
  let lastId = 0;
  let pending = null;

  /** Ends the search under way, whose promise gives `null`. */
  const dropPending = () => {
    pending?.resolve(null);
    pending = null;
  };

  /** Ends the search under way and the worker, which the next search starts again. */
  const stop = () => {
    dropPending();
    worker?.terminate();
    worker = null;
  };

  /**
   * Searches the pending request in the page, once the worker failed.
   * @param {object} request - The request of the failed search.
   */
  const searchPendingInPage = async (request) => {
    const { id } = pending;
    const column = await search(request);
    if (pending?.id !== id) return;

    pending.resolve(column);
    pending = null;
  };

  /**
   * @returns {Worker|null} The worker, started if need be, or `null` when the browser refuses it.
   */
  const getWorker = () => {
    if (worker || isWorkerRefused) return worker;

    try {
      worker = createWorker();
    } catch {
      isWorkerRefused = true;
      return null;
    }
    worker.addEventListener('message', ({ data }) => {
      if (pending === null || data?.id !== pending.id) return;

      const column = Number.isInteger(data.column) ? data.column : null;
      pending.resolve(column);
      pending = null;
    });
    worker.addEventListener('error', () => {
      worker?.terminate();
      worker = null;
      isWorkerRefused = true;
      if (pending) searchPendingInPage(pending.request);
    });
    return worker;
  };

  const chooseColumn = ({ board, player, level }) => {
    dropPending();
    if (!hasOwnKey({ table: COMPUTER_LEVELS, key: level })) return Promise.resolve(null);

    const request = { board, player, level: COMPUTER_LEVELS[level] };
    lastId += 1;
    const id = lastId;
    return new Promise((resolve) => {
      pending = { id, resolve, request };
      const searchWorker = getWorker();
      if (searchWorker) {
        searchWorker.postMessage({ id, ...request });
      } else {
        searchPendingInPage(request);
      }
    });
  };

  return { chooseColumn, stop };
};
