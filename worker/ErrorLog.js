import { WorkerEntrypoint } from 'cloudflare:workers';

/**
 * Writes the unexpected errors of the server in the logs of the host. The Worker calls it over
 * RPC, through its own `exports`: the host adds to each log entry the event that ran the code,
 * and the event of an RPC call holds no address, where that of a request holds the code of the
 * online game. So nothing else in the Worker may write to the console. See `createErrorReporter`.
 */
export default class ErrorLog extends WorkerEntrypoint {
  /**
   * @param {import('./errorReport').ErrorEntry} entry - The error to write.
   */
  // eslint-disable-next-line class-methods-use-this
  write(entry) {
    // eslint-disable-next-line no-console
    console.error(entry);
  }
}
