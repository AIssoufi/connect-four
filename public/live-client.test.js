import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { LIVE_PING, LIVE_PING_INTERVAL_MS, LIVE_STATUSES } from './online-constants.js';
import {
  createAimSender, createLiveClient, getReconnectDelay, isFinalClose, isStateMessage,
  parseServerMessage,
} from './live-client.js';
import FakeSocket from './test-utils/fake-socket.js';

const URL = 'wss://connect-four.example/online/K7M2QX/live';
const STATE = { type: 'state', you: 'red' };
/** The close code of a socket that the network dropped. */
const ABNORMAL_CLOSE_CODE = 1006;

/**
 * Starts a live client on fake sockets.
 * @param {object} [params]
 * @param {() => Promise<boolean>} [params.checkGameGone] - What the client asks the server.
 * @returns {{ client: object, onMessage: import('vitest').Mock,
 *   onStatusChange: import('vitest').Mock }} The client and its listeners.
 */
const startClient = ({ checkGameGone } = {}) => {
  const onMessage = vi.fn();
  const onStatusChange = vi.fn();
  const client = createLiveClient({
    url: URL,
    seatKey: 'red-key',
    onMessage,
    onStatusChange,
    checkGameGone,
    createSocket: (url) => new FakeSocket(url),
  });
  return { client, onMessage, onStatusChange };
};

/**
 * @param {import('vitest').Mock} onStatusChange - The status listener.
 * @returns {string[]} The statuses it received, in order.
 */
const getStatuses = (onStatusChange) => onStatusChange.mock.calls.map(([{ status }]) => status);

beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.reset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getReconnectDelay', () => {
  it.each([
    [0, 1000], [1, 2000], [2, 4000], [3, 8000], [10, 8000], [-1, 1000], [1.5, 8000], [NaN, 8000],
  ])('waits after %s failed tries %i ms', (attempt, delay) => {
    expect(getReconnectDelay(attempt)).toBe(delay);
  });
});

describe('isFinalClose', () => {
  it.each([
    [4001, true], [4004, true], [1000, false], [1006, false], [undefined, false],
  ])('reads the close code %s as final: %s', (code, expected) => {
    expect(isFinalClose(code)).toBe(expected);
  });
});

describe('parseServerMessage', () => {
  it('reads a JSON object with a type', () => {
    expect(parseServerMessage('{"type":"state","you":"red"}')).toEqual(STATE);
  });

  it.each([
    ['text that is no JSON', '{type'],
    ['a message without a type', '{"you":"red"}'],
    ['a type that is no string', '{"type":4}'],
    ['null', 'null'],
    ['an array', '[]'],
    ['binary data', new ArrayBuffer(2)],
  ])('reads nothing from %s', (_case, data) => {
    expect(parseServerMessage(data)).toBeNull();
  });
});

describe('createLiveClient', () => {
  it('opens the socket, sends the hello of the seat, and is live with the first state', () => {
    const { onMessage, onStatusChange } = startClient();
    const socket = FakeSocket.last;

    expect(socket.url).toBe(URL);
    expect(getStatuses(onStatusChange)).toEqual([LIVE_STATUSES.connecting]);

    socket.open();
    expect(socket.sentMessages).toEqual([{ type: 'hello', seatKey: 'red-key' }]);

    socket.receive(STATE);
    expect(getStatuses(onStatusChange)).toEqual([LIVE_STATUSES.connecting, LIVE_STATUSES.live]);
    expect(onMessage).toHaveBeenCalledWith(STATE);
  });

  it('passes every message on, and is live only once', () => {
    const { onMessage, onStatusChange } = startClient();
    FakeSocket.last.open();

    FakeSocket.last.receive(STATE);
    FakeSocket.last.receive({ type: 'aim', seat: 'yellow', column: 3 });
    FakeSocket.last.receive(STATE);

    expect(onMessage).toHaveBeenCalledTimes(3);
    expect(getStatuses(onStatusChange)).toEqual([LIVE_STATUSES.connecting, LIVE_STATUSES.live]);
  });

  it('drops the messages it cannot read', () => {
    const { onMessage } = startClient();
    FakeSocket.last.open();

    FakeSocket.last.receive('{"type":"pong"}');
    FakeSocket.last.receive('nope');

    expect(onMessage).toHaveBeenCalledTimes(1);
    expect(onMessage).toHaveBeenCalledWith({ type: 'pong' });
  });

  it('pings the server every 20 seconds while the socket is open', () => {
    startClient();
    FakeSocket.last.open();

    vi.advanceTimersByTime(LIVE_PING_INTERVAL_MS * 2);

    expect(FakeSocket.last.sent.filter((data) => data === LIVE_PING)).toHaveLength(2);
  });

  it('opens the socket again after 1, 2, 4, then 8 seconds, and says it reconnects', () => {
    const { onStatusChange } = startClient();

    [1000, 2000, 4000, 8000, 8000].forEach((delay, index) => {
      FakeSocket.last.drop(ABNORMAL_CLOSE_CODE);
      vi.advanceTimersByTime(delay - 1);
      expect(FakeSocket.instances).toHaveLength(index + 1);
      vi.advanceTimersByTime(1);
      expect(FakeSocket.instances).toHaveLength(index + 2);
    });
    expect(getStatuses(onStatusChange)).toContain(LIVE_STATUSES.reconnecting);
  });

  it('waits 1 second again once a new socket got its state, and sends the hello again', () => {
    startClient();
    FakeSocket.last.drop(ABNORMAL_CLOSE_CODE);
    vi.advanceTimersByTime(1000);
    FakeSocket.last.drop(ABNORMAL_CLOSE_CODE);
    vi.advanceTimersByTime(2000);

    FakeSocket.last.open();
    FakeSocket.last.receive(STATE);
    FakeSocket.last.drop(ABNORMAL_CLOSE_CODE);
    vi.advanceTimersByTime(1000);

    expect(FakeSocket.instances).toHaveLength(4);
    expect(FakeSocket.instances[2].sentMessages).toEqual([{ type: 'hello', seatKey: 'red-key' }]);
  });

  it('stops pinging a closed socket', () => {
    startClient();
    const socket = FakeSocket.last;
    socket.open();

    socket.drop(ABNORMAL_CLOSE_CODE);
    vi.advanceTimersByTime(LIVE_PING_INTERVAL_MS);

    expect(socket.sent.filter((data) => data === LIVE_PING)).toHaveLength(0);
  });

  it.each([
    ['a wrong key', 4001],
    ['a deleted game', 4004],
  ])('gives up after the close of %s', (_case, closeCode) => {
    const { onStatusChange } = startClient();
    FakeSocket.last.open();

    FakeSocket.last.drop(closeCode);
    vi.advanceTimersByTime(60000);

    expect(FakeSocket.instances).toHaveLength(1);
    expect(onStatusChange).toHaveBeenLastCalledWith({ status: LIVE_STATUSES.closed, closeCode });
  });

  it('tries again when the socket cannot be built', () => {
    const createSocket = vi.fn()
      .mockImplementationOnce(() => { throw new SyntaxError('Invalid URL'); })
      .mockImplementation((url) => new FakeSocket(url));
    const onStatusChange = vi.fn();
    createLiveClient({
      url: URL, seatKey: 'key', onMessage: vi.fn(), onStatusChange, createSocket,
    });

    vi.advanceTimersByTime(1000);

    expect(FakeSocket.instances).toHaveLength(1);
    expect(getStatuses(onStatusChange)).toEqual(
      [LIVE_STATUSES.connecting, LIVE_STATUSES.reconnecting],
    );
  });

  it('sends a message only while the socket is open', () => {
    const { client } = startClient();

    expect(client.send({ type: 'play', column: 4 })).toBe(false);
    FakeSocket.last.open();
    expect(client.send({ type: 'play', column: 4 })).toBe(true);

    expect(FakeSocket.last.sentMessages.at(-1)).toEqual({ type: 'play', column: 4 });
  });

  it('closes the socket for good once stopped', () => {
    const { client, onStatusChange } = startClient();
    FakeSocket.last.open();

    client.stop();
    FakeSocket.last.drop(1000);
    vi.advanceTimersByTime(60000);

    expect(FakeSocket.instances).toHaveLength(1);
    expect(FakeSocket.last.closeCode).toBe(1000);
    expect(getStatuses(onStatusChange)).not.toContain(LIVE_STATUSES.reconnecting);
  });

  it('cancels a planned try once stopped', () => {
    const { client } = startClient();
    FakeSocket.last.drop(ABNORMAL_CLOSE_CODE);

    client.stop();
    vi.advanceTimersByTime(60000);

    expect(FakeSocket.instances).toHaveLength(1);
  });
});

describe('a live client whose game may be gone', () => {
  /** What the page is told once the server says that the game is gone. */
  const GONE = { status: LIVE_STATUSES.closed, closeCode: 4004 };

  /**
   * Makes each try fail, and checks that the next one comes after its delay, no sooner.
   * @param {number[]} delays - The delays expected after each try, in milliseconds.
   */
  const failTries = async ([delay, ...nextDelays]) => {
    const triesCount = FakeSocket.instances.length;
    FakeSocket.last.drop(ABNORMAL_CLOSE_CODE);
    await vi.advanceTimersByTimeAsync(delay - 1);
    expect(FakeSocket.instances).toHaveLength(triesCount);
    await vi.advanceTimersByTimeAsync(1);
    expect(FakeSocket.instances).toHaveLength(triesCount + 1);

    if (nextDelays.length > 0) await failTries(nextDelays);
  };

  it('ends the connection when the socket could not open and the server has no such game', async () => {
    const { onStatusChange } = startClient({ checkGameGone: async () => true });

    FakeSocket.last.drop(ABNORMAL_CLOSE_CODE);
    await vi.advanceTimersByTimeAsync(0);
    expect(onStatusChange).toHaveBeenLastCalledWith(GONE);

    await vi.advanceTimersByTimeAsync(60000);
    expect(FakeSocket.instances).toHaveLength(1);
    expect(onStatusChange.mock.calls.filter(([{ status }]) => status === LIVE_STATUSES.closed))
      .toHaveLength(1);
  });

  it('ends the connection after a cut in mid-game, at the first try that fails', async () => {
    const checkGameGone = vi.fn(async () => true);
    const { onStatusChange } = startClient({ checkGameGone });
    FakeSocket.last.open();
    FakeSocket.last.receive(STATE);

    FakeSocket.last.drop(ABNORMAL_CLOSE_CODE);
    await vi.advanceTimersByTimeAsync(1000);
    expect(checkGameGone).not.toHaveBeenCalled();
    FakeSocket.last.drop(ABNORMAL_CLOSE_CODE);
    await vi.advanceTimersByTimeAsync(0);

    expect(onStatusChange).toHaveBeenLastCalledWith(GONE);
  });

  it('keeps trying at the same rhythm, for ever, while the server does not say so', async () => {
    const checkGameGone = vi.fn(async () => false);
    const { onStatusChange } = startClient({ checkGameGone });

    await failTries([1000, 2000, 4000, ...Array(20).fill(8000)]);

    expect(checkGameGone).toHaveBeenCalledTimes(23);
    expect(getStatuses(onStatusChange)).not.toContain(LIVE_STATUSES.closed);
  });

  it('does not wait for the answer to try again', () => {
    startClient({ checkGameGone: () => new Promise(() => {}) });

    FakeSocket.last.drop(ABNORMAL_CLOSE_CODE);
    vi.advanceTimersByTime(1000);

    expect(FakeSocket.instances).toHaveLength(2);
  });

  it('closes the socket that a new try is opening when the answer comes', async () => {
    let answer;
    const { onStatusChange } = startClient({
      checkGameGone: () => new Promise((resolve) => { answer = resolve; }),
    });
    FakeSocket.last.drop(ABNORMAL_CLOSE_CODE);
    await vi.advanceTimersByTimeAsync(1000);

    answer(true);
    await vi.advanceTimersByTimeAsync(0);
    FakeSocket.last.drop(1000);
    await vi.advanceTimersByTimeAsync(60000);

    expect(FakeSocket.instances).toHaveLength(2);
    expect(FakeSocket.last.closeCode).toBe(1000);
    expect(onStatusChange).toHaveBeenLastCalledWith(GONE);
  });

  it.each([
    ['is live again', () => {
      FakeSocket.last.open();
      FakeSocket.last.receive(STATE);
    }],
    ['was stopped', ({ client }) => client.stop()],
  ])('ignores an answer that comes once the client %s', async (_case, act) => {
    let answer;
    const { client, onStatusChange } = startClient({
      checkGameGone: () => new Promise((resolve) => { answer = resolve; }),
    });
    FakeSocket.last.drop(ABNORMAL_CLOSE_CODE);
    await vi.advanceTimersByTimeAsync(1000);

    act({ client });
    answer(true);
    await vi.advanceTimersByTimeAsync(0);

    expect(getStatuses(onStatusChange)).not.toContain(LIVE_STATUSES.closed);
  });

  it.each([4001, 4004])('asks nothing after the final close %i', async (closeCode) => {
    const checkGameGone = vi.fn(async () => true);
    startClient({ checkGameGone });

    FakeSocket.last.drop(closeCode);
    await vi.advanceTimersByTimeAsync(0);

    expect(checkGameGone).not.toHaveBeenCalled();
  });
});

describe('createAimSender', () => {
  /** @returns {{ sender: object, send: import('vitest').Mock }} A sender on fake timers. */
  const startSender = () => {
    const send = vi.fn();
    return { sender: createAimSender({ send }), send };
  };

  /** @param {import('vitest').Mock} send - The send function. @returns {Array} The columns. */
  const getColumns = (send) => send.mock.calls.map(([{ column }]) => column);

  it('sends the first aim at once', () => {
    const { sender, send } = startSender();

    sender.aim(3);

    expect(send).toHaveBeenCalledWith({ type: 'aim', column: 3 });
  });

  it('sends an aim only when the column changes', () => {
    const { sender, send } = startSender();

    sender.aim(3);
    vi.advanceTimersByTime(200);
    sender.aim(3);
    vi.advanceTimersByTime(200);

    expect(getColumns(send)).toEqual([3]);
  });

  it('sends at most one aim every 100 ms, the last one winning', () => {
    const { sender, send } = startSender();

    sender.aim(1);
    sender.aim(2);
    sender.aim(3);
    vi.advanceTimersByTime(99);
    expect(getColumns(send)).toEqual([1]);

    vi.advanceTimersByTime(1);
    expect(getColumns(send)).toEqual([1, 3]);
  });

  it('sends nothing when the column comes back to the one sent within 100 ms', () => {
    const { sender, send } = startSender();

    sender.aim(1);
    sender.aim(2);
    sender.aim(1);
    vi.advanceTimersByTime(100);

    expect(getColumns(send)).toEqual([1]);
  });

  it('sends null once the player aims at no column', () => {
    const { sender, send } = startSender();

    sender.aim(4);
    vi.advanceTimersByTime(100);
    sender.aim(null);

    expect(getColumns(send)).toEqual([4, null]);
  });

  it('sends nothing for no column before any aim', () => {
    const { sender, send } = startSender();

    sender.aim(null);

    expect(send).not.toHaveBeenCalled();
  });

  it('sends the same column again after a reset, and drops a planned aim', () => {
    const { sender, send } = startSender();
    sender.aim(2);
    sender.aim(5);

    sender.reset();
    vi.advanceTimersByTime(100);
    sender.aim(2);

    expect(getColumns(send)).toEqual([2, 2]);
  });
});

describe('isStateMessage', () => {
  const VALID_STATE = {
    type: 'state',
    you: 'yellow',
    game: { state: 'playing', board: [[0, 0], [0, 0]] },
    players: { red: { nickname: null, online: true }, yellow: null },
  };

  it('takes a state that the page can show', () => {
    expect(isStateMessage(VALID_STATE)).toBe(true);
  });

  it.each([
    ['another type', { ...VALID_STATE, type: 'aim' }],
    ['an unknown seat', { ...VALID_STATE, you: 'green' }],
    ['an inherited seat', { ...VALID_STATE, you: 'toString' }],
    ['no game', { ...VALID_STATE, game: undefined }],
    ['a game without a state', { ...VALID_STATE, game: { board: [[0]] } }],
    ['a board it cannot draw', { ...VALID_STATE, game: { state: 'playing', board: [[0], [0, 0]] } }],
    ['no host', { ...VALID_STATE, players: { red: null, yellow: null } }],
    ['no players', { ...VALID_STATE, players: undefined }],
  ])('refuses a state with %s', (_case, message) => {
    expect(isStateMessage(message)).toBe(false);
  });
});
