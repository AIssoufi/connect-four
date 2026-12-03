/**
 * A fake `WebSocket` for the tests of the page, which `public/.assetsignore` keeps unserved. The
 * test drives it: it opens, receives messages and closes when the test says so, and keeps what
 * the page sent.
 */
export default class FakeSocket {
  /** The sockets that the page opened, oldest first. */
  static instances = [];

  /** @returns {FakeSocket|undefined} The socket that the page opened last. */
  static get last() {
    return FakeSocket.instances.at(-1);
  }

  /** Forgets the sockets of the previous test. */
  static reset() {
    FakeSocket.instances = [];
  }

  /** @param {string} url - The URL that the page opened. */
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    this.closeCode = null;
    this.listeners = {};
    FakeSocket.instances.push(this);
  }

  /**
   * @param {string} type - The type of the event.
   * @param {(event: object) => void} listener - The listener.
   */
  addEventListener(type, listener) {
    this.listeners[type] = [...(this.listeners[type] ?? []), listener];
  }

  /** @param {string} data - The text that the page sends. */
  send(data) {
    this.sent.push(data);
  }

  /** @param {number} code - The close code that the page gives. */
  close(code) {
    this.closeCode = code;
    this.readyState = 3;
  }

  /** @returns {object[]} The messages that the page sent, parsed, without the pings. */
  get sentMessages() {
    return this.sent.filter((data) => data !== '{"type":"ping"}').map((data) => JSON.parse(data));
  }

  /**
   * Calls the listeners of an event.
   * @param {object} params
   * @param {string} params.type - The type of the event.
   * @param {object} params.event - The event.
   */
  emit({ type, event }) {
    (this.listeners[type] ?? []).forEach((listener) => listener(event));
  }

  /** Opens the socket, as the server accepting the upgrade. */
  open() {
    this.readyState = 1;
    this.emit({ type: 'open', event: {} });
  }

  /** @param {object|string} message - A message of the server, as an object or as text. */
  receive(message) {
    const data = typeof message === 'string' ? message : JSON.stringify(message);
    this.emit({ type: 'message', event: { data } });
  }

  /** @param {number} code - The close code of the server or of the network. */
  drop(code) {
    this.readyState = 3;
    this.emit({ type: 'close', event: { code } });
  }
}
