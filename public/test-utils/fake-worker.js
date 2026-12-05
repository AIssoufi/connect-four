/**
 * A fake Web Worker for the tests of the page: it keeps the messages that the page posts, and
 * lets a test answer them, or fail, as the worker of the search would.
 */
export class FakeWorker extends EventTarget {
  /** Every fake worker started, the last one last. */
  static instances = [];

  /**
   * @param {URL|string} url - The module of the worker.
   * @param {WorkerOptions} [options] - Its options, such as `{ type: 'module' }`.
   */
  constructor(url, options) {
    super();
    this.url = String(url);
    this.options = options;
    this.messages = [];
    this.isTerminated = false;
    FakeWorker.instances.push(this);
  }

  /** @param {unknown} message - A message of the page, kept for the test. */
  postMessage(message) {
    this.messages.push(message);
  }

  /** Stops the worker: it answers nothing any more. */
  terminate() {
    this.isTerminated = true;
  }

  /**
   * Answers the last message of the page with a column, as the search does.
   * @param {number|null} column - The column, from 0.
   */
  answer(column) {
    if (this.isTerminated) return;

    const { id } = this.messages.at(-1);
    this.dispatchEvent(new MessageEvent('message', { data: { id, column } }));
  }

  /** Fails, as a worker that its module cannot start does. */
  fail() {
    this.dispatchEvent(new Event('error'));
  }

  /** @returns {FakeWorker|undefined} The last fake worker started. */
  static get last() {
    return FakeWorker.instances.at(-1);
  }

  /** Forgets the fake workers started, between two tests. */
  static reset() {
    FakeWorker.instances = [];
  }
}
