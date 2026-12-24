// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import pageHtml from './local.html?raw';
import {
  AIM_CLASS_NAMES, CELL_CLASS_NAME, CONNECTION_ERROR_MESSAGE, CURRENT_PLAYER_CLASS_PREFIX,
  DRAW_DETAIL_TEXT, DROPPING_CELL_CLASS_NAME, ERROR_MESSAGES_BY_CODE, GAME_NOT_FOUND_MESSAGE,
  GAME_ROUTE, LAST_MOVE_CELL_CLASS_NAME, MESSAGE_ACTION_LABELS, PLAYER_CARD_CLASS_NAMES,
  REQUEST_TIMEOUT_MS, SELECTORS,
  SERVER_ERROR_MESSAGE, TAB_INDEX, WINNING_CELL_CLASS_NAME,
} from './constants.js';
import { getPlayRoute, getStatusRoute } from './api.js';
import {
  getColumnLabel, getMoveRefusal, getStatusDetail, getStatusText,
} from './texts.js';

/** A game that just started, on a board of 2 rows and 3 columns: red plays first. */
const NEW_GAME = {
  id: 'abc',
  players: ['red', 'yellow'],
  lastPlayerWhoPlayed: 'nobody',
  winner: 'no winner',
  state: 'playing',
  board: [[0, 0, 0], [0, 0, 0]],
  winningCells: [],
};

/** The same game once red played in the first column: yellow plays next. */
const GAME_AFTER_RED_MOVE = {
  ...NEW_GAME,
  lastPlayerWhoPlayed: 'red',
  board: [[0, 0, 0], ['red', 0, 0]],
};

/** The game of `GAME_AFTER_RED_MOVE` once yellow played in the second column: red plays next. */
const GAME_AFTER_YELLOW_MOVE = {
  ...NEW_GAME,
  lastPlayerWhoPlayed: 'yellow',
  board: [[0, 0, 0], ['red', 'yellow', 0]],
};

/** A game whose second column is full: red plays next. */
const GAME_WITH_FULL_COLUMN = {
  ...NEW_GAME,
  lastPlayerWhoPlayed: 'yellow',
  board: [[0, 'yellow', 0], [0, 'red', 0]],
};

/** A game that red won with its tokens of the first column: no column can be played. */
const WON_GAME = {
  ...NEW_GAME,
  lastPlayerWhoPlayed: 'red',
  winner: 'red',
  state: 'won',
  board: [['red', 'yellow', 0], ['red', 'yellow', 0]],
  winningCells: [{ row: 0, column: 0 }, { row: 1, column: 0 }],
};

/** The class names of the cells of `WON_GAME`, top row first. */
const WON_BOARD_CLASS_NAMES = [
  `${CELL_CLASS_NAME} red-token ${WINNING_CELL_CLASS_NAME}`, `${CELL_CLASS_NAME} yellow-token`,
  CELL_CLASS_NAME,
  `${CELL_CLASS_NAME} red-token ${WINNING_CELL_CLASS_NAME}`, `${CELL_CLASS_NAME} yellow-token`,
  CELL_CLASS_NAME,
];

/** The indexes of the columns of the games of these tests. */
const COLUMN_INDEXES = NEW_GAME.board[0].map((cell, columnIndex) => columnIndex);

/** The class names of the cells of an empty board, top row first. */
const EMPTY_BOARD_CLASS_NAMES = NEW_GAME.board.flat().map(() => CELL_CLASS_NAME);

/** The index of the cell that holds the token of `GAME_AFTER_RED_MOVE`, top row first. */
const RED_TOKEN_CELL_INDEX = GAME_AFTER_RED_MOVE.board.flat().indexOf('red');

/** The `tabindex` of each column button when the Tab key reaches the column at each index. */
const TAB_INDEXES_BY_FOCUSED_COLUMN = COLUMN_INDEXES.map((focusedIndex) => COLUMN_INDEXES.map(
  (columnIndex) => String(columnIndex === focusedIndex ? TAB_INDEX.reachable : TAB_INDEX.skipped),
));

/** The fake `fetch` of the page, which answers what each test sets. */
const fetchGame = vi.fn();

/**
 * Builds the response of the API that returns a game status.
 * @param {object} game - The game status.
 * @returns {Pick<Response, 'ok' | 'json'>} The successful response.
 */
const gameResponse = (game) => ({ ok: true, json: async () => game });

/**
 * Builds the response of the API that refuses a move.
 * @param {string} code - The code of the refusal, such as `not_your_turn`.
 * @returns {Pick<Response, 'ok' | 'status' | 'json'>} The error response.
 */
const refusalResponse = (code) => ({
  ok: false, status: 400, json: async () => ({ code, message: 'Refused.' }),
});

/**
 * Builds the response of a server that fails, with the body that the Worker gives an unexpected
 * error.
 * @param {number} status - The HTTP status, such as `500`.
 * @returns {Pick<Response, 'ok' | 'status' | 'json'>} The error response.
 */
const errorResponse = (status) => ({
  ok: false, status, json: async () => ({ message: 'Server error.' }),
});

/**
 * Reads the move that a call of the fake `fetch` sent.
 * @param {[string, RequestInit]} call - The route and the options of the call.
 * @returns {object} The body of the move, parsed.
 */
const getPlayBody = ([, init]) => JSON.parse(init.body);

/** The error of a request that does not reach the server, as `fetch` throws it. */
const connectionError = () => new TypeError('Failed to fetch');

/**
 * Adds the signal that the page gives each request, so that a new game can cancel it.
 * @param {RequestInit} init - The options that the page sends.
 * @returns {object} The options to expect, with any signal.
 */
const withSignal = (init) => ({
  cache: 'no-store', ...init, signal: expect.any(AbortSignal),
});

/**
 * A fake `fetch` that never answers, as a server that a phone lost, until the signal of the
 * request aborts it, as `fetch` does.
 * @param {string} route - The path of the request.
 * @param {RequestInit} init - The options, with their signal.
 * @returns {Promise<never>} A promise that rejects once the signal aborts.
 */
const unansweredFetch = (route, init) => new Promise((resolve, reject) => {
  init.signal.addEventListener('abort', () => {
    reject(new DOMException('The operation was aborted.', 'AbortError'));
  });
});

/**
 * The listeners that the page of a test added to the document once loaded, such as the one of the
 * keys pressed outside the board, which the next test must not run.
 */
const documentListeners = [];

/** Waits until the answers of the fake API are read and the page shows them. */
const settle = () => new Promise((resolve) => {
  setTimeout(resolve);
});

/**
 * Puts the elements of `local.html` in the document, without its script, then loads `main.js`
 * as a new module, with a new state, and runs what it does once the page is loaded. Its
 * `DOMContentLoaded` listener is called directly: an event would also run the listeners of the
 * modules loaded by the previous tests. The listeners that it adds to the document are kept, so
 * that `afterEach` removes them.
 * @param {object} [params]
 * @param {string} [params.hash] - The address from its `#`, empty by default.
 * @param {string} [params.visitType] - How the browser opened the page, by a link by default.
 */
const loadPage = async ({ hash = '', visitType = 'navigate' } = {}) => {
  window.history.replaceState(null, '', `/local${hash}`);
  window.performance.getEntriesByType = () => [{ type: visitType }];
  const page = new DOMParser().parseFromString(pageHtml, 'text/html');
  page.querySelectorAll('script').forEach((scriptElem) => scriptElem.remove());
  document.body.innerHTML = page.body.innerHTML;

  const addListener = vi.spyOn(document, 'addEventListener');
  vi.resetModules();
  await import('./main.js');
  const [, onPageLoaded] = addListener.mock.calls.find(([type]) => type === 'DOMContentLoaded');
  addListener.mockClear();
  onPageLoaded();
  documentListeners.push(...addListener.mock.calls);
  addListener.mockRestore();
  await settle();
};

/**
 * Loads the page with an API that starts a game.
 * @param {object} game - The game status that the API returns to the start request.
 */
const loadPageWithGame = async (game) => {
  fetchGame.mockResolvedValueOnce(gameResponse(game));
  await loadPage();
};

/** @returns {HTMLButtonElement[]} The column buttons of the control panel. */
const getPickers = () => Array.from(document.querySelector(SELECTORS.controlPanel).children);

/**
 * Reads an attribute of every column button.
 * @param {string} attributeName - The name of the attribute.
 * @returns {Array<string|null>} Its value on each button, left column first.
 */
const getPickerAttributes = (attributeName) => getPickers().map(
  (pickerElem) => pickerElem.getAttribute(attributeName),
);

/** @returns {string[]} The texts that a screen reader reads for the cells, top row first. */
const getCellLabels = () => Array.from(
  document.querySelectorAll(`${SELECTORS.board} [role="cell"]`),
  (cellElem) => cellElem.textContent,
);

/** @returns {string[]} The class names of the cells of the board, top row first. */
const getCellClassNames = () => Array.from(
  document.querySelectorAll(`${SELECTORS.board} [role="cell"]`),
  (cellElem) => cellElem.className,
);

/**
 * Reads the text of an element of the page.
 * @param {string} selector - The selector of the element.
 * @returns {string} Its text.
 */
const getText = (selector) => document.querySelector(selector).textContent;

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
 * Presses Enter on the focused button. A browser then clicks the button unless the page cancels
 * the key press, which jsdom does not do, so the click is sent here.
 */
const pressEnter = () => {
  const event = pressKey({ key: 'Enter' });
  if (!event.defaultPrevented) {
    document.activeElement.click();
  }
};

/**
 * Reads the message of the banner shown, in the status region or in the alert region.
 * @returns {string} The message, empty when no banner shows.
 */
const getMessageText = () => document.querySelector(
  `${SELECTORS.message} ${SELECTORS.bannerText}, ${SELECTORS.alert} ${SELECTORS.bannerText}`,
)?.textContent ?? '';

/** @returns {string[]} The classes of the play area that give the color of the player to play. */
const getPlayAreaPlayerClasses = () => Array
  .from(document.querySelector(SELECTORS.playArea).classList)
  .filter((className) => className.startsWith(CURRENT_PLAYER_CLASS_PREFIX));

/** Clicks the New game button. */
const clickNewGame = () => document.querySelector(SELECTORS.newGameButton).click();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchGame);
});

afterEach(() => {
  vi.useRealTimers();
  fetchGame.mockReset();
  vi.unstubAllGlobals();
  documentListeners.splice(0).forEach(([type, listener, options]) => {
    document.removeEventListener(type, listener, options);
  });
});

describe('loading the page', () => {
  it('starts a game and draws its board, its column buttons and whose turn it is', async () => {
    await loadPageWithGame(NEW_GAME);

    expect(fetchGame).toHaveBeenCalledExactlyOnceWith(GAME_ROUTE, withSignal({ method: 'POST' }));
    expect(getCellClassNames()).toEqual(EMPTY_BOARD_CLASS_NAMES);
    expect(getPickerAttributes('tabindex')).toEqual(TAB_INDEXES_BY_FOCUSED_COLUMN[0]);
    expect(getPickerAttributes('aria-disabled')).toEqual(['false', 'false', 'false']);
    expect(getText(SELECTORS.status)).toBe(getStatusText(NEW_GAME));
    expect(getMessageText()).toBe('');
  });

  it('explains why no game started when the server cannot be reached', async () => {
    fetchGame.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await loadPage();

    expect(getMessageText()).toBe(CONNECTION_ERROR_MESSAGE);
    expect(getCellClassNames()).toEqual([]);
    expect(getPickers()).toEqual([]);
  });

  it('opens the rules from « Règles » in the header, beside the board of the game', async () => {
    await loadPageWithGame(NEW_GAME);
    const rulesButton = document.querySelector('.site-header [data-open-rules]');

    rulesButton.click();

    expect(rulesButton.textContent.replace(/\s+/g, ' ').trim()).toBe('Règles du jeu');
    expect(rulesButton.getAttribute('aria-haspopup')).toBe('dialog');
    expect(document.querySelector('.rules-dialog').hasAttribute('open')).toBe(true);
    expect(getCellClassNames()).toEqual(EMPTY_BOARD_CLASS_NAMES);
    expect(getPickerAttributes('tabindex')).toEqual(TAB_INDEXES_BY_FOCUSED_COLUMN[0]);
  });
});

describe('coming back to the page', () => {
  /** The page that the player comes back to with Back, on the game that its address keeps. */
  const RETURN = { hash: '#game=abc', visitType: 'back_forward' };

  it('shows the game of the address again, with its board and its turn', async () => {
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    await loadPage(RETURN);

    expect(fetchGame).toHaveBeenCalledExactlyOnceWith(getStatusRoute('abc'), withSignal({}));
    expect(getCellClassNames()[RED_TOKEN_CELL_INDEX]).toContain('red-token');
    expect(getText(SELECTORS.status)).toBe(getStatusText(GAME_AFTER_RED_MOVE));
    expect(getText(SELECTORS.lastMoveLine)).toBe('');
    expect(window.location.hash).toBe('#game=abc');

    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_YELLOW_MOVE));
    getPickers()[1].click();
    await settle();

    expect(fetchGame).toHaveBeenLastCalledWith(getPlayRoute('abc'), expect.anything());
    expect(getPlayBody(fetchGame.mock.lastCall)).toEqual({ playerId: 'yellow', column: 2 });
  });

  it.each(['navigate', 'reload'])('starts a new game after %s, whatever the address', async (visitType) => {
    fetchGame.mockResolvedValueOnce(gameResponse({ ...NEW_GAME, id: 'def' }));
    await loadPage({ ...RETURN, visitType });

    expect(fetchGame).toHaveBeenCalledExactlyOnceWith(GAME_ROUTE, withSignal({ method: 'POST' }));
    expect(window.location.hash).toBe('#game=def');
  });

  it.each(['', '#board', '#game=%'])('starts a new game for the address %j', async (hash) => {
    fetchGame.mockResolvedValueOnce(gameResponse({ ...NEW_GAME, id: 'def' }));
    await loadPage({ ...RETURN, hash });

    expect(fetchGame).toHaveBeenCalledExactlyOnceWith(GAME_ROUTE, withSignal({ method: 'POST' }));
    expect(window.location.hash).toBe('#game=def');
  });

  it.each([
    ['over', () => gameResponse(WON_GAME)],
    ['deleted', () => ({ ...refusalResponse('game_not_found'), status: 404 })],
  ])('starts a new game in place of a game %s, without a message', async (name, getAnswer) => {
    fetchGame.mockResolvedValueOnce(getAnswer())
      .mockResolvedValueOnce(gameResponse({ ...NEW_GAME, id: 'def' }));
    await loadPage(RETURN);

    expect(fetchGame).toHaveBeenCalledTimes(2);
    expect(fetchGame).toHaveBeenLastCalledWith(GAME_ROUTE, withSignal({ method: 'POST' }));
    expect(getText(SELECTORS.status)).toBe(getStatusText(NEW_GAME));
    expect(getMessageText()).toBe('');
    expect(window.location.hash).toBe('#game=def');
  });

  it.each([
    ['cannot be reached', () => Promise.reject(connectionError()), CONNECTION_ERROR_MESSAGE],
    ['fails', () => Promise.resolve(errorResponse(500)), SERVER_ERROR_MESSAGE],
  ])('reads the same game with « Réessayer » when the server %s', async (name, answer, message) => {
    fetchGame.mockImplementationOnce(answer).mockImplementationOnce(answer);
    await loadPage(RETURN);
    expect(getMessageText()).toBe(message);
    expect(window.location.hash).toBe('#game=abc');

    const retry = () => document.querySelector(`${SELECTORS.alert} ${SELECTORS.bannerAction}`).click();
    retry();
    await settle();
    expect(getMessageText()).toBe(message);

    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    retry();
    await settle();

    expect(fetchGame.mock.calls.map(([route]) => route)).toEqual(Array(3).fill(getStatusRoute('abc')));
    expect(getMessageText()).toBe('');
    expect(getText(SELECTORS.status)).toBe(getStatusText(GAME_AFTER_RED_MOVE));
  });

  it('keeps the game shown in the address until « Nouvelle partie » starts another', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockRejectedValueOnce(connectionError());
    clickNewGame();
    await settle();
    expect(window.location.hash).toBe('#game=abc');

    fetchGame.mockResolvedValueOnce(gameResponse({ ...NEW_GAME, id: 'def' }));
    clickNewGame();
    await settle();
    expect(window.location.hash).toBe('#game=def');
  });

  it('drops the game that it was reading once the player asks for a new one', async () => {
    fetchGame.mockImplementationOnce(unansweredFetch);
    await loadPage(RETURN);
    fetchGame.mockResolvedValueOnce(gameResponse({ ...NEW_GAME, id: 'def' }));
    clickNewGame();
    await settle();

    expect(fetchGame).toHaveBeenCalledTimes(2);
    expect(getMessageText()).toBe('');
    expect(window.location.hash).toBe('#game=def');
  });
});

describe('moving between the columns with the keyboard', () => {
  it.each([
    { key: 'ArrowRight', fromIndex: 0, toIndex: 1 },
    { key: 'ArrowRight', fromIndex: 2, toIndex: 0 },
    { key: 'ArrowLeft', fromIndex: 1, toIndex: 0 },
    { key: 'ArrowLeft', fromIndex: 0, toIndex: 2 },
    { key: 'Home', fromIndex: 2, toIndex: 0 },
    { key: 'End', fromIndex: 0, toIndex: 2 },
  ])('$key moves the focus and the tab stop from column $fromIndex to $toIndex', async ({
    key, fromIndex, toIndex,
  }) => {
    await loadPageWithGame(NEW_GAME);
    getPickers()[fromIndex].focus();

    const event = pressKey({ key });

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(getPickers()[toIndex]);
    expect(getPickerAttributes('tabindex')).toEqual(TAB_INDEXES_BY_FOCUSED_COLUMN[toIndex]);
  });

  it.each([
    { key: 'ArrowRight', altKey: true },
    { key: 'ArrowLeft', ctrlKey: true },
    { key: 'End', metaKey: true },
    { key: 'ArrowUp' },
    { key: 'Tab' },
    { key: 'a' },
    { key: '' },
  ])('leaves the key press %o to the browser', async (init) => {
    await loadPageWithGame(NEW_GAME);
    getPickers()[1].focus();

    const event = pressKey(init);

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(getPickers()[1]);
    expect(getPickerAttributes('tabindex')).toEqual(TAB_INDEXES_BY_FOCUSED_COLUMN[1]);
  });

  it('keeps the tab stop on the column focused last once the move is shown', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    getPickers()[0].focus();
    pressKey({ key: 'End' });

    pressEnter();
    await settle();

    expect(getPickerAttributes('tabindex')).toEqual(TAB_INDEXES_BY_FOCUSED_COLUMN[2]);
  });

  it.each([
    { key: 'ArrowRight', toIndex: 0 },
    { key: 'ArrowLeft', toIndex: 0 },
    { key: 'Home', toIndex: 0 },
    { key: 'End', toIndex: 2 },
  ])('$key on the page that just opened focuses column $toIndex', async ({ key, toIndex }) => {
    await loadPageWithGame(NEW_GAME);
    expect(document.activeElement).toBe(document.body);

    const event = pressKey({ key });

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(getPickers()[toIndex]);
    expect(getPickerAttributes('tabindex')).toEqual(TAB_INDEXES_BY_FOCUSED_COLUMN[toIndex]);
  });

  it('brings an arrow back to the columns after a click on Nouvelle partie', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));
    const newGameButton = document.querySelector(SELECTORS.newGameButton);
    newGameButton.focus();
    newGameButton.click();
    await settle();

    pressKey({ key: 'ArrowRight' });

    expect(document.activeElement).toBe(getPickers()[0]);
  });

  it('leaves the keys to the rules while they are open', async () => {
    await loadPageWithGame(NEW_GAME);
    document.querySelector('.site-header [data-open-rules]').click();
    const focusedElem = document.activeElement;

    const event = pressKey({ key: 'End' });

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(focusedElem);
  });

  it('leaves the keys to the page once the game is over', async () => {
    await loadPageWithGame(WON_GAME);

    const event = pressKey({ key: 'End' });

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });
});

describe('playing a move', () => {
  it('plays the next player in the focused column with Enter, then shows the move', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    getPickers()[1].focus();
    pressKey({ key: 'ArrowLeft' });

    pressEnter();
    await settle();

    expect(fetchGame).toHaveBeenLastCalledWith(getPlayRoute(NEW_GAME.id), withSignal({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: 'red', column: 1 }),
    }));
    expect(getCellClassNames()[RED_TOKEN_CELL_INDEX])
      .toBe(`${CELL_CLASS_NAME} red-token ${DROPPING_CELL_CLASS_NAME} ${LAST_MOVE_CELL_CLASS_NAME}`);
    expect(getText(SELECTORS.status)).toBe(getStatusText(GAME_AFTER_RED_MOVE));
  });

  it('plays with Enter the column that an arrow on the page brought the focus to', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    pressKey({ key: 'ArrowRight' });

    pressEnter();
    await settle();

    expect(fetchGame).toHaveBeenLastCalledWith(getPlayRoute(NEW_GAME.id), withSignal({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: 'red', column: 1 }),
    }));
    expect(getCellClassNames()[RED_TOKEN_CELL_INDEX])
      .toBe(`${CELL_CLASS_NAME} red-token ${DROPPING_CELL_CLASS_NAME} ${LAST_MOVE_CELL_CLASS_NAME}`);
  });

  it('sends no move for a full column and explains why', async () => {
    await loadPageWithGame(GAME_WITH_FULL_COLUMN);

    getPickers()[1].click();
    await settle();

    expect(fetchGame).toHaveBeenCalledOnce();
    expect(getMessageText())
      .toBe(getMoveRefusal({ game: GAME_WITH_FULL_COLUMN, columnIndex: 1 }));
  });

  it('shows the French text of the code of a move that the server refuses', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(refusalResponse('invalid_column'));

    getPickers()[0].click();
    await settle();

    expect(fetchGame).toHaveBeenCalledTimes(2);
    expect(getMessageText()).toBe(ERROR_MESSAGES_BY_CODE.invalid_column);
    expect(getCellClassNames()).toEqual(EMPTY_BOARD_CLASS_NAMES);
  });
});

describe('catching up with the server', () => {
  it('shows the board and the turn of the server once the answer of a move is lost', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockRejectedValueOnce(connectionError());
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));

    getPickers()[0].click();
    await settle();

    expect(fetchGame).toHaveBeenCalledTimes(3);
    expect(fetchGame).toHaveBeenLastCalledWith(getStatusRoute(NEW_GAME.id), withSignal({}));
    expect(getCellClassNames()[RED_TOKEN_CELL_INDEX]).toContain('red-token');
    expect(getText(SELECTORS.status)).toBe(getStatusText(GAME_AFTER_RED_MOVE));
    expect(getMessageText()).toBe('');
  });

  it('plays the next move once it caught up', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockRejectedValueOnce(connectionError());
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    getPickers()[0].click();
    await settle();
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));

    getPickers()[1].click();
    await settle();

    expect(fetchGame).toHaveBeenCalledTimes(4);
    expect(JSON.parse(fetchGame.mock.lastCall[1].body)).toEqual({ playerId: 'yellow', column: 2 });
  });

  it.each(['not_your_turn', 'column_full'])(
    'shows the game of the server after a move refused as %s, without asking for a reload',
    async (code) => {
      await loadPageWithGame(NEW_GAME);
      fetchGame.mockResolvedValueOnce(refusalResponse(code));
      fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));

      getPickers()[2].click();
      await settle();

      expect(fetchGame).toHaveBeenLastCalledWith(getStatusRoute(NEW_GAME.id), withSignal({}));
      expect(getText(SELECTORS.status)).toBe(getStatusText(GAME_AFTER_RED_MOVE));
      expect(getCellClassNames()[RED_TOKEN_CELL_INDEX]).toContain('red-token');
      expect(getMessageText()).toBe('');
    },
  );

  it.each([
    ['cannot be reached either', () => fetchGame.mockRejectedValueOnce(connectionError())],
    ['answers nothing that the page can read', () => fetchGame.mockResolvedValueOnce(gameResponse({}))],
  ])('keeps the board, with the message of the status read, when the server %s', async (
    name,
    answerStatusRead,
  ) => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(refusalResponse('not_your_turn'));
    answerStatusRead();

    getPickers()[0].click();
    await settle();

    expect(fetchGame).toHaveBeenCalledTimes(3);
    expect(getCellClassNames()).toEqual(EMPTY_BOARD_CLASS_NAMES);
    expect(getText(SELECTORS.status)).toBe(getStatusText(NEW_GAME));
    expect(getMessageText()).not.toBe('');
    expect(getMessageText()).not.toContain('rechargez');
  });

  it('keeps the board with the connection message when neither the move nor the status answer', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockRejectedValueOnce(connectionError());
    fetchGame.mockRejectedValueOnce(connectionError());

    getPickers()[0].click();
    await settle();

    expect(getCellClassNames()).toEqual(EMPTY_BOARD_CLASS_NAMES);
    expect(getMessageText()).toBe(CONNECTION_ERROR_MESSAGE);
  });

  it.each(['game_over', 'no_token_left'])(
    'shows the game of the server after a move refused as %s, as on a page behind it',
    async (code) => {
      await loadPageWithGame(GAME_AFTER_RED_MOVE);
      fetchGame.mockResolvedValueOnce(refusalResponse(code));
      fetchGame.mockResolvedValueOnce(gameResponse(WON_GAME));

      getPickers()[2].click();
      await settle();

      expect(fetchGame).toHaveBeenLastCalledWith(getStatusRoute(NEW_GAME.id), withSignal({}));
      expect(getCellClassNames()).toEqual(WON_BOARD_CLASS_NAMES);
      expect(getText(SELECTORS.status)).toBe(getStatusText(WON_GAME));
      expect(getMessageText()).toBe('');
    },
  );

  it.each([500, 503])('shows the game of the server after a %s on a move that it saved', async (
    status,
  ) => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(errorResponse(status));
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));

    getPickers()[0].click();
    await settle();

    expect(fetchGame).toHaveBeenLastCalledWith(getStatusRoute(NEW_GAME.id), withSignal({}));
    expect(getText(SELECTORS.status)).toBe(getStatusText(GAME_AFTER_RED_MOVE));
    expect(getMessageText()).toBe('');
  });

  it('keeps the server error, and resends the move from it, after a 5xx on a move not saved', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(errorResponse(500));
    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));
    getPickers()[0].click();
    await settle();

    expect(fetchGame).toHaveBeenCalledTimes(3);
    expect(getMessageText()).toBe(SERVER_ERROR_MESSAGE);
    expect(getCellClassNames()).toEqual(EMPTY_BOARD_CLASS_NAMES);

    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    document.querySelector(`${SELECTORS.alert} ${SELECTORS.bannerAction}`).click();
    await settle();
    expect(getPlayBody(fetchGame.mock.lastCall)).toEqual({ playerId: 'red', column: 1 });
    expect(getText(SELECTORS.status)).toBe(getStatusText(GAME_AFTER_RED_MOVE));
  });

  it('keeps the connection message after a move that the server never got', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockRejectedValueOnce(connectionError());
    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));

    getPickers()[0].click();
    await settle();

    expect(fetchGame).toHaveBeenCalledTimes(3);
    expect(getMessageText()).toBe(CONNECTION_ERROR_MESSAGE);
    expect(getCellClassNames()).toEqual(EMPTY_BOARD_CLASS_NAMES);
  });

  it.each([
    ['cannot be reached', () => fetchGame.mockRejectedValueOnce(connectionError())],
    ['fails', () => fetchGame.mockResolvedValueOnce(errorResponse(500))],
  ])('reads no status when a new game cannot start because the server %s', async (
    name,
    answerStart,
  ) => {
    await loadPageWithGame(GAME_AFTER_RED_MOVE);
    answerStart();

    clickNewGame();
    await settle();

    expect(fetchGame).toHaveBeenCalledTimes(2);
    expect(getMessageText()).not.toBe('');
    expect(getText(SELECTORS.status)).toBe(getStatusText(GAME_AFTER_RED_MOVE));
  });

  it('ends a move that gets no answer with the connection message once the time is up', async () => {
    await loadPageWithGame(NEW_GAME);
    vi.useFakeTimers();
    fetchGame.mockImplementationOnce(unansweredFetch);
    fetchGame.mockImplementationOnce(unansweredFetch);

    getPickers()[0].click();
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);

    expect(fetchGame).toHaveBeenCalledTimes(3);
    expect(getMessageText()).toBe('');
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);

    expect(getMessageText()).toBe(CONNECTION_ERROR_MESSAGE);
    expect(getCellClassNames()).toEqual(EMPTY_BOARD_CLASS_NAMES);
  });
});

describe('showing the winning cells', () => {
  it('marks the cells of the line that won and names them in the status', async () => {
    await loadPageWithGame(GAME_AFTER_RED_MOVE);
    fetchGame.mockResolvedValueOnce(gameResponse(WON_GAME));

    getPickers()[1].click();
    await settle();

    expect(getCellClassNames()).toEqual(WON_BOARD_CLASS_NAMES);
    expect(getText(SELECTORS.status)).toBe(getStatusText(WON_GAME));
    expect(getText(SELECTORS.detail)).toBe(getStatusDetail(WON_GAME));
    expect(getText(SELECTORS.detail)).toContain('de la ligne 2 colonne 1 à la ligne 1 colonne 1');
  });

  it('tells a screen reader which tokens won, and forgets it in a new game', async () => {
    await loadPageWithGame(WON_GAME);

    expect(getCellLabels()).toEqual([
      'Ligne 1, colonne 1\u00a0: rouge, jeton aligné', 'Ligne 1, colonne 2\u00a0: jaune',
      'Ligne 1, colonne 3\u00a0: vide',
      'Ligne 2, colonne 1\u00a0: rouge, jeton aligné', 'Ligne 2, colonne 2\u00a0: jaune',
      'Ligne 2, colonne 3\u00a0: vide',
    ]);

    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));
    clickNewGame();
    await settle();

    expect(getCellLabels()).toEqual([
      'Ligne 1, colonne 1\u00a0: vide', 'Ligne 1, colonne 2\u00a0: vide', 'Ligne 1, colonne 3\u00a0: vide',
      'Ligne 2, colonne 1\u00a0: vide', 'Ligne 2, colonne 2\u00a0: vide', 'Ligne 2, colonne 3\u00a0: vide',
    ]);
  });

  it.each(['won', 'draw'])('starts a new game from the header once the game is %s', async (state) => {
    await loadPageWithGame({ ...WON_GAME, state });
    expect(document.body.dataset.state).toBe(state);
    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));

    clickNewGame();
    await settle();

    expect(document.body.dataset.state).toBe('playing');
    expect(getText(SELECTORS.status)).toBe(getStatusText(NEW_GAME));
  });

  it('marks no cell when the winning cells are no cells of the board', async () => {
    await loadPageWithGame({
      ...WON_GAME, winningCells: [null, { row: '0', column: 0 }, { row: 2, column: 0 }],
    });

    expect(document.querySelectorAll(`.${WINNING_CELL_CLASS_NAME}`)).toHaveLength(0);
    expect(getText(SELECTORS.status)).toBe('Rouge a gagné');
  });

  it('marks no cell while nobody won', async () => {
    await loadPageWithGame({ ...GAME_AFTER_RED_MOVE, winningCells: undefined });

    expect(document.querySelectorAll(`.${WINNING_CELL_CLASS_NAME}`)).toHaveLength(0);
  });
});

describe('disabling the columns', () => {
  it('marks a full column disabled and keeps the others playable', async () => {
    await loadPageWithGame(GAME_WITH_FULL_COLUMN);
    const panelElem = document.querySelector(SELECTORS.controlPanel);

    expect(getPickerAttributes('aria-disabled')).toEqual(['false', 'true', 'false']);
    const fullColumnLabel = getColumnLabel({ columnIndex: 1, isFull: true });
    expect(getPickerAttributes('aria-label')[1]).toBe(fullColumnLabel);
    expect(panelElem.getAttribute('aria-disabled')).toBe('false');
  });

  it('marks every column and the control panel disabled once the game is over', async () => {
    await loadPageWithGame(WON_GAME);
    const panelElem = document.querySelector(SELECTORS.controlPanel);

    expect(getPickerAttributes('aria-disabled')).toEqual(['true', 'true', 'true']);
    expect(panelElem.getAttribute('aria-disabled')).toBe('true');
    expect(getPlayAreaPlayerClasses()).toEqual([]);
    expect(getText(SELECTORS.status)).toBe(getStatusText(WON_GAME));
  });
});

describe('sending one request at a time', () => {
  it('drops a move while a request waits for its answer', async () => {
    await loadPageWithGame(NEW_GAME);
    const moveAnswer = Promise.withResolvers();
    fetchGame.mockReturnValueOnce(moveAnswer.promise);

    getPickers()[0].click();
    getPickers()[1].click();

    expect(fetchGame).toHaveBeenCalledTimes(2);
    moveAnswer.resolve(gameResponse(GAME_AFTER_RED_MOVE));
    await settle();
    expect(getText(SELECTORS.status)).toBe(getStatusText(GAME_AFTER_RED_MOVE));
  });

  it('starts a new game while a move waits, and drops the answer of the move', async () => {
    await loadPageWithGame(NEW_GAME);
    const moveAnswer = Promise.withResolvers();
    fetchGame.mockReturnValueOnce(moveAnswer.promise);
    getPickers()[0].click();
    const moveSignal = fetchGame.mock.lastCall[1].signal;
    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));

    clickNewGame();
    await settle();

    expect(moveSignal.aborted).toBe(true);
    expect(fetchGame).toHaveBeenLastCalledWith(GAME_ROUTE, withSignal({ method: 'POST' }));
    moveAnswer.resolve(gameResponse(GAME_AFTER_RED_MOVE));
    await settle();
    expect(fetchGame).toHaveBeenCalledTimes(3);
    expect(getCellClassNames()).toEqual(EMPTY_BOARD_CLASS_NAMES);
    expect(getText(SELECTORS.status)).toBe(getStatusText(NEW_GAME));
  });

  it('plays a move once the new game that replaced a waiting move started', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockImplementationOnce(unansweredFetch);
    getPickers()[0].click();
    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));
    clickNewGame();
    await settle();
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));

    getPickers()[0].click();
    await settle();

    expect(fetchGame).toHaveBeenCalledTimes(4);
    expect(getText(SELECTORS.status)).toBe(getStatusText(GAME_AFTER_RED_MOVE));
    expect(getMessageText()).toBe('');
  });

  it('accepts a new request once a request failed', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockRejectedValueOnce(connectionError());
    fetchGame.mockRejectedValueOnce(connectionError());

    getPickers()[0].click();
    await settle();

    expect(getMessageText()).toBe(CONNECTION_ERROR_MESSAGE);
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    getPickers()[0].click();
    await settle();
    expect(fetchGame).toHaveBeenCalledTimes(4);
    expect(getMessageText()).toBe('');
  });
});

describe('starting a new game', () => {
  it('empties the board, enables the columns and clears the message', async () => {
    await loadPageWithGame(WON_GAME);
    getPickers()[2].click();
    expect(getMessageText()).not.toBe('');
    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));

    clickNewGame();
    await settle();

    expect(fetchGame).toHaveBeenLastCalledWith(GAME_ROUTE, withSignal({ method: 'POST' }));
    expect(getCellClassNames()).toEqual(EMPTY_BOARD_CLASS_NAMES);
    expect(getPickerAttributes('aria-disabled')).toEqual(['false', 'false', 'false']);
    expect(getText(SELECTORS.status)).toBe(getStatusText(NEW_GAME));
    expect(getMessageText()).toBe('');
  });
});

/** A game that ended in a draw, on a full board of 2 rows and 3 columns. */
const DRAWN_GAME = {
  ...NEW_GAME,
  lastPlayerWhoPlayed: 'yellow',
  state: 'draw',
  board: [['red', 'yellow', 'red'], ['yellow', 'red', 'yellow']],
};

/**
 * Reads a player card.
 * @param {string} player - The id of the player, such as `red`.
 * @returns {{ label: string|null, classes: string[], name: string, tokens: string,
 *   chipLine: string, pill: string, ratio: string }} The name of the card, its state classes,
 *   its texts and the share of tokens left of its bar.
 */
const readPlayerCard = (player) => {
  const cardElem = document.querySelector(`[data-player="${player}"]`);
  const readText = (selector) => cardElem.querySelector(selector).textContent;
  return {
    label: cardElem.getAttribute('aria-label'),
    classes: Object.values(PLAYER_CARD_CLASS_NAMES)
      .filter((className) => cardElem.classList.contains(className)),
    name: readText(SELECTORS.playerName),
    tokens: readText(SELECTORS.playerTokens),
    chipLine: readText(SELECTORS.playerChipLine),
    pill: readText(SELECTORS.playerPill),
    ratio: cardElem.querySelector(SELECTORS.tokensBarFill).style.getPropertyValue('--tokens-left-ratio'),
  };
};

/**
 * Sends a pointer event to a column button, as a mouse, a pen or a finger does.
 * @param {object} params
 * @param {string} params.type - The type of the event, such as `pointerover`.
 * @param {Element} params.target - The element under the pointer.
 * @param {string} [params.pointerType] - `mouse`, `pen` or `touch`.
 */
const sendPointerEvent = ({ type, target, pointerType = 'mouse' }) => {
  const event = new Event(type, { bubbles: type !== 'pointerleave' });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  target.dispatchEvent(event);
};

/** @returns {number[]} The columns whose button shows the token to play. */
const getAimedColumns = () => getPickers()
  .filter((pickerElem) => pickerElem.classList.contains(AIM_CLASS_NAMES.picker))
  .map((pickerElem) => Number(pickerElem.dataset.column));

/** @returns {number[]} The indexes of the cells that the board outlines as the last move. */
const getOutlinedCellIndexes = () => getCellClassNames()
  .map((classNames, index) => (classNames.includes(LAST_MOVE_CELL_CLASS_NAME) ? index : -1))
  .filter((index) => index >= 0);

describe('the last move (J3)', () => {
  it('outlines the token played last and names its column under the status', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    getPickers()[0].focus();
    pressEnter();
    await settle();

    expect(getOutlinedCellIndexes()).toEqual([3]);
    expect(getText(SELECTORS.lastMoveLine)).toBe('Rouge a joué en colonne 1.');
    expect(document.querySelector(SELECTORS.lastMoveLine).getAttribute('aria-hidden'))
      .toBe('true');

    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_YELLOW_MOVE));
    getPickers()[1].focus();
    pressEnter();
    await settle();

    expect(getOutlinedCellIndexes()).toEqual([4]);
    expect(getText(SELECTORS.lastMoveLine)).toBe('Jaune a joué en colonne 2.');
  });

  it('shows no last move on a game loaded with its moves, whose last one it did not see', async () => {
    await loadPageWithGame(GAME_AFTER_RED_MOVE);

    expect(getOutlinedCellIndexes()).toEqual([]);
    expect(getText(SELECTORS.lastMoveLine)).toBe('');
  });

  it('takes the outline and the line away once the game is over, and for a new game', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    getPickers()[0].focus();
    pressEnter();
    await settle();
    fetchGame.mockResolvedValueOnce(gameResponse(WON_GAME));
    getPickers()[0].focus();
    pressEnter();
    await settle();

    expect(getOutlinedCellIndexes()).toEqual([]);
    expect(getText(SELECTORS.lastMoveLine)).toBe('');

    fetchGame.mockResolvedValueOnce(gameResponse({ ...NEW_GAME, id: 'def' }));
    document.querySelector(SELECTORS.replayButton).click();
    await settle();

    expect(getOutlinedCellIndexes()).toEqual([]);
    expect(getText(SELECTORS.lastMoveLine)).toBe('');
  });
});

describe('showing the status', () => {
  it('numbers the move, and draws the token of the player to play', async () => {
    await loadPageWithGame(GAME_AFTER_RED_MOVE);

    expect(getText(SELECTORS.moveNumber)).toBe('Coup n°\u00a02');
    expect(getText(SELECTORS.status)).toBe('Au tour de jaune');
    expect(getText(SELECTORS.detail)).toBe('');
    const tokenElems = document.querySelector(SELECTORS.statusTokens).children;
    expect(Array.from(tokenElems, (tokenElem) => tokenElem.classList.contains('yellow-token')))
      .toEqual([true]);
    expect(document.body.getAttribute('data-state')).toBe('playing');
  });

  it('counts the moves of a draw, draws both tokens and says why', async () => {
    await loadPageWithGame(DRAWN_GAME);

    expect(getText(SELECTORS.moveNumber)).toBe('Partie terminée · 6 coups');
    expect(getText(SELECTORS.detail)).toBe(DRAW_DETAIL_TEXT);
    expect(document.querySelector(SELECTORS.statusTokens).children).toHaveLength(2);
    expect(document.body.getAttribute('data-state')).toBe('draw');
  });

  it('tells screen readers where the token of a move landed, before the status', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));

    getPickers()[0].click();
    await settle();

    const liveElem = document.querySelector('[aria-live]');
    const moveElem = document.querySelector(SELECTORS.lastMove);
    expect(moveElem.textContent).toBe('Rouge a joué en colonne 1, ligne 2.');
    expect(moveElem.classList.contains('visually-hidden')).toBe(true);
    expect(liveElem.contains(moveElem)).toBe(true);
    const liveOrder = liveElem.querySelectorAll(`${SELECTORS.lastMove}, ${SELECTORS.status}`);
    expect(Array.from(liveOrder, (elem) => elem.id)).toEqual(['last-move', 'game-status']);
  });

  it('says no move once a new game empties the board', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    getPickers()[0].click();
    await settle();
    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));

    clickNewGame();
    await settle();

    expect(getText(SELECTORS.lastMove)).toBe('');
  });
});

describe('showing the player cards', () => {
  it('shows the tokens left of each player, and who plays next', async () => {
    await loadPageWithGame(GAME_AFTER_RED_MOVE);

    expect(readPlayerCard('red')).toEqual({
      label: 'Joueur rouge',
      classes: [],
      name: 'Rouge',
      tokens: '2 jetons',
      chipLine: '2 jetons',
      pill: '',
      ratio: String(2 / 3),
    });
    expect(readPlayerCard('yellow')).toEqual({
      label: 'Joueur jaune, à son tour',
      classes: [PLAYER_CARD_CLASS_NAMES.turn],
      name: 'Jaune',
      tokens: '3 jetons',
      chipLine: 'À toi · 3 jetons',
      pill: 'À toi',
      ratio: '1',
    });
  });

  it('shows the winner, and nobody to play', async () => {
    await loadPageWithGame(WON_GAME);

    expect(readPlayerCard('red')).toMatchObject({
      label: 'Joueur rouge, victoire', classes: [PLAYER_CARD_CLASS_NAMES.winner], pill: 'Victoire',
    });
    expect(readPlayerCard('yellow')).toMatchObject({ label: 'Joueur jaune', classes: [] });
  });
});

describe('showing the messages in banners', () => {
  it('shows a refused move as a warning in the status region', async () => {
    await loadPageWithGame(GAME_WITH_FULL_COLUMN);

    getPickers()[1].click();

    const bannerElem = document.querySelector(SELECTORS.message).firstElementChild;
    expect(bannerElem.classList.contains('banner-warning')).toBe(true);
    expect(document.querySelector(SELECTORS.message).getAttribute('role')).toBe('status');
    expect(document.querySelector(SELECTORS.alert).children).toHaveLength(0);
    expect(bannerElem.querySelector('button')).toBeNull();
  });

  it('keeps a banner that shows the same message, so that it is not announced again', async () => {
    await loadPageWithGame(GAME_WITH_FULL_COLUMN);
    getPickers()[1].click();
    const bannerElem = document.querySelector(SELECTORS.message).firstElementChild;

    getPickers()[1].click();

    expect(document.querySelector(SELECTORS.message).firstElementChild).toBe(bannerElem);
  });

  it('shows a lost connection as an alert, and sends the request again from it', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockRejectedValueOnce(connectionError());
    fetchGame.mockRejectedValueOnce(connectionError());
    getPickers()[2].click();
    await settle();

    const alertElem = document.querySelector(SELECTORS.alert);
    expect(alertElem.getAttribute('role')).toBe('alert');
    expect(alertElem.querySelector(SELECTORS.bannerText).textContent)
      .toBe(CONNECTION_ERROR_MESSAGE);
    const retryButton = alertElem.querySelector(SELECTORS.bannerAction);
    expect(retryButton.textContent).toBe(MESSAGE_ACTION_LABELS.retry);

    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    retryButton.click();
    await settle();

    expect(fetchGame).toHaveBeenCalledTimes(4);
    const [movePath, { body: moveBody }] = fetchGame.mock.calls[1];
    const resentInit = expect.objectContaining({ body: moveBody });
    expect(fetchGame).toHaveBeenLastCalledWith(movePath, resentInit);
    expect(getMessageText()).toBe('');
    expect(getText(SELECTORS.status)).toBe(getStatusText(GAME_AFTER_RED_MOVE));
  });

  it('starts a new game from the banner of a game that no longer exists', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({}) });
    getPickers()[0].click();
    await settle();
    expect(getMessageText()).toBe(GAME_NOT_FOUND_MESSAGE);

    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));
    document.querySelector(`${SELECTORS.alert} ${SELECTORS.bannerAction}`).click();
    await settle();

    expect(fetchGame).toHaveBeenLastCalledWith(GAME_ROUTE, withSignal({ method: 'POST' }));
    expect(getMessageText()).toBe('');
  });

  it('starts a new game from the banner of a move after the end', async () => {
    await loadPageWithGame(WON_GAME);
    getPickers()[2].click();
    const bannerElem = document.querySelector(SELECTORS.message).firstElementChild;
    expect(bannerElem.classList.contains('banner-info')).toBe(true);

    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));
    bannerElem.querySelector(SELECTORS.bannerAction).click();
    await settle();

    expect(fetchGame).toHaveBeenLastCalledWith(GAME_ROUTE, withSignal({ method: 'POST' }));
    expect(getText(SELECTORS.status)).toBe(getStatusText(NEW_GAME));
  });
});

describe('playing again', () => {
  it('starts a new game with « Rejouer »', async () => {
    await loadPageWithGame(WON_GAME);
    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));

    document.querySelector(SELECTORS.replayButton).click();
    await settle();

    expect(fetchGame).toHaveBeenLastCalledWith(GAME_ROUTE, withSignal({ method: 'POST' }));
    expect(document.body.getAttribute('data-state')).toBe('playing');
  });
});

describe('aiming at a column', () => {
  it('shows the token to play over the column under the mouse, until it leaves', async () => {
    await loadPageWithGame(GAME_AFTER_RED_MOVE);
    const playAreaElem = document.querySelector(SELECTORS.playArea);

    sendPointerEvent({ type: 'pointerover', target: getPickers()[0].firstElementChild });

    expect(getAimedColumns()).toEqual([0]);
    expect(getPlayAreaPlayerClasses()).toEqual([`${CURRENT_PLAYER_CLASS_PREFIX}yellow`]);
    expect(document.querySelector(`.${AIM_CLASS_NAMES.landingCell}`).dataset)
      .toMatchObject({ row: '0', column: '0' });

    sendPointerEvent({ type: 'pointerleave', target: playAreaElem });

    expect(getAimedColumns()).toEqual([]);
    expect(document.querySelector(`.${AIM_CLASS_NAMES.landingCell}`)).toBeNull();
  });

  it('shows no token under a finger, whose first tap aims instead', async () => {
    await loadPageWithGame(NEW_GAME);

    sendPointerEvent({ type: 'pointerover', target: getPickers()[1], pointerType: 'touch' });

    expect(getAimedColumns()).toEqual([]);
  });

  it('keeps the aim on the column once the move is shown, for the next player', async () => {
    await loadPageWithGame(NEW_GAME);
    sendPointerEvent({ type: 'pointerover', target: getPickers()[0] });
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));

    getPickers()[0].click();
    await settle();

    expect(getAimedColumns()).toEqual([0]);
    expect(getPlayAreaPlayerClasses()).toEqual([`${CURRENT_PLAYER_CLASS_PREFIX}yellow`]);
    expect(document.querySelector(`.${AIM_CLASS_NAMES.landingCell}`).dataset)
      .toMatchObject({ row: '0', column: '0' });
  });

  it('follows the focus of the keyboard between the columns', async () => {
    await loadPageWithGame(NEW_GAME);
    // A browser shows the focus that a key press moves; jsdom does not, so the test does.
    const { matches } = Element.prototype;
    const matchesSpy = vi.spyOn(Element.prototype, 'matches').mockImplementation(
      function matchesAsBrowser(selector) {
        const isFocused = this === document.activeElement;
        return selector === ':focus-visible' ? isFocused : matches.call(this, selector);
      },
    );
    getPickers()[0].focus();

    pressKey({ key: 'End' });

    expect(getAimedColumns()).toEqual([2]);
    getPickers()[2].blur();
    expect(getAimedColumns()).toEqual([]);
    matchesSpy.mockRestore();
  });

  it('shows the column that an arrow pressed on the page brings the focus to', async () => {
    await loadPageWithGame(NEW_GAME);
    // A browser shows the focus that a key press moves; jsdom does not, so the test does.
    const { matches } = Element.prototype;
    const matchesSpy = vi.spyOn(Element.prototype, 'matches').mockImplementation(
      function matchesAsBrowser(selector) {
        const isFocused = this === document.activeElement;
        return selector === ':focus-visible' ? isFocused : matches.call(this, selector);
      },
    );

    pressKey({ key: 'ArrowLeft' });

    expect(getAimedColumns()).toEqual([0]);
    matchesSpy.mockRestore();
  });

  it('shows no token for a focus that the keyboard did not move, as after a tap', async () => {
    await loadPageWithGame(NEW_GAME);
    const matchesSpy = vi.spyOn(Element.prototype, 'matches').mockReturnValue(false);

    getPickers()[1].focus();

    expect(getAimedColumns()).toEqual([]);
    matchesSpy.mockRestore();
  });
});

/**
 * @param {object} params
 * @param {number} params.rowIndex - The index of a row, from 0 for the top one.
 * @param {number} params.columnIndex - The index of a column.
 * @returns {HTMLElement} The cell of the board.
 */
const getCell = ({ rowIndex, columnIndex }) => (
  document.querySelector(SELECTORS.board).children[rowIndex].children[columnIndex]
);

/**
 * Taps an element with a finger, as a touch screen sends it: a press, then a click.
 * @param {Element} target - The element tapped.
 */
const tap = (target) => {
  sendPointerEvent({ type: 'pointerdown', target, pointerType: 'touch' });
  target.click();
};

/** @returns {number[]} The columns of the moves sent, numbered from 1. */
const getSentColumns = () => fetchGame.mock.calls
  .filter(([route]) => route === getPlayRoute(NEW_GAME.id))
  .map((call) => getPlayBody(call).column);

/** The line under the board of a touch screen before any tap. */
const TOUCH_HINT = 'Touche une colonne pour viser, puis touche-la encore pour jouer.';

describe('playing from the board (P1)', () => {
  it.each([0, 1])('plays in its column from a click on a cell of row %s', async (rowIndex) => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));

    getCell({ rowIndex, columnIndex: 2 }).click();
    await settle();

    expect(getSentColumns()).toEqual([3]);
  });

  it('plays from a click on the token of a cell', async () => {
    await loadPageWithGame(GAME_AFTER_RED_MOVE);
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_YELLOW_MOVE));

    getCell({ rowIndex: 1, columnIndex: 0 }).querySelector(SELECTORS.cellToken).click();
    await settle();

    expect(getSentColumns()).toEqual([1]);
  });

  it('does nothing from a cell of a full column, where its button explains why', async () => {
    await loadPageWithGame(GAME_WITH_FULL_COLUMN);

    getCell({ rowIndex: 1, columnIndex: 1 }).click();
    await settle();

    expect(getSentColumns()).toEqual([]);
    expect(getMessageText()).toBe('');

    getPickers()[1].click();
    expect(getMessageText())
      .toBe(getMoveRefusal({ game: GAME_WITH_FULL_COLUMN, columnIndex: 1 }));
  });

  it('does nothing from a cell once the game is over', async () => {
    await loadPageWithGame(WON_GAME);

    getCell({ rowIndex: 0, columnIndex: 2 }).click();
    await settle();

    expect(getSentColumns()).toEqual([]);
    expect(getMessageText()).toBe('');
  });

  it('does nothing from a click on the board beside the cells', async () => {
    await loadPageWithGame(NEW_GAME);

    document.querySelector(SELECTORS.board).click();
    document.querySelector(SELECTORS.board).firstElementChild.click();
    await settle();

    expect(getSentColumns()).toEqual([]);
  });

  it('aims at the column of the cell under the mouse, with a pointer as cursor', async () => {
    await loadPageWithGame(GAME_AFTER_RED_MOVE);
    const boardElem = document.querySelector(SELECTORS.board);

    sendPointerEvent({ type: 'pointermove', target: getCell({ rowIndex: 1, columnIndex: 0 }) });

    expect(getAimedColumns()).toEqual([0]);
    expect(document.querySelector(`.${AIM_CLASS_NAMES.landingCell}`).dataset)
      .toMatchObject({ row: '0', column: '0' });
    expect(boardElem.classList.contains(AIM_CLASS_NAMES.pointerBoard)).toBe(true);

    sendPointerEvent({ type: 'pointerleave', target: document.querySelector(SELECTORS.playArea) });

    expect(getAimedColumns()).toEqual([]);
    expect(boardElem.classList.contains(AIM_CLASS_NAMES.pointerBoard)).toBe(false);
  });

  it('shows no aim and no pointer over a full column or once the game is over', async () => {
    await loadPageWithGame(GAME_WITH_FULL_COLUMN);
    const boardElem = document.querySelector(SELECTORS.board);

    sendPointerEvent({ type: 'pointerover', target: getCell({ rowIndex: 0, columnIndex: 1 }) });
    expect(getAimedColumns()).toEqual([]);
    expect(boardElem.classList.contains(AIM_CLASS_NAMES.pointerBoard)).toBe(false);

    await loadPageWithGame(WON_GAME);
    sendPointerEvent({ type: 'pointerover', target: getCell({ rowIndex: 0, columnIndex: 2 }) });
    expect(getAimedColumns()).toEqual([]);
    expect(document.querySelector(SELECTORS.board).classList
      .contains(AIM_CLASS_NAMES.pointerBoard)).toBe(false);
  });

  it('gives the cells no focus: the buttons stay the only stops of the keyboard', async () => {
    await loadPageWithGame(NEW_GAME);

    const focusableCells = document.querySelectorAll(`${SELECTORS.board} [tabindex]`);

    expect(focusableCells).toHaveLength(0);
  });
});

describe('playing on a touch screen (R2)', () => {
  it('says how to play before any tap', async () => {
    await loadPageWithGame(NEW_GAME);

    expect(getText(SELECTORS.touchHint)).toBe(TOUCH_HINT);
  });

  it('aims with a first tap on a cell, and plays with a second tap in its column', async () => {
    await loadPageWithGame(NEW_GAME);

    tap(getCell({ rowIndex: 0, columnIndex: 2 }));
    await settle();

    expect(getSentColumns()).toEqual([]);
    expect(getAimedColumns()).toEqual([2]);
    expect(getText(SELECTORS.touchHint)).toBe('Touche encore la colonne 3 pour lâcher ton jeton.');

    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));
    tap(getPickers()[2]);
    await settle();

    expect(getSentColumns()).toEqual([3]);
    expect(getText(SELECTORS.touchHint)).toBe(TOUCH_HINT);
  });

  it('moves the aim to another column tapped', async () => {
    await loadPageWithGame(NEW_GAME);

    tap(getPickers()[0]);
    tap(getCell({ rowIndex: 1, columnIndex: 1 }));
    await settle();

    expect(getSentColumns()).toEqual([]);
    expect(getAimedColumns()).toEqual([1]);
    expect(getText(SELECTORS.touchHint)).toBe('Touche encore la colonne 2 pour lâcher ton jeton.');
  });

  it('aims at nothing from a tap on a full column, or once the game is over', async () => {
    await loadPageWithGame(GAME_WITH_FULL_COLUMN);

    tap(getCell({ rowIndex: 0, columnIndex: 1 }));
    expect(getAimedColumns()).toEqual([]);
    expect(getText(SELECTORS.touchHint)).toBe(TOUCH_HINT);

    await loadPageWithGame(WON_GAME);
    tap(getCell({ rowIndex: 0, columnIndex: 2 }));
    expect(getAimedColumns()).toEqual([]);
  });

  it('forgets the column aimed at in a new game', async () => {
    await loadPageWithGame(NEW_GAME);
    tap(getPickers()[1]);
    fetchGame.mockResolvedValueOnce(gameResponse(NEW_GAME));

    clickNewGame();
    await settle();

    expect(getAimedColumns()).toEqual([]);
    expect(getText(SELECTORS.touchHint)).toBe(TOUCH_HINT);
  });

  it('plays at once from a click of the mouse', async () => {
    await loadPageWithGame(NEW_GAME);
    fetchGame.mockResolvedValueOnce(gameResponse(GAME_AFTER_RED_MOVE));

    sendPointerEvent({ type: 'pointerdown', target: getCell({ rowIndex: 1, columnIndex: 0 }) });
    getCell({ rowIndex: 1, columnIndex: 0 }).click();
    await settle();

    expect(getSentColumns()).toEqual([1]);
  });
});
