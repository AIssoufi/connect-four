// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import pageHtml from './play.html?raw';
import {
  AIM_CLASS_NAMES, GAME_FULL_MESSAGE, MESSAGE_ACTION_LABELS, MESSAGE_ACTIONS,
  NO_REMATCH_OFFER_MESSAGE, NOT_YOUR_TURN_MESSAGE, SELECTORS, TOO_MANY_STARTS_MESSAGE,
} from './constants.js';
import {
  BOARD_GIVEN_HEIGHT_PROPERTY, COPY_FAILED_MESSAGE, MOVE_NOT_SENT_MESSAGE,
  OPPONENT_LEFT_DIALOG_DELAY_MS, QUIT_NOT_SENT_MESSAGE, REMATCH_NOT_SENT_MESSAGE, STORAGE_KEYS,
} from './online-constants.js';
import { goTo, reloadPage } from './navigation.js';
import FakeSocket from './test-utils/fake-socket.js';
import hidePage from './test-utils/hide-page.js';
import showPage from './test-utils/show-page.js';

vi.mock('./navigation.js', () => ({ goTo: vi.fn(), reloadPage: vi.fn() }));

const CODE = 'K7M2QX';
const RED_KEY = 'red-key';
const YELLOW_KEY = 'yellow-key';
const ORIGIN = 'http://localhost:3000';
const LIVE_URL = `ws://localhost:3000/online/${CODE}/live`;

/** The players once both joined and are online. */
const BOTH_ONLINE = {
  red: { nickname: 'Issoufi', online: true },
  yellow: { nickname: 'Karim', online: true },
};

/** The players while the guest has not joined. */
const HOST_ALONE = { red: { nickname: 'Issoufi', online: true }, yellow: null };

/** The players once the guest left. */
const GUEST_AWAY = { ...BOTH_ONLINE, yellow: { nickname: 'Karim', online: false } };

/** An empty board of 2 rows and 3 columns. */
const EMPTY_BOARD = [[0, 0, 0], [0, 0, 0]];

/** The board once red played in the first column: yellow plays next. */
const BOARD_AFTER_RED_MOVE = [[0, 0, 0], ['red', 0, 0]];

/**
 * Builds a `state` message of the server.
 * @param {object} params
 * @param {string} params.you - The seat of the socket.
 * @param {object} [params.players] - The players.
 * @param {Array<Array<string|number>>} [params.board] - The board, top row first.
 * @param {string} [params.lastPlayerWhoPlayed] - The player who played last.
 * @param {object} [params.game] - More fields of the game, such as its state.
 * @param {object} [params.score] - The rounds that each seat won.
 * @param {number} [params.round] - The number of the round.
 * @param {object} [params.rematch] - The offer of rematch, none by default.
 * @returns {object} The message.
 */
const buildState = ({
  you, players = BOTH_ONLINE, board = EMPTY_BOARD, lastPlayerWhoPlayed = 'nobody', game = {},
  score = { red: 0, yellow: 0 }, round = 1, rematch = { offeredBy: null },
}) => ({
  type: 'state',
  you,
  game: {
    players: ['red', 'yellow'],
    lastPlayerWhoPlayed,
    winner: 'no winner',
    state: 'playing',
    board,
    winningCells: [],
    endReason: null,
    ...game,
  },
  players,
  score,
  round,
  rematch,
});

/** The fake `fetch` of the page, which answers what each test sets. */
const fetchApi = vi.fn();

/**
 * Builds a response of the API.
 * @param {object} params
 * @param {number} [params.status] - The HTTP status, 200 by default.
 * @param {unknown} params.body - The JSON body.
 * @returns {Pick<Response, 'ok' | 'status' | 'json'>} The response.
 */
const respond = ({ status = 200, body }) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

/** Waits until the answers of the fake API are read and the page shows them. */
const settle = () => new Promise((resolve) => {
  setTimeout(resolve);
});

/**
 * The listeners that the page of a test added to the document and to the window once loaded, such
 * as the one of the keys pressed outside the board, which the next test must not run: each one is
 * its target, then what `addEventListener` took.
 */
const pageListeners = [];

/**
 * Puts the elements of `play.html` in the document, without its script, at an address, then
 * loads `play.js` as a new module and runs what it does once the page is loaded, as
 * `main.test.js` does. The listeners that it adds to the document and to the window are kept, so
 * that `afterEach` removes them.
 * @param {string} route - The path of the page, such as `/p/K7M2QX`.
 */
const loadPage = async (route) => {
  window.history.replaceState(null, '', route);
  const page = new DOMParser().parseFromString(pageHtml, 'text/html');
  page.querySelectorAll('script').forEach((scriptElem) => scriptElem.remove());
  document.body.innerHTML = page.body.innerHTML;

  const addListener = vi.spyOn(document, 'addEventListener');
  const addWindowListener = vi.spyOn(window, 'addEventListener');
  vi.resetModules();
  await import('./play.js');
  const [, onPageLoaded] = addListener.mock.calls.find(([type]) => type === 'DOMContentLoaded');
  addListener.mockClear();
  onPageLoaded();
  pageListeners.push(
    ...addListener.mock.calls.map((call) => [document, ...call]),
    ...addWindowListener.mock.calls.map((call) => [window, ...call]),
  );
  addListener.mockRestore();
  addWindowListener.mockRestore();
  await settle();
};

/**
 * Presses a key on the focused element, as a keyboard does.
 * @param {KeyboardEventInit} init - The key and its modifiers.
 * @returns {KeyboardEvent} The event, to check whether the page cancelled it.
 */
const pressKey = (init) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  document.activeElement.dispatchEvent(event);
  return event;
};

/**
 * Keeps a seat on the device, as a page that created or joined the game did.
 * @param {object} params
 * @param {string} params.seat - The color of the seat.
 * @param {string} params.seatKey - Its key.
 */
const keepSeat = ({ seat, seatKey }) => {
  localStorage.setItem(`${STORAGE_KEYS.seatPrefix}${CODE}`, JSON.stringify({ seat, seatKey }));
};

/** @returns {object|null} The seat that the device keeps for the game. */
const readKeptSeat = () => JSON.parse(localStorage.getItem(`${STORAGE_KEYS.seatPrefix}${CODE}`));

/**
 * Loads the page of a game whose seat the device holds, and opens its live socket.
 * @param {object} params
 * @param {string} params.seat - The color of the seat.
 * @param {object} [params.state] - The first `state` of the server, none by default.
 * @returns {Promise<FakeSocket>} The live socket.
 */
const loadSeatedPage = async ({ seat, state }) => {
  keepSeat({ seat, seatKey: seat === 'red' ? RED_KEY : YELLOW_KEY });
  await loadPage(`/p/${CODE}`);
  const socket = FakeSocket.last;
  socket.open();
  if (state) socket.receive(state);
  return socket;
};

/** @returns {string} The view that the page shows. */
const getView = () => {
  const shownViews = Array.from(document.querySelectorAll('[data-view-name]'))
    .filter((viewElem) => !viewElem.hidden);
  expect(shownViews).toHaveLength(1);
  return shownViews[0].dataset.viewName;
};

/**
 * Reads the text of an element of the page.
 * @param {string} selector - The selector of the element.
 * @returns {string} Its text, without its outer spaces.
 */
const getText = (selector) => document.querySelector(selector).textContent.trim();

/** @returns {HTMLButtonElement[]} The column buttons of the control panel. */
const getPickers = () => Array.from(document.querySelector(SELECTORS.controlPanel).children);

/**
 * Presses a column with a pointer, then clicks it, as a mouse or a finger does.
 * @param {object} params
 * @param {number} params.columnIndex - The index of the column.
 * @param {string} [params.pointerType] - `mouse` or `touch`.
 */
const pressColumn = ({ columnIndex, pointerType = 'mouse' }) => {
  const pickerElem = getPickers()[columnIndex];
  const pressEvent = new Event('pointerdown', { bubbles: true });
  Object.defineProperty(pressEvent, 'pointerType', { value: pointerType });
  pickerElem.dispatchEvent(pressEvent);
  pickerElem.click();
};

/**
 * @param {object} params
 * @param {number} params.rowIndex - A row, from 0 for the top one.
 * @param {number} params.columnIndex - A column, from 0.
 * @returns {HTMLElement} The cell of the board.
 */
const getCell = ({ rowIndex, columnIndex }) => (
  document.querySelector(SELECTORS.board).children[rowIndex].children[columnIndex]
);

/**
 * Sends a pointer event to an element of the play area.
 * @param {object} params
 * @param {string} params.type - The type of the event.
 * @param {Element} params.target - The element under the pointer.
 */
const sendPointerEvent = ({ type, target }) => {
  const event = new Event(type, { bubbles: type !== 'pointerleave' });
  Object.defineProperty(event, 'pointerType', { value: 'mouse' });
  target.dispatchEvent(event);
};

/**
 * @param {FakeSocket} socket - The live socket.
 * @param {string} type - A type of message.
 * @returns {object[]} The messages of that type that the page sent.
 */
const getSent = (socket, type) => socket.sentMessages.filter((message) => message.type === type);

/** The clipboard of the page, which the tests that copy set. */
let clipboard;

beforeEach(() => {
  localStorage.clear();
  FakeSocket.reset();
  fetchApi.mockReset();
  vi.mocked(goTo).mockReset();
  vi.mocked(reloadPage).mockReset();
  vi.stubGlobal('fetch', fetchApi);
  vi.stubGlobal('WebSocket', FakeSocket);
  clipboard = { writeText: vi.fn(async () => {}) };
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  pageListeners.splice(0).forEach(([target, type, listener, options]) => {
    target.removeEventListener(type, listener, options);
  });
});

describe('the creation of a game at /online/new', () => {
  it('creates a game with the nickname of the device, keeps its seat and invites the opponent', async () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Issoufi');
    fetchApi.mockResolvedValueOnce(respond({
      status: 201, body: { code: CODE, seat: 'red', seatKey: RED_KEY },
    }));

    await loadPage('/online/new');

    const [route, init] = fetchApi.mock.calls[0];
    expect(route).toBe('/online');
    expect(JSON.parse(init.body)).toEqual({ nickname: 'Issoufi' });
    expect(readKeptSeat()).toEqual({ seat: 'red', seatKey: RED_KEY });
    expect(window.location.pathname).toBe(`/p/${CODE}`);
    expect(getView()).toBe('loading');
    expect(getText('#loading-text')).toBe('Connexion à la partie…');

    const socket = FakeSocket.last;
    expect(socket.url).toBe(LIVE_URL);
    socket.open();
    expect(socket.sentMessages).toEqual([{ type: 'hello', seatKey: RED_KEY }]);

    socket.receive(buildState({ you: 'red', players: HOST_ALONE }));
    expect(getView()).toBe('invite');
    expect(getText('#invite-link')).toBe(`localhost:3000/p/${CODE}`);
    expect(Array.from(document.querySelectorAll('.code-tile'), (tile) => tile.textContent))
      .toEqual([...CODE]);
    expect(document.querySelector('#invite-code').getAttribute('aria-label'))
      .toBe(`Code de la partie\u00a0: ${CODE}`);
    expect(getText('#invite-host-name')).toBe('Issoufi');
    expect(document.querySelector('#cancel-invite').hidden).toBe(false);
    expect(document.querySelector('#leave-game').hidden).toBe(true);
    expect(document.querySelector('#share-link').hidden).toBe(true);
    expect(getText('#connection-status')).toBe('En direct');
  });

  it('creates a game without a nickname when the device has none', async () => {
    fetchApi.mockResolvedValueOnce(respond({
      status: 201, body: { code: CODE, seat: 'red', seatKey: RED_KEY },
    }));

    await loadPage('/online/new');

    expect(JSON.parse(fetchApi.mock.calls[0][1].body)).toEqual({});
  });

  it('explains a refused start, and keeps the page where it is', async () => {
    fetchApi.mockResolvedValueOnce(respond({
      status: 429, body: { code: 'too_many_starts', message: '...' },
    }));

    await loadPage('/online/new');

    expect(getView()).toBe('loading');
    expect(getText('#loading-message')).toBe(TOO_MANY_STARTS_MESSAGE);
    expect(window.location.pathname).toBe('/online/new');
    expect(FakeSocket.instances).toHaveLength(0);
  });

  it('tries again from the button of a network failure', async () => {
    fetchApi.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fetchApi.mockResolvedValueOnce(respond({
      status: 201, body: { code: CODE, seat: 'red', seatKey: RED_KEY },
    }));
    await loadPage('/online/new');

    const retryElem = document.querySelector(`#loading-alert [data-action="${MESSAGE_ACTIONS.retry}"]`);
    expect(retryElem.textContent).toBe(MESSAGE_ACTION_LABELS[MESSAGE_ACTIONS.retry]);
    retryElem.click();
    await settle();

    expect(fetchApi).toHaveBeenCalledTimes(2);
    expect(FakeSocket.instances).toHaveLength(1);
  });

  it('sends the quit of a game that the host cancels, and forgets its seat', async () => {
    const socket = await loadSeatedPage({
      seat: 'red', state: buildState({ you: 'red', players: HOST_ALONE }),
    });
    const cancelElem = document.querySelector('#cancel-invite');
    cancelElem.addEventListener('click', (event) => event.preventDefault());

    cancelElem.click();

    expect(cancelElem.getAttribute('href')).toBe('/');
    expect(getSent(socket, 'quit')).toEqual([{ type: 'quit' }]);
    expect(readKeptSeat()).toBeNull();
    expect(socket.closeCode).toBe(1000);
  });

  it('lets the host cancel offline: the link leads home, without a message nor a new try', async () => {
    const socket = await loadSeatedPage({
      seat: 'red', state: buildState({ you: 'red', players: HOST_ALONE }),
    });
    vi.useFakeTimers();
    socket.drop(1006);
    const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
    let isLinkFollowed;
    document.addEventListener('click', (event) => {
      isLinkFollowed = !event.defaultPrevented;
      event.preventDefault();
    }, { once: true });

    document.querySelector('#cancel-invite').dispatchEvent(clickEvent);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(isLinkFollowed).toBe(true);
    expect(getSent(socket, 'quit')).toEqual([]);
    expect(FakeSocket.instances).toHaveLength(1);
    expect(readKeptSeat()).toBeNull();
    expect(getText('#invite-alert')).toBe('');
  });

  it('copies the link, says so for a moment, then shows the label again', async () => {
    await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red', players: HOST_ALONE }) });
    vi.useFakeTimers();

    document.querySelector('#copy-link').click();
    await vi.advanceTimersByTimeAsync(0);

    expect(clipboard.writeText).toHaveBeenCalledWith(`${ORIGIN}/p/${CODE}`);
    expect(getText('#copy-link')).toBe('Lien copié');
    expect(getText('#copy-status')).toBe('Lien copié');
    await vi.advanceTimersByTimeAsync(2000);
    expect(getText('#copy-link')).toBe('Copier le lien');
    expect(getText('#copy-status')).toBe('');
  });

  it('says in the line of the host that their connection is lost, until it is back', async () => {
    const state = buildState({ you: 'red', players: HOST_ALONE });
    const socket = await loadSeatedPage({ seat: 'red', state });
    const presenceElem = document.querySelector('#invite-host-presence');
    expect(presenceElem.textContent).toBe('Toi · en ligne');
    expect(presenceElem.classList.contains('is-warning')).toBe(false);
    vi.useFakeTimers();

    socket.drop(1006);

    expect(getView()).toBe('invite');
    expect(presenceElem.textContent).toBe('Toi · reconnexion…');
    expect(presenceElem.classList.contains('is-warning')).toBe(true);
    expect(document.querySelector('[data-view-name="invite"]').textContent)
      .not.toContain('Toi · en ligne');

    vi.advanceTimersByTime(1000);
    FakeSocket.last.open();
    expect(presenceElem.textContent).toBe('Toi · reconnexion…');

    FakeSocket.last.receive(state);
    expect(presenceElem.textContent).toBe('Toi · en ligne');
    expect(presenceElem.classList.contains('is-warning')).toBe(false);
  });

  it('leaves the lost connection to the one status that screen readers announce', async () => {
    const state = buildState({ you: 'red', players: HOST_ALONE });
    const socket = await loadSeatedPage({ seat: 'red', state });
    vi.useFakeTimers();

    socket.drop(1006);

    const announcedTexts = [...document.querySelectorAll('[role="status"], [role="alert"], [aria-live]')]
      .filter((elem) => !elem.closest('[hidden]'))
      .map((elem) => elem.textContent.trim())
      .filter((text) => text !== '');
    expect(announcedTexts).toEqual(['Reconnexion…']);
  });

  it('still copies the link while the connection is lost', async () => {
    const state = buildState({ you: 'red', players: HOST_ALONE });
    const socket = await loadSeatedPage({ seat: 'red', state });
    vi.useFakeTimers();
    socket.drop(1006);

    document.querySelector('#copy-link').click();
    await vi.advanceTimersByTimeAsync(0);

    expect(clipboard.writeText).toHaveBeenCalledWith(`${ORIGIN}/p/${CODE}`);
    expect(getText('#copy-link')).toBe('Lien copié');
    expect(getText('#invite-host-presence')).toBe('Toi · reconnexion…');
  });

  it('explains that the browser refused to copy the link', async () => {
    clipboard.writeText.mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
    await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red', players: HOST_ALONE }) });

    document.querySelector('#copy-link').click();
    await settle();

    expect(getText('#invite-message')).toBe(COPY_FAILED_MESSAGE);
    expect(getText('#copy-link')).toBe('Copier le lien');
  });

  it('shares the link where the browser has a share sheet', async () => {
    const share = vi.fn(async () => {});
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red', players: HOST_ALONE }) });

    const shareElem = document.querySelector('#share-link');
    expect(shareElem.hidden).toBe(false);
    shareElem.click();
    await settle();

    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: `${ORIGIN}/p/${CODE}` }));
    expect(clipboard.writeText).not.toHaveBeenCalled();
    delete navigator.share;
  });

  it('shows the game once the guest joins', async () => {
    const socket = await loadSeatedPage({
      seat: 'red', state: buildState({ you: 'red', players: HOST_ALONE }),
    });

    socket.receive(buildState({ you: 'red' }));

    expect(getView()).toBe('game');
    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
  });
});

describe('a visitor of the link of a game', () => {
  it('keeps the arrows, Home and End in the field of the nickname', async () => {
    fetchApi.mockResolvedValueOnce(respond({
      body: { code: CODE, state: 'playing', players: HOST_ALONE },
    }));
    await loadPage(`/p/${CODE}`);
    const nicknameElem = document.querySelector('#nickname');
    nicknameElem.focus();

    const events = ['ArrowLeft', 'ArrowRight', 'Home', 'End'].map((key) => pressKey({ key }));

    expect(getView()).toBe('join');
    expect(events.map((event) => event.defaultPrevented)).toEqual([false, false, false, false]);
    expect(document.activeElement).toBe(nicknameElem);
  });

  it('sees the invitation of the host, with the nickname of the device, and joins', async () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Karim');
    fetchApi.mockResolvedValueOnce(respond({
      body: { code: CODE, state: 'playing', players: HOST_ALONE },
    }));
    await loadPage(`/p/${CODE.toLowerCase()}`);

    expect(fetchApi).toHaveBeenCalledWith(`/online/${CODE}`, undefined);
    expect(getView()).toBe('join');
    expect(getText('#join-title')).toBe('Issoufi t’invite à une partie');
    expect(getText('#join-detail')).toBe('Tu joueras les jaunes. Issoufi commence avec les rouges.');
    expect(getText('#join-host-name')).toBe('Issoufi');
    expect(getText('#join-host-presence')).toBe('En ligne');
    expect(document.querySelector('#nickname').value).toBe('Karim');

    fetchApi.mockResolvedValueOnce(respond({ body: { seat: 'yellow', seatKey: YELLOW_KEY } }));
    document.querySelector('#nickname').value = '  Karim B ';
    document.querySelector('#join-button').click();
    await settle();

    const [route, init] = fetchApi.mock.calls[1];
    expect(route).toBe(`/online/${CODE}/join`);
    expect(JSON.parse(init.body)).toEqual({ nickname: 'Karim B' });
    expect(readKeptSeat()).toEqual({ seat: 'yellow', seatKey: YELLOW_KEY });
    expect(localStorage.getItem(STORAGE_KEYS.nickname)).toBe('Karim B');
    FakeSocket.last.open();
    expect(FakeSocket.last.sentMessages).toEqual([{ type: 'hello', seatKey: YELLOW_KEY }]);

    FakeSocket.last.receive(buildState({ you: 'yellow' }));
    expect(getView()).toBe('game');
    expect(getText(SELECTORS.status)).toBe('Issoufi réfléchit');
  });

  it('invites without a name when the host gave none, and shows them offline', async () => {
    fetchApi.mockResolvedValueOnce(respond({
      body: { code: CODE, state: 'playing', players: { red: { nickname: null, online: false }, yellow: null } },
    }));

    await loadPage(`/p/${CODE}`);

    expect(getText('#join-title')).toBe('On t’invite à une partie');
    expect(getText('#join-host-presence')).toBe('Hors ligne');
    expect(document.querySelector('#nickname').value).toBe('');
  });

  it('says under the field that the opponent sees the nickname, and joins without one', async () => {
    fetchApi.mockResolvedValueOnce(respond({
      body: { code: CODE, state: 'playing', players: HOST_ALONE },
    }));
    await loadPage(`/p/${CODE}`);

    const nicknameElem = document.querySelector('#nickname');
    const noteElem = document.getElementById(nicknameElem.getAttribute('aria-describedby'));
    expect(noteElem.textContent).toBe('Pas de compte. Si tu mets un pseudo, ton adversaire le verra.');
    expect(nicknameElem.nextElementSibling).toBe(noteElem);
    expect(document.querySelector('#join-form .screen-actions').textContent.trim())
      .toBe('Rejoindre la partie');

    expect(nicknameElem.value).toBe('');
    fetchApi.mockResolvedValueOnce(respond({ body: { seat: 'yellow', seatKey: YELLOW_KEY } }));
    document.querySelector('#join-button').click();
    await settle();

    const [route, init] = fetchApi.mock.calls[1];
    expect(route).toBe(`/online/${CODE}/join`);
    expect(JSON.parse(init.body).nickname ?? '').toBe('');
    expect(readKeptSeat()).toEqual({ seat: 'yellow', seatKey: YELLOW_KEY });
  });

  it.each([
    ['a game whose yellow seat is taken', { state: 'playing', players: BOTH_ONLINE }],
    ['a game that is over', { state: 'won', players: HOST_ALONE }],
  ])('sees that %s is no longer available', async (_case, body) => {
    fetchApi.mockResolvedValueOnce(respond({ body: { code: CODE, ...body } }));

    await loadPage(`/p/${CODE}`);

    expect(getView()).toBe('unavailable');
  });

  it('offers to create a game or to type another code once the game is unavailable', async () => {
    fetchApi.mockResolvedValueOnce(respond({
      status: 404, body: { code: 'game_not_found', message: '...' },
    }));

    await loadPage(`/p/${CODE}`);

    const links = [...document.querySelectorAll('[data-view-name="unavailable"] .screen-actions a')];
    expect(links.map((linkElem) => [linkElem.textContent, linkElem.getAttribute('href')])).toEqual([
      ['Créer ma partie', '/online/new'],
      ['Saisir un autre code', '/code'],
    ]);
  });

  it('sees that a code without a game is no longer available', async () => {
    fetchApi.mockResolvedValueOnce(respond({
      status: 404, body: { code: 'game_not_found', message: '...' },
    }));

    await loadPage(`/p/${CODE}`);

    expect(getView()).toBe('unavailable');
  });

  it.each([
    ['a value that is no code', '/p/not-a-code'],
    ['no code', '/play'],
  ])('sees at once that %s holds no game', async (_case, route) => {
    await loadPage(route);

    expect(getView()).toBe('unavailable');
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it('sees that the game is no longer available when another guest joined first', async () => {
    fetchApi.mockResolvedValueOnce(respond({
      body: { code: CODE, state: 'playing', players: HOST_ALONE },
    }));
    fetchApi.mockResolvedValueOnce(respond({
      status: 409, body: { code: 'game_full', message: '...' },
    }));
    await loadPage(`/p/${CODE}`);

    document.querySelector('#join-button').click();
    await settle();

    expect(getView()).toBe('unavailable');
    expect(readKeptSeat()).toBeNull();
    expect(getText('#join-alert')).not.toBe(GAME_FULL_MESSAGE);
  });

  it('explains a refused nickname next to the field', async () => {
    fetchApi.mockResolvedValueOnce(respond({
      body: { code: CODE, state: 'playing', players: HOST_ALONE },
    }));
    fetchApi.mockResolvedValueOnce(respond({
      status: 400, body: { code: 'invalid_nickname', message: '...' },
    }));
    await loadPage(`/p/${CODE}`);

    document.querySelector('#join-button').click();
    await settle();

    expect(getView()).toBe('join');
    expect(getText('#join-alert')).toContain('Pseudo refusé');
  });

  it('sends one join at a time', async () => {
    fetchApi.mockResolvedValueOnce(respond({
      body: { code: CODE, state: 'playing', players: HOST_ALONE },
    }));
    await loadPage(`/p/${CODE}`);
    fetchApi.mockReturnValueOnce(new Promise(() => {}));

    document.querySelector('#join-button').click();
    document.querySelector('#join-button').click();

    expect(fetchApi).toHaveBeenCalledTimes(2);
  });
});

describe('the game of a seat', () => {
  it('opens the live socket of the seat that the device keeps, without reading the game', async () => {
    const socket = await loadSeatedPage({ seat: 'yellow' });

    expect(fetchApi).not.toHaveBeenCalled();
    expect(socket.url).toBe(LIVE_URL);
    expect(socket.sentMessages).toEqual([{ type: 'hello', seatKey: YELLOW_KEY }]);
    expect(getView()).toBe('loading');
  });

  it('names the players, marks the player of the page, and shows that both are online', async () => {
    await loadSeatedPage({
      seat: 'yellow', state: buildState({ you: 'yellow', board: BOARD_AFTER_RED_MOVE, lastPlayerWhoPlayed: 'red' }),
    });

    expect(getView()).toBe('game');
    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
    expect(document.querySelector('#player-yellow').getAttribute('aria-label'))
      .toBe('Karim, toi, jaune, à ton tour');
    expect(getText('#player-yellow .player-chip-line')).toBe('Toi · 3 jetons');
    expect(getText('#player-red .player-chip-line')).toBe('2 jetons');
    expect(document.querySelector('#player-red').classList.contains('is-opponent')).toBe(true);
    expect(document.querySelector('#player-yellow .tokens-bar-fill')).not.toBeNull();
    expect(getText('#player-yellow')).not.toContain('(toi)');
    expect(document.querySelector('#player-red').getAttribute('aria-label'))
      .toBe('Issoufi, rouge, en ligne');
    expect(document.querySelector('#leave-game').hidden).toBe(false);
    expect(getText('#connection-status')).toBe('Connecté en direct avec Issoufi');
    expect(getText('#connection-pill')).toBe('En direct');
  });

  it('plays a column on the turn of the player, once until the next state', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    pressColumn({ columnIndex: 1 });
    pressColumn({ columnIndex: 2 });

    expect(getSent(socket, 'play')).toEqual([{ type: 'play', column: 2 }]);

    socket.receive(buildState({
      you: 'red', board: [[0, 0, 0], [0, 'red', 0]], lastPlayerWhoPlayed: 'red',
    }));
    expect(getText(SELECTORS.status)).toBe('Karim réfléchit');
    expect(getPickers().map((pickerElem) => pickerElem.getAttribute('aria-disabled')))
      .toEqual(['true', 'true', 'true']);
  });

  it('plays nothing on the turn of the opponent', async () => {
    const socket = await loadSeatedPage({ seat: 'yellow', state: buildState({ you: 'yellow' }) });

    pressColumn({ columnIndex: 0 });

    expect(getSent(socket, 'play')).toEqual([]);
  });

  it('brings an arrow on the page to the columns, and plays the column with Enter', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    const event = pressKey({ key: 'End' });
    // A browser clicks the focused button on Enter; jsdom does not, so the test does.
    pressKey({ key: 'Enter' });
    document.activeElement.click();

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(getPickers()[2]);
    expect(getSent(socket, 'play')).toEqual([{ type: 'play', column: 3 }]);
  });

  it('leaves an arrow pressed on the page to the page on the turn of the opponent', async () => {
    await loadSeatedPage({ seat: 'yellow', state: buildState({ you: 'yellow' }) });

    const event = pressKey({ key: 'ArrowRight' });

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });

  it('leaves an arrow on the page to the page while the host waits for a guest', async () => {
    await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red', players: HOST_ALONE }) });

    const event = pressKey({ key: 'ArrowRight' });

    expect(getView()).not.toBe('game');
    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });

  it('aims with a first tap on a touch screen, and plays with a second tap on the column', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    pressColumn({ columnIndex: 2, pointerType: 'touch' });

    expect(getSent(socket, 'play')).toEqual([]);
    expect(getSent(socket, 'aim')).toEqual([{ type: 'aim', column: 3 }]);
    expect(getText('#touch-hint')).toBe('Touche encore la colonne 3 pour lâcher ton jeton.');
    expect(getPickers()[2].classList.contains(AIM_CLASS_NAMES.picker)).toBe(true);

    pressColumn({ columnIndex: 2, pointerType: 'touch' });

    expect(getSent(socket, 'play')).toEqual([{ type: 'play', column: 3 }]);
    expect(getText('#touch-hint'))
      .toBe('Touche une colonne pour viser, puis touche-la encore pour jouer.');
  });

  it('says how to play on a touch screen before any tap (T3)', async () => {
    await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    expect(getText('#touch-hint'))
      .toBe('Touche une colonne pour viser, puis touche-la encore pour jouer.');
  });

  it('plays the column of a cell clicked on the turn of the player (P1)', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    getCell({ rowIndex: 0, columnIndex: 1 }).click();

    expect(getSent(socket, 'play')).toEqual([{ type: 'play', column: 2 }]);
  });

  it('aims with a first tap on a cell, and sends that aim to the opponent (R2)', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    const cellElem = getCell({ rowIndex: 1, columnIndex: 2 });
    const pressEvent = new Event('pointerdown', { bubbles: true });
    Object.defineProperty(pressEvent, 'pointerType', { value: 'touch' });

    cellElem.dispatchEvent(pressEvent);
    cellElem.click();

    expect(getSent(socket, 'play')).toEqual([]);
    expect(getSent(socket, 'aim')).toEqual([{ type: 'aim', column: 3 }]);
    expect(getText('#touch-hint')).toBe('Touche encore la colonne 3 pour lâcher ton jeton.');
  });

  it('does nothing from a cell on the turn of the opponent, without a pointer as cursor', async () => {
    const socket = await loadSeatedPage({ seat: 'yellow', state: buildState({ you: 'yellow' }) });
    const cellElem = getCell({ rowIndex: 1, columnIndex: 0 });

    sendPointerEvent({ type: 'pointermove', target: cellElem });
    cellElem.click();

    expect(getSent(socket, 'play')).toEqual([]);
    expect(getSent(socket, 'aim')).toEqual([]);
    expect(document.querySelector(SELECTORS.board).classList
      .contains(AIM_CLASS_NAMES.pointerBoard)).toBe(false);
  });

  it('shows a pointer as cursor over a cell of a column the player can play', async () => {
    await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    sendPointerEvent({ type: 'pointermove', target: getCell({ rowIndex: 0, columnIndex: 0 }) });

    expect(document.querySelector(SELECTORS.board).classList
      .contains(AIM_CLASS_NAMES.pointerBoard)).toBe(true);
  });

  it('moves the touch aim to another column tapped first', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    pressColumn({ columnIndex: 0, pointerType: 'touch' });
    pressColumn({ columnIndex: 1, pointerType: 'touch' });

    expect(getSent(socket, 'play')).toEqual([]);
    expect(getText('#touch-hint')).toBe('Touche encore la colonne 2 pour lâcher ton jeton.');
  });

  it('sends the column under the mouse to the opponent on the turn of the player', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    sendPointerEvent({ type: 'pointerover', target: getPickers()[1] });
    sendPointerEvent({ type: 'pointerleave', target: document.querySelector(SELECTORS.playArea) });

    expect(getSent(socket, 'aim')).toEqual([{ type: 'aim', column: 2 }]);
    await new Promise((resolve) => { setTimeout(resolve, 120); });
    expect(getSent(socket, 'aim')).toEqual([
      { type: 'aim', column: 2 }, { type: 'aim', column: null },
    ]);
  });

  it('shows where the opponent aims on their turn, and forgets it after their move', async () => {
    const socket = await loadSeatedPage({ seat: 'yellow', state: buildState({ you: 'yellow' }) });

    socket.receive({ type: 'aim', seat: 'red', column: 3 });

    expect(getText('#opponent-aim')).toBe('Issoufi vise la colonne 3');
    expect(document.querySelector('#opponent-aim').hidden).toBe(false);
    expect(getPickers()[2].classList.contains(AIM_CLASS_NAMES.picker)).toBe(true);

    socket.receive(buildState({
      you: 'yellow', board: [[0, 0, 0], [0, 0, 'red']], lastPlayerWhoPlayed: 'red',
    }));

    expect(document.querySelector('#opponent-aim').hidden).toBe(true);
    expect(getPickers()[2].classList.contains(AIM_CLASS_NAMES.picker)).toBe(false);
  });

  it('forgets where the opponent aimed once they leave, and after they come back', async () => {
    const socket = await loadSeatedPage({ seat: 'yellow', state: buildState({ you: 'yellow' }) });
    socket.receive({ type: 'aim', seat: 'red', column: 3 });

    socket.receive(buildState({
      you: 'yellow', players: { ...BOTH_ONLINE, red: { nickname: 'Issoufi', online: false } },
    }));

    expect(document.querySelector('#opponent-aim').hidden).toBe(true);
    expect(getPickers()[2].classList.contains(AIM_CLASS_NAMES.picker)).toBe(false);

    socket.receive(buildState({ you: 'yellow' }));

    expect(document.querySelector('#opponent-aim').hidden).toBe(true);
    expect(getPickers()[2].classList.contains(AIM_CLASS_NAMES.picker)).toBe(false);
  });

  it('tells screen readers where the opponent played, by name, before the status', async () => {
    const socket = await loadSeatedPage({ seat: 'yellow', state: buildState({ you: 'yellow' }) });

    socket.receive(buildState({
      you: 'yellow', board: BOARD_AFTER_RED_MOVE, lastPlayerWhoPlayed: 'red',
    }));

    const moveElem = document.querySelector(SELECTORS.lastMove);
    expect(getText(SELECTORS.lastMove)).toBe('Issoufi a joué en colonne 1, ligne 2.');
    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
    expect(document.querySelector('[aria-live]').contains(moveElem)).toBe(true);
    expect(moveElem.classList.contains('visually-hidden')).toBe(true);
  });

  it('tells screen readers the move of the player', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    socket.receive(buildState({
      you: 'red', board: [[0, 0, 0], [0, 'red', 0]], lastPlayerWhoPlayed: 'red',
    }));

    expect(getText(SELECTORS.lastMove)).toBe('Tu as joué en colonne 2, ligne 2.');
  });

  it('does not repeat a move when only the presence of the opponent changes', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    socket.receive(buildState({
      you: 'red', board: BOARD_AFTER_RED_MOVE, lastPlayerWhoPlayed: 'red',
    }));
    const records = [];
    new MutationObserver((mutations) => records.push(...mutations)).observe(
      document.querySelector(SELECTORS.lastMove),
      { childList: true, characterData: true, subtree: true },
    );

    socket.receive(buildState({
      you: 'red', players: GUEST_AWAY, board: BOARD_AFTER_RED_MOVE, lastPlayerWhoPlayed: 'red',
    }));
    await Promise.resolve();

    expect(records).toEqual([]);
    expect(getText(SELECTORS.lastMove)).toBe('Tu as joué en colonne 1, ligne 2.');
  });

  it('ignores an aim that is not the one of the opponent', async () => {
    const socket = await loadSeatedPage({ seat: 'yellow', state: buildState({ you: 'yellow' }) });

    socket.receive({ type: 'aim', seat: 'yellow', column: 3 });

    expect(document.querySelector('#opponent-aim').hidden).toBe(true);
  });

  it('explains a move that the server refused', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    socket.receive({ type: 'error', code: 'not_your_turn' });

    expect(getText(SELECTORS.alert)).toBe(NOT_YOUR_TURN_MESSAGE);
  });

  it('names the winner', async () => {
    await loadSeatedPage({
      seat: 'yellow',
      state: buildState({
        you: 'yellow',
        board: [['red', 0, 0], ['red', 'yellow', 0]],
        lastPlayerWhoPlayed: 'red',
        game: { state: 'won', winner: 'red', winningCells: [{ row: 0, column: 0 }, { row: 1, column: 0 }] },
      }),
    });

    expect(getText(SELECTORS.status)).toBe('Issoufi a gagné');
    expect(document.body.dataset.state).toBe('won');
  });

  it('ignores a state that it cannot show', async () => {
    const socket = await loadSeatedPage({ seat: 'red' });

    socket.receive({ type: 'state', you: 'red', game: { state: 'playing', board: [] } });

    expect(getView()).toBe('loading');
  });
});

describe('the last move of the opponent', () => {
  /** The selector of the line under the status that says where the opponent played. */
  const MOVE_LINE = '#opponent-move';

  /** The board once yellow answered red in the last column: red plays next. */
  const BOARD_AFTER_YELLOW_MOVE = [[0, 0, 0], ['red', 0, 'yellow']];

  /** @returns {string[][]} The row and the column of each cell outlined as the last move. */
  const getOutlinedCells = () => Array.from(document.querySelectorAll(`${SELECTORS.board} .cell`))
    .filter((cellElem) => cellElem.classList.contains('is-last-move'))
    .map(({ dataset }) => [dataset.row, dataset.column]);

  /**
   * Loads the page of the red seat, which played in the first column, then lets yellow answer.
   * @param {object} [players] - The players of the game.
   * @returns {Promise<FakeSocket>} The live socket.
   */
  const loadAfterYellowMove = async (players = BOTH_ONLINE) => {
    const socket = await loadSeatedPage({
      seat: 'red',
      state: buildState({
        you: 'red', players, board: BOARD_AFTER_RED_MOVE, lastPlayerWhoPlayed: 'red',
      }),
    });
    socket.receive(buildState({
      you: 'red', players, board: BOARD_AFTER_YELLOW_MOVE, lastPlayerWhoPlayed: 'yellow',
    }));
    return socket;
  };

  it('outlines the token of the opponent and says its column, on the turn of the player', async () => {
    await loadAfterYellowMove();

    expect(getOutlinedCells()).toEqual([['1', '2']]);
    expect(getText(MOVE_LINE)).toBe('Karim a joué en colonne 3.');
    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
  });

  it('names the opponent by their color when they have no nickname', async () => {
    await loadAfterYellowMove({ red: BOTH_ONLINE.red, yellow: { nickname: null, online: true } });

    expect(getText(MOVE_LINE)).toBe('Jaune a joué en colonne 3.');
  });

  it('lets screen readers hear the move once, from the hidden line before the status', async () => {
    await loadAfterYellowMove();
    const lineElem = document.querySelector(MOVE_LINE);

    expect(getText(SELECTORS.lastMove)).toBe('Karim a joué en colonne 3, ligne 2.');
    expect(lineElem.getAttribute('aria-hidden')).toBe('true');
    expect(lineElem.closest('[aria-live], [role="status"], [role="alert"]')).toBeNull();
  });

  it('gives no outline to the moves of the player, and takes the last one away', async () => {
    const socket = await loadAfterYellowMove();

    socket.receive(buildState({
      you: 'red', board: [[0, 0, 0], ['red', 'red', 'yellow']], lastPlayerWhoPlayed: 'red',
    }));

    expect(getOutlinedCells()).toEqual([]);
    expect(getText(MOVE_LINE)).toBe('');
    expect(getText(SELECTORS.lastMove)).toBe('Tu as joué en colonne 2, ligne 2.');
  });

  it('keeps the aim of the opponent on their turn, with no line of a move', async () => {
    const socket = await loadAfterYellowMove();
    socket.receive(buildState({
      you: 'red', board: [[0, 0, 0], ['red', 'red', 'yellow']], lastPlayerWhoPlayed: 'red',
    }));

    socket.receive({ type: 'aim', seat: 'yellow', column: 1 });

    expect(getText('#opponent-aim')).toBe('Karim vise la colonne 1');
    expect(document.querySelector('#opponent-aim').hidden).toBe(false);
    expect(getText(MOVE_LINE)).toBe('');
  });

  it('moves the outline to the next move of the opponent', async () => {
    const socket = await loadAfterYellowMove();
    socket.receive(buildState({
      you: 'red', board: [[0, 0, 0], ['red', 'red', 'yellow']], lastPlayerWhoPlayed: 'red',
    }));

    socket.receive(buildState({
      you: 'red', board: [['yellow', 0, 0], ['red', 'red', 'yellow']], lastPlayerWhoPlayed: 'yellow',
    }));

    expect(getOutlinedCells()).toEqual([['0', '0']]);
    expect(getText(MOVE_LINE)).toBe('Karim a joué en colonne 1.');
  });

  it('keeps the outline when only the presence of the opponent changes', async () => {
    const socket = await loadAfterYellowMove();

    socket.receive(buildState({
      you: 'red', players: GUEST_AWAY, board: BOARD_AFTER_YELLOW_MOVE, lastPlayerWhoPlayed: 'yellow',
    }));

    expect(getOutlinedCells()).toEqual([['1', '2']]);
    expect(getText(MOVE_LINE)).toBe('Karim a joué en colonne 3.');
  });

  it('shows no outline after a reload, until the next move of the opponent', async () => {
    const socket = await loadSeatedPage({
      seat: 'red',
      state: buildState({ you: 'red', board: BOARD_AFTER_YELLOW_MOVE, lastPlayerWhoPlayed: 'yellow' }),
    });

    expect(getOutlinedCells()).toEqual([]);
    expect(getText(MOVE_LINE)).toBe('');

    socket.receive(buildState({
      you: 'red', board: [[0, 0, 0], ['red', 'red', 'yellow']], lastPlayerWhoPlayed: 'red',
    }));
    socket.receive(buildState({
      you: 'red', board: [[0, 0, 'yellow'], ['red', 'red', 'yellow']], lastPlayerWhoPlayed: 'yellow',
    }));

    expect(getOutlinedCells()).toEqual([['0', '2']]);
  });

  it('outlines the move that the opponent played while the socket reopened, alone', async () => {
    const socket = await loadAfterYellowMove();
    socket.receive(buildState({
      you: 'red', board: [[0, 0, 0], ['red', 'red', 'yellow']], lastPlayerWhoPlayed: 'red',
    }));
    vi.useFakeTimers();
    socket.drop(1006);
    vi.advanceTimersByTime(1000);
    FakeSocket.last.open();

    FakeSocket.last.receive(buildState({
      you: 'red', board: [[0, 'yellow', 0], ['red', 'red', 'yellow']], lastPlayerWhoPlayed: 'yellow',
    }));

    expect(getOutlinedCells()).toEqual([['0', '1']]);
  });

  it('shows no outline when the board changed by more than one move', async () => {
    const socket = await loadAfterYellowMove();

    socket.receive(buildState({
      you: 'red', board: [['yellow', 0, 0], ['red', 'red', 'yellow']], lastPlayerWhoPlayed: 'yellow',
    }));

    expect(getOutlinedCells()).toEqual([]);
    expect(getText(MOVE_LINE)).toBe('');
  });

  it('leaves the end of the game to the rings of the winning line', async () => {
    const socket = await loadAfterYellowMove();

    socket.receive(buildState({
      you: 'red',
      board: [[0, 0, 'yellow'], ['red', 0, 'yellow']],
      lastPlayerWhoPlayed: 'yellow',
      game: {
        state: 'won', winner: 'yellow', winningCells: [{ row: 0, column: 2 }, { row: 1, column: 2 }],
      },
    }));

    expect(getText(SELECTORS.status)).toBe('Karim a gagné');
    expect(getOutlinedCells()).toEqual([]);
    expect(getText(MOVE_LINE)).toBe('');
  });

  it('starts a rematch with no outline', async () => {
    const socket = await loadAfterYellowMove();

    socket.receive(buildState({ you: 'yellow', round: 2 }));

    expect(getOutlinedCells()).toEqual([]);
    expect(getText(MOVE_LINE)).toBe('');
  });
});

describe('the connection of the seat', () => {
  it('says that it reconnects, and locks the board until it is live again', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    vi.useFakeTimers();

    socket.drop(1006);

    expect(getText('#connection-status')).toBe('Reconnexion…');
    expect(document.querySelector('#connection-pill').classList.contains('is-warning')).toBe(true);
    expect(getPickers().every((pickerElem) => pickerElem.getAttribute('aria-disabled') === 'true'))
      .toBe(true);

    pressColumn({ columnIndex: 0 });
    expect(getText(SELECTORS.message)).toBe(MOVE_NOT_SENT_MESSAGE);

    vi.advanceTimersByTime(1000);
    FakeSocket.last.open();
    FakeSocket.last.receive(buildState({ you: 'red' }));

    expect(getText('#connection-status')).toBe('Connecté en direct avec Karim');
    expect(getPickers()[0].getAttribute('aria-disabled')).toBe('false');
  });

  it('explains a move that cannot be sent while the socket reopens', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    socket.readyState = 3;

    pressColumn({ columnIndex: 0 });

    expect(getText(SELECTORS.message)).toBe(MOVE_NOT_SENT_MESSAGE);
  });

  it('shows that the game is gone, and forgets its seat, once the server deleted it', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    socket.drop(4004);

    expect(getView()).toBe('unavailable');
    expect(readKeptSeat()).toBeNull();
  });

  describe('a game that the server deleted while no page was connected', () => {
    /** The seat of another game, and the nickname, which must stay on the device. */
    const OTHER_SEAT_KEY = `${STORAGE_KEYS.seatPrefix}ABCDEF`;
    const OTHER_SEAT = JSON.stringify({ seat: 'yellow', seatKey: 'other-key' });
    const GONE = respond({ status: 404, body: { code: 'game_not_found', message: '...' } });

    beforeEach(() => {
      localStorage.setItem(OTHER_SEAT_KEY, OTHER_SEAT);
      localStorage.setItem(STORAGE_KEYS.nickname, 'Issoufi');
    });

    const expectGoneGame = () => {
      expect(getView()).toBe('unavailable');
      expect(readKeptSeat()).toBeNull();
      expect(localStorage.getItem(OTHER_SEAT_KEY)).toBe(OTHER_SEAT);
      expect(localStorage.getItem(STORAGE_KEYS.nickname)).toBe('Issoufi');
    };

    /**
     * Makes the tries to open the socket fail, one after the other.
     * @param {number} count - How many tries fail.
     */
    const failTries = async (count) => {
      FakeSocket.last.drop(1006);
      await vi.advanceTimersByTimeAsync(8000);
      if (count > 1) await failTries(count - 1);
    };

    it('says so at once when its link opens, and forgets its seat alone', async () => {
      fetchApi.mockResolvedValue(GONE);
      keepSeat({ seat: 'red', seatKey: RED_KEY });
      await loadPage(`/p/${CODE}`);

      FakeSocket.last.drop(1006);
      await settle();

      expectGoneGame();
      expect(FakeSocket.instances).toHaveLength(1);
    });

    it('says so after a cut in mid-game', async () => {
      const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
      fetchApi.mockResolvedValue(GONE);
      vi.useFakeTimers();

      socket.drop(1006);
      await vi.advanceTimersByTimeAsync(1000);
      FakeSocket.last.drop(1006);
      await vi.advanceTimersByTimeAsync(0);

      expectGoneGame();
    });

    it.each([
      ['the network is cut', () => fetchApi.mockRejectedValue(new TypeError('Failed to fetch'))],
      ['the server refuses the request', () => fetchApi.mockResolvedValue(respond({
        status: 429, body: { code: 'too_many_starts' },
      }))],
      ['the server fails', () => fetchApi.mockResolvedValue(respond({ status: 503, body: {} }))],
      ['a 404 comes from elsewhere', () => fetchApi.mockResolvedValue(respond({
        status: 404, body: {},
      }))],
    ])('keeps the seat and goes on trying when %s', async (_case, setAnswer) => {
      setAnswer();
      keepSeat({ seat: 'red', seatKey: RED_KEY });
      await loadPage(`/p/${CODE}`);
      vi.useFakeTimers();

      await failTries(10);
      expect(FakeSocket.instances).toHaveLength(11);
      expect(getView()).toBe('loading');
      expect(getText('[data-view-name="loading"]')).toContain('Connexion à la partie…');
      expect(readKeptSeat()).toEqual({ seat: 'red', seatKey: RED_KEY });

      FakeSocket.last.open();
      FakeSocket.last.receive(buildState({ you: 'red' }));
      expect(getView()).toBe('game');
    });
  });

  it('forgets a seat whose key the server refuses, and reads the game as a visitor', async () => {
    fetchApi.mockResolvedValueOnce(respond({
      body: { code: CODE, state: 'playing', players: HOST_ALONE },
    }));
    const socket = await loadSeatedPage({ seat: 'yellow' });

    socket.drop(4001);
    await settle();

    expect(readKeptSeat()).toBeNull();
    expect(fetchApi).toHaveBeenCalledWith(`/online/${CODE}`, undefined);
    expect(getView()).toBe('join');
  });
});

describe('a page that gives its connection up', () => {
  /** The answers of the API for a game that waits for its guest, a full one and a deleted one. */
  const WAITING_GAME = { body: { code: CODE, state: 'playing', players: HOST_ALONE } };
  const FULL_GAME = { body: { code: CODE, state: 'playing', players: BOTH_ONLINE } };
  const DELETED_GAME = { status: 404, body: { code: 'game_not_found', message: '...' } };

  /** The titles of the two screens that replace the game. */
  const UNAVAILABLE_TITLE = 'Cette partie n’est plus disponible';
  const JOIN_TITLE = 'Issoufi t’invite à une partie';

  /** @returns {string[]} The texts of the hidden statuses of the connection and of the rematch. */
  const getLiveStatuses = () => ['#connection-status', '#rematch-status'].map(getText);

  /**
   * Checks that a screen shows and that its title has the focus.
   * @param {object} params
   * @param {string} params.view - The view.
   * @param {string} params.title - The text of its title.
   */
  const expectFocusedTitle = ({ view, title }) => {
    expect(getView()).toBe(view);
    expect(document.activeElement.tagName).toBe('H1');
    expect(document.activeElement.closest('[data-view-name]').dataset.viewName).toBe(view);
    expect(document.activeElement.textContent).toBe(title);
  };

  const expectUnavailableTitle = () => expectFocusedTitle({
    view: 'unavailable', title: UNAVAILABLE_TITLE,
  });

  const expectJoinTitle = () => expectFocusedTitle({ view: 'join', title: JOIN_TITLE });

  it('says nothing more of « Reconnexion… » once the server deleted the game', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    vi.useFakeTimers();
    socket.drop(1006);
    expect(getText('#connection-status')).toBe('Reconnexion…');
    vi.advanceTimersByTime(1000);
    FakeSocket.last.open();

    FakeSocket.last.drop(4004);

    expect(getLiveStatuses()).toEqual(['', '']);
    expectUnavailableTitle();
  });

  it('says nothing more of the connection when the link of a deleted game opens with its seat', async () => {
    fetchApi.mockResolvedValue(respond(DELETED_GAME));
    keepSeat({ seat: 'red', seatKey: RED_KEY });
    await loadPage(`/p/${CODE}`);

    FakeSocket.last.drop(1006);
    await settle();

    expect(getLiveStatuses()).toEqual(['', '']);
    expectUnavailableTitle();
  });

  it('says nothing more of the connection of a refused seat, and focuses the invitation', async () => {
    fetchApi.mockResolvedValueOnce(respond(WAITING_GAME));
    const socket = await loadSeatedPage({
      seat: 'red', state: buildState({ you: 'red', players: HOST_ALONE }),
    });
    expect(getText('#connection-status')).toBe('En direct');

    socket.drop(4001);
    expect(getLiveStatuses()).toEqual(['', '']);
    await settle();

    expect(getLiveStatuses()).toEqual(['', '']);
    expectJoinTitle();
  });

  it('focuses the screen of a full game once a seat is refused', async () => {
    fetchApi.mockResolvedValueOnce(respond(FULL_GAME));
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    socket.drop(4001);
    await settle();

    expectUnavailableTitle();
  });

  it.each([
    ['the offer of the opponent', 'yellow', 'Karim propose une revanche'],
    ['the offer of the player, which waits', 'red', 'En attente de Karim…'],
  ])('says nothing more of %s once the server deleted the game', async (_case, offeredBy, text) => {
    const socket = await loadSeatedPage({
      seat: 'red',
      state: buildState({ you: 'red', game: { state: 'draw' }, rematch: { offeredBy } }),
    });
    expect(getText('#rematch-status')).toContain(text);

    socket.drop(4004);

    expect(getLiveStatuses()).toEqual(['', '']);
    expectUnavailableTitle();
  });

  it('focuses the title after the confirmation of the quit gave the focus back', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    const leaveElem = document.querySelector('#leave-game');
    const dialogElem = document.querySelector('#quit-dialog');
    // As a browser does, and jsdom does not: a dialog that closes focuses its opener again.
    dialogElem.close = vi.fn(() => {
      dialogElem.removeAttribute('open');
      leaveElem.focus();
    });
    leaveElem.click();
    expect(dialogElem.hasAttribute('open')).toBe(true);

    socket.drop(4004);
    dialogElem.dispatchEvent(new Event('close'));

    expect(dialogElem.close).toHaveBeenCalledTimes(1);
    expect(dialogElem.hasAttribute('open')).toBe(false);
    expectUnavailableTitle();
  });

  it('shows the screen before it focuses its title, which a hidden one cannot take', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    const viewsAtFocus = [];
    document.querySelector('#unavailable-title').addEventListener('focus', () => {
      viewsAtFocus.push(getView());
    });

    socket.drop(4004);

    expect(viewsAtFocus).toEqual(['unavailable']);
  });

  it('focuses the title when a visitor opens the link of a deleted game', async () => {
    fetchApi.mockResolvedValueOnce(respond(DELETED_GAME));

    await loadPage(`/p/${CODE}`);

    expectUnavailableTitle();
  });

  it('focuses the title of an invitation that opens', async () => {
    fetchApi.mockResolvedValueOnce(respond(WAITING_GAME));

    await loadPage(`/p/${CODE}`);

    expectJoinTitle();
  });

  it.each([
    ['is full', { status: 409, body: { code: 'game_full', message: '...' } }],
    ['no longer exists', DELETED_GAME],
  ])('focuses the title once « Rejoindre la partie » finds that the game %s', async (_case, answer) => {
    fetchApi.mockResolvedValueOnce(respond(WAITING_GAME));
    fetchApi.mockResolvedValueOnce(respond(answer));
    await loadPage(`/p/${CODE}`);

    document.querySelector('#join-button').click();
    await settle();

    expectUnavailableTitle();
  });

  it('leaves the focus alone when a join fails and the invitation stays', async () => {
    fetchApi.mockResolvedValueOnce(respond(WAITING_GAME));
    fetchApi.mockResolvedValueOnce(respond({
      status: 400, body: { code: 'invalid_nickname', message: '...' },
    }));
    await loadPage(`/p/${CODE}`);
    const joinElem = document.querySelector('#join-button');
    joinElem.focus();

    joinElem.click();
    await settle();

    expect(getView()).toBe('join');
    expect(document.activeElement).toBe(joinElem);
  });

  it.each([
    ['a value that is no code', '/p/not-a-code'],
    ['no code', '/play'],
  ])('leaves the focus on the page for an address with %s', async (_case, route) => {
    await loadPage(route);

    expect(getView()).toBe('unavailable');
    expect(document.activeElement).toBe(document.body);
  });
});

describe('an opponent who leaves', () => {
  it('opens a dialog once the opponent stays away, and closes it once they come back', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    vi.useFakeTimers();

    socket.receive(buildState({ you: 'red', players: GUEST_AWAY }));

    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
    expect(getText('#connection-pill')).toBe('Karim hors ligne');
    expect(document.querySelector('#player-yellow').classList.contains('is-offline')).toBe(true);
    const dialogElem = document.querySelector('#opponent-dialog');
    vi.advanceTimersByTime(OPPONENT_LEFT_DIALOG_DELAY_MS - 1);
    expect(dialogElem.hasAttribute('open')).toBe(false);
    vi.advanceTimersByTime(1);
    expect(dialogElem.hasAttribute('open')).toBe(true);
    expect(getText('#opponent-dialog-title')).toBe('Karim a perdu la connexion');
    expect(getText('#opponent-dialog-text')).toBe(
      'La partie est sauvegardée. Karim peut revenir avec le même lien, et vous reprendrez là où vous en étiez.',
    );

    socket.receive(buildState({ you: 'red' }));

    expect(dialogElem.hasAttribute('open')).toBe(false);
  });

  it('opens no dialog for an opponent who comes back within the delay', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    vi.useFakeTimers();

    socket.receive(buildState({ you: 'red', players: GUEST_AWAY }));
    vi.advanceTimersByTime(1000);
    socket.receive(buildState({ you: 'red' }));
    vi.advanceTimersByTime(OPPONENT_LEFT_DIALOG_DELAY_MS);

    expect(document.querySelector('#opponent-dialog').hasAttribute('open')).toBe(false);
  });

  it('waits for an opponent who left on their turn', async () => {
    const socket = await loadSeatedPage({
      seat: 'red', state: buildState({ you: 'red', board: BOARD_AFTER_RED_MOVE, lastPlayerWhoPlayed: 'red' }),
    });

    socket.receive(buildState({
      you: 'red', players: GUEST_AWAY, board: BOARD_AFTER_RED_MOVE, lastPlayerWhoPlayed: 'red',
    }));

    expect(getText(SELECTORS.status)).toBe('En attente de Karim…');
  });

  it('copies the link again from the dialog', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    vi.useFakeTimers();
    socket.receive(buildState({ you: 'red', players: GUEST_AWAY }));
    vi.advanceTimersByTime(OPPONENT_LEFT_DIALOG_DELAY_MS);

    document.querySelector('#resend-link').click();
    await vi.advanceTimersByTimeAsync(0);

    expect(clipboard.writeText).toHaveBeenCalledWith(`${ORIGIN}/p/${CODE}`);
    expect(getText('#resend-link')).toBe('Lien copié');
  });

  it('opens no dialog once the game is over', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    vi.useFakeTimers();

    socket.receive(buildState({
      you: 'red', players: GUEST_AWAY, game: { state: 'draw' },
    }));
    vi.advanceTimersByTime(OPPONENT_LEFT_DIALOG_DELAY_MS);

    expect(document.querySelector('#opponent-dialog').hasAttribute('open')).toBe(false);
  });
});

describe('the end of a round', () => {
  /** The board of a round that red won on its first column. */
  const RED_WON_BOARD = [['red', 0, 0], ['red', 'yellow', 0]];

  /** The game of that round. */
  const RED_WON_GAME = {
    state: 'won', winner: 'red', winningCells: [{ row: 0, column: 0 }, { row: 1, column: 0 }],
  };

  /** The players of the second round: Karim, the guest, plays red. */
  const SWAPPED_PLAYERS = { red: BOTH_ONLINE.yellow, yellow: BOTH_ONLINE.red };

  /**
   * Loads the page of a seat once red won the round.
   * @param {object} params
   * @param {string} params.seat - The seat of the page.
   * @param {object} [params.score] - The rounds that each seat won.
   * @param {object} [params.rematch] - The offer of rematch that the state gives.
   * @param {object} [params.players] - The players of the game.
   * @returns {Promise<FakeSocket>} The live socket.
   */
  const loadEndedRound = ({
    seat, score = { red: 1, yellow: 0 }, rematch, players,
  }) => loadSeatedPage({
    seat,
    state: buildState({
      you: seat,
      players,
      board: RED_WON_BOARD,
      lastPlayerWhoPlayed: 'red',
      game: RED_WON_GAME,
      score,
      rematch,
    }),
  });

  /**
   * Sends a `rematch` message of the server.
   * @param {object} params
   * @param {FakeSocket} params.socket - The live socket.
   * @param {string} params.status - How the rematch changed.
   * @param {string} params.by - The seat that changed it.
   */
  const receiveRematch = ({ socket, status, by }) => socket.receive({
    type: 'rematch', status, by,
  });

  /**
   * @param {string} selector - The selector of an element of the page.
   * @returns {boolean} Whether the element is hidden.
   */
  const isHidden = (selector) => document.querySelector(selector).hidden;

  /** @returns {string|null} The `aria-disabled` of « Proposer une revanche ». */
  const getRematchDisabled = () => document.querySelector('#rematch-button')
    .getAttribute('aria-disabled');

  /**
   * @param {string} selector - The selector of an element of the page.
   * @returns {boolean} Whether it has the classes of the red player.
   */
  const isRed = (selector) => document.querySelector(selector).classList.contains('red-player');

  it('makes the board of a phone held upright give up the height of a long nickname', async () => {
    const nickname = 'Maximilienne-Augusta';
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}]);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function getBox() {
      const gameElem = this.closest('.game');
      if (!gameElem) return { top: 0, height: 640 };

      const isLong = gameElem.querySelector(SELECTORS.status).textContent.includes(nickname);
      return { top: 0, bottom: isLong ? 672 : 616 };
    });
    await loadEndedRound({
      seat: 'yellow', players: { ...BOTH_ONLINE, red: { nickname, online: true } },
    });
    window.dispatchEvent(new Event('resize'));

    expect(getText(SELECTORS.status)).toBe(`${nickname} a gagné`);
    expect(document.querySelector('#game').style.getPropertyValue(BOARD_GIVEN_HEIGHT_PROPERTY))
      .toBe('32px');
  });

  it('names the winner, the score with the player first, and who starts next', async () => {
    await loadEndedRound({ seat: 'red' });

    expect(getText(SELECTORS.status)).toBe('Tu as gagné');
    expect(document.body.dataset.result).toBe('win');
    expect(isHidden('#score-pill')).toBe(false);
    expect(document.querySelector('#score-pill').getAttribute('aria-label'))
      .toBe('Score\u00a0: Issoufi 1, Karim 0');
    expect(getText('#score-value')).toBe('1\u00a0: 0');
    expect(getText('#score-you')).toBe('Issoufi');
    expect(isRed('#score-you')).toBe(true);
    expect(getText('#score-opponent')).toBe('Karim');
    expect(document.querySelector('#score-opponent').classList.contains('yellow-player'))
      .toBe(true);
    expect(getText('#rematch-button')).toBe('Proposer une revanche');
    expect(getRematchDisabled()).toBe('false');
    expect(getText('#rematch-note'))
      .toBe('Les couleurs s’inverseront\u00a0: Karim commencera avec les rouges.');
    expect(isHidden('#end-actions')).toBe(false);
    expect(isHidden('#rematch-offer')).toBe(true);
    expect(isHidden('#cancel-rematch')).toBe(true);
  });

  it('keeps « Quitter » in the header, which leads home without the confirmation (M2)', async () => {
    const socket = await loadEndedRound({ seat: 'red' });
    const leaveElem = document.querySelector('#leave-game');

    leaveElem.click();

    expect(leaveElem.hidden).toBe(false);
    expect(getText('#leave-game')).toBe('Quitter');
    expect(leaveElem.hasAttribute('aria-haspopup')).toBe(false);
    expect(document.querySelector('#quit-dialog').hasAttribute('open')).toBe(false);
    expect(goTo).toHaveBeenCalledWith('/');
    expect(getSent(socket, 'quit')).toEqual([]);
  });

  it('names a loss from the side of yellow, who starts the next round', async () => {
    await loadEndedRound({ seat: 'yellow' });

    expect(getText(SELECTORS.status)).toBe('Issoufi a gagné');
    expect(document.body.dataset.result).toBe('loss');
    expect(document.querySelector('#score-pill').getAttribute('aria-label'))
      .toBe('Score\u00a0: Karim 0, Issoufi 1');
    expect(getText('#rematch-note'))
      .toBe('Les couleurs s’inverseront\u00a0: tu commenceras avec les rouges.');
  });

  it('names a draw', async () => {
    await loadSeatedPage({
      seat: 'red', state: buildState({ you: 'red', game: { state: 'draw' } }),
    });

    expect(document.body.dataset.result).toBe('draw');
    expect(getText('#score-value')).toBe('0\u00a0: 0');
  });

  it('shows no score during the first round, then through the next ones', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });

    expect(isHidden('#score-pill')).toBe(true);
    expect(document.body.hasAttribute('data-result')).toBe(false);

    socket.receive(buildState({
      you: 'yellow', players: SWAPPED_PLAYERS, round: 2, score: { red: 0, yellow: 1 },
    }));

    expect(isHidden('#score-pill')).toBe(false);
    expect(document.querySelector('#score-pill').getAttribute('aria-label'))
      .toBe('Score\u00a0: Issoufi 1, Karim 0');
  });

  it('offers a rematch once, then waits for the answer of the opponent', async () => {
    const socket = await loadEndedRound({ seat: 'red' });

    document.querySelector('#rematch-button').click();
    document.querySelector('#rematch-button').click();

    expect(getSent(socket, 'rematch')).toEqual([{ type: 'rematch', action: 'offer' }]);

    receiveRematch({ socket, status: 'offered', by: 'red' });

    expect(getText('#rematch-button')).toBe('En attente de Karim…');
    expect(getRematchDisabled()).toBe('true');
    expect(isHidden('#cancel-rematch')).toBe(false);
    expect(getText('#rematch-status')).toBe('En attente de Karim…');

    document.querySelector('#rematch-button').click();

    expect(getSent(socket, 'rematch')).toHaveLength(1);
  });

  it('takes the offer back with « Annuler », and gives the focus to the button', async () => {
    const socket = await loadEndedRound({ seat: 'red', rematch: { offeredBy: 'red' } });
    document.querySelector('#cancel-rematch').focus();

    document.querySelector('#cancel-rematch').click();

    expect(getSent(socket, 'rematch')).toEqual([{ type: 'rematch', action: 'cancel' }]);
    expect(document.activeElement).toBe(document.querySelector('#rematch-button'));

    receiveRematch({ socket, status: 'cancelled', by: 'red' });

    expect(getText('#rematch-button')).toBe('Proposer une revanche');
    expect(getRematchDisabled()).toBe('false');
    expect(isHidden('#cancel-rematch')).toBe(true);
    expect(getText('#rematch-status')).toBe('');
  });

  it('shows the offer of the opponent, then starts the next round once accepted', async () => {
    const socket = await loadEndedRound({ seat: 'yellow' });

    receiveRematch({ socket, status: 'offered', by: 'red' });

    expect(isHidden('#end-actions')).toBe(true);
    expect(isHidden('#rematch-offer')).toBe(false);
    expect(getText('#rematch-offer-title')).toBe('Issoufi propose une revanche');
    expect(getText('#rematch-offer-text')).toBe('Les couleurs s’inversent\u00a0: tu commences.');
    expect(document.querySelector('#rematch-offer-token').classList.contains('red-token'))
      .toBe(true);
    expect(getText('#rematch-status'))
      .toBe('Issoufi propose une revanche. Les couleurs s’inversent\u00a0: tu commences.');

    document.querySelector('#accept-rematch').focus();
    document.querySelector('#accept-rematch').click();

    expect(getSent(socket, 'rematch')).toEqual([{ type: 'rematch', action: 'accept' }]);

    socket.receive(buildState({
      you: 'red', players: SWAPPED_PLAYERS, round: 2, score: { red: 1, yellow: 0 },
    }));

    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
    expect(document.body.hasAttribute('data-result')).toBe(false);
    expect(isHidden('#rematch-offer')).toBe(true);
    expect(getText('#rematch-status')).toBe('');
    expect(document.activeElement.closest(SELECTORS.controlPanel)).not.toBeNull();
    expect(getText('#score-you')).toBe('Karim');
    expect(isRed('#score-you')).toBe(true);
  });

  it('turns the offer down, and gives the focus to the button that offers', async () => {
    const socket = await loadEndedRound({ seat: 'yellow', rematch: { offeredBy: 'red' } });
    document.querySelector('#decline-rematch').focus();

    document.querySelector('#decline-rematch').click();
    receiveRematch({ socket, status: 'declined', by: 'yellow' });

    expect(getSent(socket, 'rematch')).toEqual([{ type: 'rematch', action: 'decline' }]);
    expect(isHidden('#rematch-offer')).toBe(true);
    expect(isHidden('#end-actions')).toBe(false);
    expect(document.activeElement).toBe(document.querySelector('#rematch-button'));
    expect(getText(SELECTORS.message)).toBe('');
  });

  it('tells the player that the opponent declined, until the next step', async () => {
    const socket = await loadEndedRound({ seat: 'red', rematch: { offeredBy: 'red' } });

    receiveRematch({ socket, status: 'declined', by: 'yellow' });

    expect(getText(SELECTORS.message)).toBe('Karim a décliné la revanche.');
    expect(document.querySelector(`${SELECTORS.message} .banner-info`)).not.toBeNull();
    expect(getText('#rematch-button')).toBe('Proposer une revanche');

    receiveRematch({ socket, status: 'offered', by: 'yellow' });

    expect(getText(SELECTORS.message)).toBe('');
    expect(getText('#rematch-offer-text')).toBe('Les couleurs s’inversent\u00a0: Karim commence.');
  });

  it('shows and says the offer that the state gives, such as after a reload', async () => {
    await loadEndedRound({ seat: 'yellow', rematch: { offeredBy: 'red' } });

    expect(isHidden('#rematch-offer')).toBe(false);
    expect(isHidden('#end-actions')).toBe(true);
    expect(getText('#rematch-status')).toContain('Issoufi propose une revanche');
  });

  it.each([
    ['an unknown status', { status: 'restarted', by: 'red' }],
    ['a seat that is no seat', { status: 'offered', by: 'green' }],
    ['no seat', { status: 'offered' }],
  ])('ignores a rematch message with %s', async (_case, message) => {
    const socket = await loadEndedRound({ seat: 'yellow' });

    socket.receive({ type: 'rematch', ...message });

    expect(isHidden('#rematch-offer')).toBe(true);
    expect(getText('#rematch-button')).toBe('Proposer une revanche');
  });

  it('ignores a rematch message before the first state', async () => {
    const socket = await loadSeatedPage({ seat: 'red' });

    receiveRematch({ socket, status: 'offered', by: 'yellow' });

    expect(getView()).toBe('loading');
  });

  it('explains a step that cannot be sent while the socket reopens', async () => {
    const socket = await loadEndedRound({ seat: 'red' });
    socket.readyState = 3;

    document.querySelector('#rematch-button').click();

    expect(getText(SELECTORS.message)).toBe(REMATCH_NOT_SENT_MESSAGE);
    expect(getSent(socket, 'rematch')).toEqual([]);
  });

  it('explains a step that the server refused, and lets the player try again', async () => {
    const socket = await loadEndedRound({ seat: 'yellow', rematch: { offeredBy: 'red' } });
    document.querySelector('#accept-rematch').click();

    socket.receive({ type: 'error', code: 'no_rematch_offer' });

    expect(getText(SELECTORS.alert)).toBe(NO_REMATCH_OFFER_MESSAGE);

    document.querySelector('#decline-rematch').click();

    expect(getSent(socket, 'rematch').map(({ action }) => action)).toEqual(['accept', 'decline']);
  });
});

describe('quitting a game', () => {
  /** The game of a round that the opponent of red quit: red wins by forfeit. */
  const RED_WINS_BY_FORFEIT = {
    state: 'won', winner: 'red', winningCells: [], endReason: 'forfeit',
  };

  /**
   * Opens the confirmation of the quit from « Quitter » in the header.
   * @returns {HTMLElement} The confirmation.
   */
  const openQuitDialog = () => {
    document.querySelector('#leave-game').click();
    return document.querySelector('#quit-dialog');
  };

  /**
   * Clicks « Quitter », whose link the test keeps from leaving the page, once the page handled the
   * click.
   * @returns {boolean} Whether the page kept the link from leaving it.
   */
  const clickConfirmQuit = () => {
    const linkElem = document.querySelector('#confirm-quit');
    let isKeptByPage = false;
    const keepPage = (event) => {
      isKeptByPage = event.defaultPrevented;
      event.preventDefault();
    };
    linkElem.addEventListener('click', keepPage);
    linkElem.click();
    linkElem.removeEventListener('click', keepPage);
    return isKeptByPage;
  };

  it('leaves the arrows to the confirmation while it is open', async () => {
    await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    openQuitDialog();
    const focusedElem = document.activeElement;

    const event = pressKey({ key: 'ArrowLeft' });

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(focusedElem);
    expect(getPickers()).not.toContain(focusedElem);
  });

  it('asks first, naming the opponent, and goes on with « Rester »', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    const leaveElem = document.querySelector('#leave-game');
    leaveElem.focus();

    const dialogElem = openQuitDialog();

    expect(leaveElem.tagName).toBe('BUTTON');
    expect(leaveElem.getAttribute('aria-haspopup')).toBe('dialog');
    expect(goTo).not.toHaveBeenCalled();
    expect(dialogElem.hasAttribute('open')).toBe(true);
    expect(getText('#quit-dialog-title')).toBe('Quitter la partie\u00a0?');
    expect(getText('#quit-dialog-text'))
      .toBe('Karim gagnera la partie par abandon. Elle ne pourra pas reprendre.');

    document.querySelector('#stay-in-game').click();

    expect(dialogElem.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(leaveElem);
    expect(getSent(socket, 'quit')).toEqual([]);
    expect(readKeptSeat()).not.toBeNull();
  });

  it('gives the focus back once the browser closes it, such as on Escape', async () => {
    await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    const dialogElem = openQuitDialog();

    dialogElem.removeAttribute('open');
    dialogElem.dispatchEvent(new Event('close'));

    expect(document.activeElement).toBe(document.querySelector('#leave-game'));
  });

  it('keeps the focus on the end of the round when the confirmation that it closed says so', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    const dialogElem = openQuitDialog();
    socket.receive(buildState({ you: 'red', players: GUEST_AWAY, game: RED_WINS_BY_FORFEIT }));

    dialogElem.dispatchEvent(new Event('close'));

    expect(document.activeElement).toBe(document.querySelector('#new-online-game'));
  });

  it('names the guest by their color without a nickname', async () => {
    await loadSeatedPage({
      seat: 'red',
      state: buildState({ you: 'red', players: { ...BOTH_ONLINE, yellow: { nickname: null, online: true } } }),
    });

    openQuitDialog();

    expect(getText('#quit-dialog-text')).toMatch(/^Jaune gagnera la partie par abandon/);
  });

  it('quits with « Quitter »: sends the quit, forgets the seat, and lets the link lead home', async () => {
    const socket = await loadSeatedPage({ seat: 'yellow', state: buildState({ you: 'yellow' }) });
    openQuitDialog();

    const isKeptByPage = clickConfirmQuit();

    expect(getSent(socket, 'quit')).toEqual([{ type: 'quit' }]);
    expect(readKeptSeat()).toBeNull();
    expect(socket.readyState).toBe(3);
    expect(isKeptByPage).toBe(false);
    expect(document.querySelector('#confirm-quit').getAttribute('href')).toBe('/');
  });

  it('stays when the quit cannot be sent while the socket reopens, and says why', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    socket.readyState = 3;
    const dialogElem = openQuitDialog();

    const isKeptByPage = clickConfirmQuit();

    expect(isKeptByPage).toBe(true);
    expect(dialogElem.hasAttribute('open')).toBe(false);
    expect(getText(SELECTORS.message)).toBe(QUIT_NOT_SENT_MESSAGE);
    expect(readKeptSeat()).not.toBeNull();
    expect(document.activeElement).toBe(document.querySelector('#leave-game'));
  });

  it('opens from the dialog of an absent opponent, which closes first', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    vi.useFakeTimers();
    socket.receive(buildState({ you: 'red', players: GUEST_AWAY }));
    vi.advanceTimersByTime(OPPONENT_LEFT_DIALOG_DELAY_MS);
    const opponentDialogElem = document.querySelector('#opponent-dialog');

    opponentDialogElem.querySelector('[data-open-quit]').click();

    expect(opponentDialogElem.hasAttribute('open')).toBe(false);
    expect(document.querySelector('#quit-dialog').hasAttribute('open')).toBe(true);

    document.querySelector('#stay-in-game').click();

    expect(document.activeElement).toBe(document.querySelector('#leave-game'));
  });

  it('closes once the round ends meanwhile, and gives the focus to « Proposer une revanche »', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    const dialogElem = openQuitDialog();

    socket.receive(buildState({
      you: 'red',
      board: [['red', 0, 0], ['red', 'yellow', 0]],
      lastPlayerWhoPlayed: 'red',
      game: {
        state: 'won', winner: 'red', winningCells: [], endReason: 'alignment',
      },
    }));

    expect(dialogElem.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(document.querySelector('#rematch-button'));
    expect(document.body.getAttribute('data-end-reason')).toBe('alignment');
  });

  it('shows the win of the player whose opponent quit (screen 17)', async () => {
    await loadSeatedPage({
      seat: 'red',
      state: buildState({
        you: 'red',
        players: GUEST_AWAY,
        board: BOARD_AFTER_RED_MOVE,
        lastPlayerWhoPlayed: 'red',
        game: RED_WINS_BY_FORFEIT,
        score: { red: 1, yellow: 0 },
      }),
    });

    expect(getText('#move-number')).toBe('Partie terminée');
    expect(getText(SELECTORS.status)).toBe('Karim a quitté la partie');
    expect(getText('#game-detail')).toBe('Tu gagnes par abandon. La victoire compte dans ton score.');
    expect(document.body.getAttribute('data-end-reason')).toBe('forfeit');
    expect(document.body.dataset.result).toBe('win');
    expect(document.querySelector('#forfeit-icon').classList.contains('red-player')).toBe(true);
    expect(document.querySelector('#score-pill').hidden).toBe(true);
    expect(document.querySelector('#new-online-game').getAttribute('href')).toBe('/online/new');
    expect(document.querySelector('#opponent-dialog').hasAttribute('open')).toBe(false);
  });

  it('closes its own confirmation when the opponent quits first, and focuses a new game', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    const dialogElem = openQuitDialog();

    socket.receive(buildState({ you: 'red', players: GUEST_AWAY, game: RED_WINS_BY_FORFEIT }));

    expect(dialogElem.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(document.querySelector('#new-online-game'));
  });

  it('closes its confirmation once the player quit from another tab', async () => {
    fetchApi.mockResolvedValueOnce(respond({
      body: { code: CODE, state: 'won', players: BOTH_ONLINE },
    }));
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    const dialogElem = openQuitDialog();

    socket.drop(4001);
    await settle();

    expect(dialogElem.hasAttribute('open')).toBe(false);
    expect(readKeptSeat()).toBeNull();
    expect(getView()).toBe('unavailable');
  });

  it('takes the reason of the end away once a new round starts', async () => {
    const socket = await loadSeatedPage({
      seat: 'red', state: buildState({ you: 'red', game: { state: 'draw', endReason: 'draw' } }),
    });

    expect(document.body.getAttribute('data-end-reason')).toBe('draw');

    socket.receive(buildState({ you: 'yellow', round: 2 }));

    expect(document.body.hasAttribute('data-end-reason')).toBe(false);
  });

  it.each([
    ['an unknown reason', 'resigned'],
    ['a reason that is not text', 3],
  ])('names no end for %s', async (_case, endReason) => {
    await loadSeatedPage({
      seat: 'red', state: buildState({ you: 'red', game: { state: 'draw', endReason } }),
    });

    expect(document.body.hasAttribute('data-end-reason')).toBe(false);
  });
});

describe('a page that Back shows again', () => {
  /** The answer of the API about a game that waits for its guest. */
  const waitingGameResponse = respond({
    body: { code: CODE, state: 'playing', players: HOST_ALONE },
  });

  it('is loaded again, without its seat, after an erasing', async () => {
    await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    hidePage();

    localStorage.clear();
    showPage();

    expect(reloadPage).toHaveBeenCalledOnce();
    expect(readKeptSeat()).toBeNull();
  });

  it('keeps its game and its seat when nothing was erased', async () => {
    const socket = await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    hidePage();

    showPage();

    expect(reloadPage).not.toHaveBeenCalled();
    expect(getView()).toBe('game');
    expect(socket.closeCode).toBeNull();
  });

  it('is loaded again for the nickname that an invitation shows', async () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Karim');
    fetchApi.mockResolvedValueOnce(waitingGameResponse);
    await loadPage(`/p/${CODE}`);
    expect(document.querySelector('#nickname').value).toBe('Karim');
    hidePage();

    localStorage.clear();
    showPage();

    expect(reloadPage).toHaveBeenCalledOnce();
  });

  it('keeps the nickname typed on an invitation when nothing was erased', async () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Karim');
    fetchApi.mockResolvedValueOnce(waitingGameResponse);
    await loadPage(`/p/${CODE}`);
    document.querySelector('#nickname').value = 'Samira';
    hidePage();

    showPage();

    expect(reloadPage).not.toHaveBeenCalled();
    expect(document.querySelector('#nickname').value).toBe('Samira');
  });

  it('shows the nickname given after an erasing on an invitation, never the erased one', async () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Samira');
    fetchApi.mockResolvedValueOnce(waitingGameResponse);
    await loadPage(`/p/${CODE}`);
    hidePage();

    localStorage.clear();
    localStorage.setItem(STORAGE_KEYS.nickname, 'Karim');
    showPage();

    expect(document.querySelector('#nickname').value).toBe('Karim');
  });

  it.each([
    ['the nickname kept', 'Karim', 'Karim'],
    ['an empty field when none is', null, ''],
  ])('shows, once loaded again, %s over a text that the browser filled in, as decided on #342', async (_case, kept, expected) => {
    if (kept) localStorage.setItem(STORAGE_KEYS.nickname, kept);
    fetchApi.mockImplementationOnce(async () => {
      document.querySelector('#nickname').value = 'Samira B';
      return waitingGameResponse;
    });

    await loadPage(`/p/${CODE}`);

    expect(document.querySelector('#nickname').value).toBe(expected);
  });

  it.each([
    ['the nickname kept since', 'Samira', 'Samira B', 'Karim', 'Karim'],
    ['an empty field when none was ever kept', null, 'Samira', null, ''],
  ])('shows, after an erasing, %s and never the one typed without joining', async (_case, keptBefore, typed, keptSince, expected) => {
    if (keptBefore) localStorage.setItem(STORAGE_KEYS.nickname, keptBefore);
    fetchApi.mockResolvedValueOnce(waitingGameResponse);
    await loadPage(`/p/${CODE}`);
    document.querySelector('#nickname').value = typed;
    hidePage();

    localStorage.clear();
    if (keptSince) localStorage.setItem(STORAGE_KEYS.nickname, keptSince);
    showPage();

    expect(document.querySelector('#nickname').value).toBe(expected);
  });

  it('is loaded again once its seat alone is gone', async () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Samira');
    await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    hidePage();

    localStorage.removeItem(`${STORAGE_KEYS.seatPrefix}${CODE}`);
    showPage();

    expect(reloadPage).toHaveBeenCalledOnce();
  });

  it('keeps its game when the seat of another game is gone', async () => {
    const otherSeatKey = `${STORAGE_KEYS.seatPrefix}AAAAAA`;
    localStorage.setItem(otherSeatKey, '{}');
    await loadSeatedPage({ seat: 'red', state: buildState({ you: 'red' }) });
    hidePage();

    localStorage.removeItem(otherSeatKey);
    showPage();

    expect(reloadPage).not.toHaveBeenCalled();
    expect(getView()).toBe('game');
  });

  it.each([
    ['cancelled', '#cancel-invite', HOST_ALONE],
    ['quit', '#confirm-quit', undefined],
  ])('is loaded again, without its seat, for a game that the player %s', async (_case, selector, players) => {
    const state = buildState({ you: 'red', ...(players ? { players } : {}) });
    await loadSeatedPage({ seat: 'red', state });
    const linkElem = document.querySelector(selector);
    linkElem.addEventListener('click', (event) => event.preventDefault());
    linkElem.click();
    hidePage();

    showPage();

    expect(reloadPage).toHaveBeenCalledOnce();
    expect(readKeptSeat()).toBeNull();
  });
});
