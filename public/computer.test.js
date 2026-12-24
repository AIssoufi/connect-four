// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import pageHtml from './computer.html?raw';
import {
  COMPUTER_LEVELS, COMPUTER_MOVE_DELAY_MS, COMPUTER_SELECTORS, COMPUTER_STORAGE_KEYS,
} from './computer-constants.js';
import {
  GAME_ROUTE, LAST_MOVE_CELL_CLASS_NAME, PLAYER_CARD_CLASS_NAMES, SELECTORS,
} from './constants.js';
import { getPlayRoute, getStatusRoute } from './api.js';
import { goTo, reloadPage } from './navigation.js';
import { STORAGE_KEYS } from './online-constants.js';
import { FakeWorker } from './test-utils/fake-worker.js';
import hidePage from './test-utils/hide-page.js';
import showPage from './test-utils/show-page.js';

vi.mock('./navigation.js', () => ({ goTo: vi.fn(), reloadPage: vi.fn() }));

/** The id of the games of these tests. */
const GAME_ID = 'abc';

/** The fake `fetch` of the page, which answers what each test sets. */
const fetchGame = vi.fn();

/**
 * Builds a game status of the API from the columns played, red first.
 * @param {string} columns - The columns played, from 0, such as `'33'`.
 * @param {object} [changes] - The fields to change, such as the state of a game over.
 * @returns {object} The game status, board top row first.
 */
const gameAfter = (columns, changes = {}) => {
  const board = Array.from({ length: 6 }, () => Array(7).fill(0));
  const players = [...columns].map((column, index) => (index % 2 === 0 ? 'red' : 'yellow'));
  [...columns].forEach((column, index) => {
    const rowIndex = board.findLastIndex((row) => row[Number(column)] === 0);
    board[rowIndex][Number(column)] = players[index];
  });
  return {
    id: GAME_ID,
    players: ['red', 'yellow'],
    lastPlayerWhoPlayed: players.at(-1) ?? 'nobody',
    winner: 'no winner',
    state: 'playing',
    board,
    winningCells: [],
    ...changes,
  };
};

/** Red's four tokens in the first column, which win, top row first. */
const RED_COLUMN_WIN = {
  state: 'won',
  winner: 'red',
  winningCells: [2, 3, 4, 5].map((row) => ({ row, column: 0 })),
};

/** The same win for yellow, in the second column. */
const YELLOW_COLUMN_WIN = {
  state: 'won',
  winner: 'yellow',
  winningCells: [2, 3, 4, 5].map((row) => ({ row, column: 1 })),
};

/**
 * Builds the response of the API that returns a game status.
 * @param {object} game - The game status.
 * @returns {Pick<Response, 'ok' | 'json'>} The successful response.
 */
const gameResponse = (game) => ({ ok: true, json: async () => game });

/**
 * @param {[string, RequestInit]} call - The route and the options of a call of the fake `fetch`.
 * @returns {object|undefined} The body of the move that it sent, parsed.
 */
const getBody = ([, init]) => (init?.body ? JSON.parse(init.body) : undefined);

/** @returns {Array<object|undefined>} The moves sent to the API, in order. */
const getSentMoves = () => fetchGame.mock.calls
  .filter(([route]) => route === getPlayRoute(GAME_ID))
  .map(getBody);

/** @returns {number} The number of games that the page started. */
const countStarts = () => fetchGame.mock.calls.filter(([route]) => route === GAME_ROUTE).length;

/** The listeners that the page of a test added to the document and to the window. */
const pageListeners = [];

/** Lets the answers of the fake API and the promises of the page run, without moving the clock. */
const settle = () => vi.advanceTimersByTimeAsync(0);

/**
 * Puts the elements of `computer.html` in the document, without its script, opens its address,
 * then loads `computer.js` as a new module and runs what it does once the page is loaded, as the
 * tests of `main.js` do.
 * @param {object} params
 * @param {string} params.search - The query of the address, such as `?level=moyen&first=me`.
 * @param {object} [params.game] - The game that the API starts or reads; none when the test sets
 *   the answers itself.
 * @param {string} [params.visitType] - How the browser opened the page, by a link by default.
 * @param {string} [params.hash] - The address from its `#`, empty by default.
 */
const loadPage = async ({
  search, game, visitType = 'navigate', hash = '',
}) => {
  const page = new DOMParser().parseFromString(pageHtml, 'text/html');
  page.querySelectorAll('script').forEach((scriptElem) => scriptElem.remove());
  document.body.innerHTML = page.body.innerHTML;
  window.history.replaceState(null, '', `/computer${search}${hash}`);
  if (game) fetchGame.mockResolvedValueOnce(gameResponse(game));
  window.performance.getEntriesByType = () => [{ type: visitType }];

  const addDocumentListener = vi.spyOn(document, 'addEventListener');
  const addWindowListener = vi.spyOn(window, 'addEventListener');
  vi.resetModules();
  await import('./computer.js');
  const [, onPageLoaded] = addDocumentListener.mock.calls
    .find(([type]) => type === 'DOMContentLoaded');
  addDocumentListener.mockClear();
  onPageLoaded();
  pageListeners.push(
    ...addDocumentListener.mock.calls.map((call) => [document, ...call]),
    ...addWindowListener.mock.calls.map((call) => [window, ...call]),
  );
  addDocumentListener.mockRestore();
  addWindowListener.mockRestore();
  await settle();
};

/**
 * Reads the text of an element of the page.
 * @param {string} selector - The selector of the element.
 * @returns {string} Its text.
 */
const getText = (selector) => document.querySelector(selector).textContent;

/**
 * @param {number} columnIndex - A column, from 0.
 * @returns {HTMLButtonElement} Its button in the control panel.
 */
const getPicker = (columnIndex) => document.querySelector(
  `${SELECTORS.controlPanel} [data-column="${columnIndex}"]`,
);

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
 * Plays a column as the player, with a click, then lets the answer of the API arrive.
 * @param {object} params
 * @param {number} params.columnIndex - The column, from 0.
 * @param {object} params.game - The game that the API returns.
 */
const playColumn = async ({ columnIndex, game }) => {
  fetchGame.mockResolvedValueOnce(gameResponse(game));
  getPicker(columnIndex).click();
  await settle();
};

/**
 * Lets the computer answer with a column, then lets its pause pass and the answer of the API to
 * its move arrive.
 * @param {object} params
 * @param {number} params.columnIndex - The column of the search, from 0.
 * @param {object} params.game - The game that the API returns to the move of the computer.
 */
const letComputerPlay = async ({ columnIndex, game }) => {
  fetchGame.mockResolvedValueOnce(gameResponse(game));
  FakeWorker.last.answer(columnIndex);
  await vi.advanceTimersByTimeAsync(COMPUTER_MOVE_DELAY_MS);
};

/** @returns {Element[]} The cells that the board outlines as the last move. */
const getOutlinedCells = () => [...document.querySelectorAll(`.${LAST_MOVE_CELL_CLASS_NAME}`)];

/**
 * @param {string} player - A color.
 * @returns {Element} The card of that color.
 */
const getCard = (player) => document.querySelector(`${SELECTORS.playerCard}[data-player="${player}"]`);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', fetchGame);
  vi.stubGlobal('Worker', FakeWorker);
  vi.mocked(goTo).mockReset();
  vi.mocked(reloadPage).mockReset();
  FakeWorker.reset();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  fetchGame.mockReset();
  vi.unstubAllGlobals();
  pageListeners.splice(0).forEach(([target, type, listener, options]) => {
    target.removeEventListener(type, listener, options);
  });
});

describe('loading the page', () => {
  it('starts a game where the player plays red, at the level of the address', async () => {
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('') });

    expect(fetchGame).toHaveBeenCalledExactlyOnceWith(GAME_ROUTE, expect.objectContaining({ method: 'POST' }));
    expect(getText(SELECTORS.moveNumber)).toBe('Coup n°\u00a01 · Niveau moyen');
    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
    expect(getPicker(3).getAttribute('aria-disabled')).toBe('false');
    expect(getCard('red').getAttribute('aria-label')).toBe('Toi, rouge, à ton tour');
    expect(getCard('yellow').getAttribute('aria-label')).toBe('Ordinateur, jaune, niveau moyen');
    expect(getCard('yellow').classList.contains(PLAYER_CARD_CLASS_NAMES.computer)).toBe(true);
    expect(getCard('red').classList.contains(PLAYER_CARD_CLASS_NAMES.computer)).toBe(false);
    expect(document.querySelector(COMPUTER_SELECTORS.thinkingDots).hidden).toBe(true);
    expect(document.querySelector(COMPUTER_SELECTORS.scorePill).hidden).toBe(true);
    expect(FakeWorker.instances).toHaveLength(0);
  });

  it('names the card of the player by their color, else by the nickname of the device (M3)', async () => {
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('') });

    expect(getCard('red').querySelector('.player-name').textContent).toBe('Rouge');
    expect(getCard('red').querySelector('.player-tokens').textContent).toBe('Toi · 21 jetons');
    expect(getCard('red').querySelector('.player-chip-line').textContent).toBe('Toi · 21 jetons');

    localStorage.setItem('connect-four:nickname', 'Issoufi');
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('') });

    expect(getCard('red').querySelector('.player-name').textContent).toBe('Issoufi');
    expect(getCard('yellow').querySelector('.player-name').textContent).toBe('Ordinateur');
  });

  it('keeps the setup for the next time and writes it in the address', async () => {
    await loadPage({ search: '?level=difficile&first=random', game: gameAfter('') });

    expect(JSON.parse(localStorage.getItem(COMPUTER_STORAGE_KEYS.settings)))
      .toEqual({ level: 'hard', first: 'random' });
    expect(window.location.pathname + window.location.search)
      .toBe('/computer?level=difficile&first=random');
  });

  it.each([
    ['Back', 'back_forward'],
    ['a reload', 'reload'],
  ])('plays the setup of the address after %s, without keeping it again', async (name, visitType) => {
    const search = '?level=difficile&first=random';
    await loadPage({ search, game: gameAfter(''), visitType });

    expect(localStorage.getItem(COMPUTER_STORAGE_KEYS.settings)).toBeNull();
    expect(window.location.search).toBe(search);
  });

  it('takes the last setup, else « Moyen » and « Moi », for an address without one', async () => {
    await loadPage({ search: '', game: gameAfter('') });

    expect(window.location.search).toBe('?level=moyen&first=me');

    localStorage.setItem(COMPUTER_STORAGE_KEYS.settings, JSON.stringify({ level: 'easy', first: 'me' }));
    await loadPage({ search: '?level=expert', game: gameAfter('') });

    expect(window.location.search).toBe('?level=facile&first=me');
  });
});

describe('coming back to the page', () => {
  /** The page that the player comes back to with Back, where they play yellow. */
  const RETURN = {
    search: '?level=difficile&first=random',
    hash: '#game=abc&you=yellow',
    visitType: 'back_forward',
  };

  /** What the API answers for a game that it deleted. */
  const DELETED_ANSWER = {
    ok: false, status: 404, json: async () => ({ code: 'game_not_found', message: 'Gone.' }),
  };

  /** @returns {string[]} The routes that the page asked for, in order. */
  const getRoutes = () => fetchGame.mock.calls.map(([route]) => route);

  it('shows the game of the address again, with the color of the player and their turn', async () => {
    await loadPage({ ...RETURN, game: gameAfter('3') });

    expect(getRoutes()).toEqual([getStatusRoute('abc')]);
    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
    expect(getCard('yellow').getAttribute('aria-label')).toBe('Toi, jaune, à ton tour');
    expect(getCard('red').classList.contains(PLAYER_CARD_CLASS_NAMES.computer)).toBe(true);
    expect(getCell({ rowIndex: 5, columnIndex: 3 }).className).toContain('red-token');
    expect(window.location.search + window.location.hash)
      .toBe('?level=difficile&first=random#game=abc&you=yellow');
    expect(FakeWorker.instances).toHaveLength(0);
  });

  it('lets the computer play when it is its turn', async () => {
    await loadPage({ ...RETURN, game: gameAfter('34') });
    await letComputerPlay({ columnIndex: 3, game: gameAfter('343') });

    expect(getRoutes()).toEqual([getStatusRoute('abc'), getPlayRoute('abc')]);
    expect(JSON.parse(fetchGame.mock.lastCall[1].body)).toEqual({ playerId: 'red', column: 4 });
    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
  });

  it.each(['navigate', 'reload'])('starts a new game after %s, whatever the address', async (visitType) => {
    await loadPage({
      ...RETURN, search: '?level=moyen&first=me', visitType, game: gameAfter(''),
    });

    expect(getRoutes()).toEqual([GAME_ROUTE]);
    expect(window.location.hash).toBe('#game=abc&you=red');
  });

  it.each([
    '', '#game=abc', '#game=abc&you=blue', '#game=abc&you=toString', '#you=red', '#game=%&you=red',
  ])('starts a new game for the address %j', async (hash) => {
    await loadPage({ ...RETURN, hash, game: gameAfter('') });

    expect(getRoutes()).toEqual([GAME_ROUTE]);
  });

  it.each([
    ['over', gameResponse(gameAfter('0101015', { ...RED_COLUMN_WIN }))],
    ['deleted', DELETED_ANSWER],
  ])('starts a new game in place of a game %s, and counts nothing', async (name, answer) => {
    fetchGame.mockResolvedValueOnce(answer)
      .mockResolvedValueOnce(gameResponse({ ...gameAfter(''), id: 'def' }));
    await loadPage({ ...RETURN, search: '?level=moyen&first=me' });

    expect(getRoutes()).toEqual([getStatusRoute('abc'), GAME_ROUTE]);
    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
    expect(sessionStorage.getItem(COMPUTER_STORAGE_KEYS.score)).toBeNull();
    expect(window.location.hash).toBe('#game=def&you=red');
  });

  it('counts once the end of the game that the player came back to', async () => {
    await loadPage({ ...RETURN, hash: '#game=abc&you=red', game: gameAfter('010101') });
    await playColumn({ columnIndex: 0, game: gameAfter('0101010', RED_COLUMN_WIN) });

    expect(JSON.parse(sessionStorage.getItem(COMPUTER_STORAGE_KEYS.score)))
      .toEqual({ hard: { you: 1, computer: 0 } });
  });

  it('reads the same game with « Réessayer » when the server cannot be reached', async () => {
    fetchGame.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await loadPage(RETURN);
    expect(window.location.hash).toBe('#game=abc&you=yellow');

    fetchGame.mockResolvedValueOnce(gameResponse(gameAfter('3')));
    document.querySelector(`${SELECTORS.alert} ${SELECTORS.bannerAction}`).click();
    await settle();

    expect(getRoutes()).toEqual([getStatusRoute('abc'), getStatusRoute('abc')]);
    expect(getCard('yellow').getAttribute('aria-label')).toBe('Toi, jaune, à ton tour');
  });
});

describe('the turn of the computer', () => {
  it('thinks in the worker, with the board, its color and its level, when it starts', async () => {
    await loadPage({ search: '?level=difficile&first=computer', game: gameAfter('') });

    expect(getText(SELECTORS.status)).toBe('L’ordinateur réfléchit');
    expect(document.querySelector(COMPUTER_SELECTORS.thinkingDots).hidden).toBe(false);
    expect(document.body.hasAttribute('data-thinking')).toBe(true);
    expect(getPicker(3).getAttribute('aria-disabled')).toBe('true');
    expect(getCard('red').getAttribute('aria-label'))
      .toBe('Ordinateur, rouge, niveau difficile, réfléchit');
    expect(FakeWorker.last.url).toMatch(/\/computer-worker\.js$/);
    expect(FakeWorker.last.options).toEqual({ type: 'module' });
    expect(FakeWorker.last.messages).toEqual([{
      id: 1, board: gameAfter('').board, player: 'red', level: COMPUTER_LEVELS.hard,
    }]);
  });

  it('drops its token no sooner than 500 ms after the last token landed', async () => {
    await loadPage({ search: '?level=moyen&first=computer', game: gameAfter('') });
    fetchGame.mockResolvedValueOnce(gameResponse(gameAfter('3')));
    FakeWorker.last.answer(3);
    await vi.advanceTimersByTimeAsync(COMPUTER_MOVE_DELAY_MS - 1);

    expect(getSentMoves()).toEqual([]);

    await vi.advanceTimersByTimeAsync(1);
    expect(getSentMoves()).toEqual([{ playerId: 'red', column: 4 }]);
  });

  it('waits for a search longer than the pause', async () => {
    await loadPage({ search: '?level=moyen&first=computer', game: gameAfter('') });
    await vi.advanceTimersByTimeAsync(COMPUTER_MOVE_DELAY_MS * 3);

    expect(getSentMoves()).toEqual([]);

    await letComputerPlay({ columnIndex: 2, game: gameAfter('2') });
    expect(getSentMoves()).toEqual([{ playerId: 'red', column: 3 }]);
  });

  it('answers the move of the player, then outlines its token and says its column', async () => {
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('') });
    await playColumn({ columnIndex: 3, game: gameAfter('3') });

    expect(getSentMoves()).toEqual([{ playerId: 'red', column: 4 }]);
    expect(getText(SELECTORS.status)).toBe('L’ordinateur réfléchit');
    expect(FakeWorker.last.messages.at(-1)).toMatchObject({ board: gameAfter('3').board, player: 'yellow' });

    await letComputerPlay({ columnIndex: 4, game: gameAfter('34') });

    expect(getSentMoves()).toEqual([
      { playerId: 'red', column: 4 },
      { playerId: 'yellow', column: 5 },
    ]);
    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
    expect(getText(COMPUTER_SELECTORS.lastMoveLine)).toBe('L’ordinateur a joué en colonne 5.');
    expect(getText(SELECTORS.lastMove)).toBe('L’ordinateur a joué en colonne 5, ligne 6.');
    expect(getOutlinedCells().map((cellElem) => [cellElem.dataset.row, cellElem.dataset.column]))
      .toEqual([['5', '4']]);
    expect(getPicker(0).getAttribute('aria-disabled')).toBe('false');
  });

  it('takes the outline and the line away once the player plays', async () => {
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('') });
    await playColumn({ columnIndex: 3, game: gameAfter('3') });
    await letComputerPlay({ columnIndex: 4, game: gameAfter('34') });
    await playColumn({ columnIndex: 0, game: gameAfter('340') });

    expect(getOutlinedCells()).toEqual([]);
    expect(getText(COMPUTER_SELECTORS.lastMoveLine)).toBe('');
    expect(getText(SELECTORS.lastMove)).toBe('Tu as joué en colonne 1, ligne 6.');
  });

  it('sends nothing for a click on its turn', async () => {
    await loadPage({ search: '?level=moyen&first=computer', game: gameAfter('') });
    getPicker(0).click();
    await settle();

    expect(getSentMoves()).toEqual([]);
  });

  it('plays the first free column from the center when the search gives none', async () => {
    await loadPage({ search: '?level=moyen&first=computer', game: gameAfter('') });
    await letComputerPlay({ columnIndex: null, game: gameAfter('3') });

    expect(getSentMoves()).toEqual([{ playerId: 'red', column: 4 }]);
  });

  it('searches in the page when the browser has no Web Worker', async () => {
    vi.stubGlobal('Worker', undefined);
    await loadPage({ search: '?level=facile&first=computer', game: gameAfter('') });
    fetchGame.mockResolvedValueOnce(gameResponse(gameAfter('3')));
    await vi.waitFor(() => expect(getSentMoves()).toHaveLength(1), { timeout: 3000 });

    expect(getSentMoves()[0]).toMatchObject({ playerId: 'red' });
  });
});

describe('a new game', () => {
  it('stops the search under way, whose late answer never plays', async () => {
    await loadPage({ search: '?level=moyen&first=computer', game: gameAfter('') });
    const searchingWorker = FakeWorker.last;
    fetchGame.mockResolvedValueOnce(gameResponse({ ...gameAfter(''), id: 'def' }));
    document.querySelector(SELECTORS.newGameButton).click();
    await settle();
    searchingWorker.answer(0);
    await vi.advanceTimersByTimeAsync(COMPUTER_MOVE_DELAY_MS);

    expect(searchingWorker.isTerminated).toBe(true);
    expect(countStarts()).toBe(2);
    expect(getSentMoves()).toEqual([]);
    expect(FakeWorker.last).not.toBe(searchingWorker);
    expect(FakeWorker.last.messages).toHaveLength(1);
  });

  it('keeps who starts: the computer starts again', async () => {
    await loadPage({ search: '?level=moyen&first=computer', game: gameAfter('') });
    fetchGame.mockResolvedValueOnce(gameResponse(gameAfter('')));
    document.querySelector(SELECTORS.newGameButton).click();
    await settle();

    expect(getText(SELECTORS.status)).toBe('L’ordinateur réfléchit');
    expect(FakeWorker.last.messages.at(-1)).toMatchObject({ player: 'red' });
  });

  it('stops the search when the page goes away', async () => {
    await loadPage({ search: '?level=moyen&first=computer', game: gameAfter('') });
    const searchingWorker = FakeWorker.last;
    window.dispatchEvent(new Event('pagehide'));
    await vi.advanceTimersByTimeAsync(COMPUTER_MOVE_DELAY_MS);

    expect(searchingWorker.isTerminated).toBe(true);
    expect(getSentMoves()).toEqual([]);
  });

  it('thinks again when the browser shows the page from its cache', async () => {
    await loadPage({ search: '?level=moyen&first=computer', game: gameAfter('') });
    hidePage();
    showPage();
    await letComputerPlay({ columnIndex: 3, game: gameAfter('3') });

    expect(getSentMoves()).toEqual([{ playerId: 'red', column: 4 }]);
    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('is loaded again, without a move, when Back shows it after an erasing', async () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Samira');
    await loadPage({ search: '?level=moyen&first=computer', game: gameAfter('') });
    hidePage();
    const searchCount = FakeWorker.instances.length;

    localStorage.clear();
    showPage();
    await settle();

    expect(reloadPage).toHaveBeenCalledOnce();
    expect(FakeWorker.instances).toHaveLength(searchCount);
    expect(getSentMoves()).toEqual([]);
  });

  it('keeps its board, its turn and its score when the seat of an online game is gone', async () => {
    const seatKey = `${STORAGE_KEYS.seatPrefix}K7M2QX`;
    const score = JSON.stringify({ medium: { you: 2, computer: 1 } });
    localStorage.setItem(seatKey, '{}');
    sessionStorage.setItem(COMPUTER_STORAGE_KEYS.score, score);
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('34') });
    hidePage();

    localStorage.removeItem(seatKey);
    showPage();
    await settle();

    expect(reloadPage).not.toHaveBeenCalled();
    expect(countStarts()).toBe(1);
    expect(getCell({ rowIndex: 5, columnIndex: 3 }).className).toContain('red-token');
    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
    expect(getText(COMPUTER_SELECTORS.scoreValue)).toBe('2\u00a0: 1');
  });

  it('shows the nickname and the score kept after an erasing, never the erased ones', async () => {
    const keepScore = (medium) => sessionStorage
      .setItem(COMPUTER_STORAGE_KEYS.score, JSON.stringify({ medium }));
    const keepNickname = (nickname) => localStorage.setItem(STORAGE_KEYS.nickname, nickname);
    keepNickname('Samira');
    keepScore({ you: 2, computer: 1 });
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('34') });
    expect(getCard('red').textContent).toContain('Samira');
    const settings = localStorage.getItem(COMPUTER_STORAGE_KEYS.settings);
    hidePage();

    localStorage.clear();
    localStorage.setItem(COMPUTER_STORAGE_KEYS.settings, settings);
    keepNickname('Karim');
    keepScore({ you: 0, computer: 1 });
    showPage();

    expect(document.body.innerHTML).not.toContain('Samira');
    expect(getCard('red').textContent).toContain('Karim');
    expect(getText(COMPUTER_SELECTORS.scoreValue)).toBe('0\u00a0: 1');
  });

  it('does not fail when Back shows it before its game came', async () => {
    fetchGame.mockReturnValueOnce(new Promise(() => {}));
    await loadPage({ search: '?level=moyen&first=me' });
    hidePage();
    localStorage.setItem(STORAGE_KEYS.nickname, 'Karim');

    expect(() => showPage()).not.toThrow();
  });

  it('is loaded again for the score alone, which the player erased', async () => {
    const score = { medium: { you: 2, computer: 1 } };
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('') });
    localStorage.clear();
    sessionStorage.setItem(COMPUTER_STORAGE_KEYS.score, JSON.stringify(score));
    hidePage();

    sessionStorage.clear();
    showPage();

    expect(reloadPage).toHaveBeenCalledOnce();
  });
});

describe('the end of a game', () => {
  it('offers « Rejouer » once the computer won (T6), and counts the score of the session', async () => {
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('010101') });
    await playColumn({ columnIndex: 5, game: gameAfter('0101015') });
    await letComputerPlay({ columnIndex: 1, game: gameAfter('01010151', YELLOW_COLUMN_WIN) });

    expect(getText(SELECTORS.status)).toBe('L’ordinateur a gagné');
    expect(getText(SELECTORS.moveNumber)).toBe('Partie terminée · Niveau moyen');
    expect(getText(SELECTORS.replayButton).trim()).toBe('Rejouer');
    expect(getOutlinedCells()).toEqual([]);
    expect(getText(COMPUTER_SELECTORS.lastMoveLine)).toBe('');
    const pillElem = document.querySelector(COMPUTER_SELECTORS.scorePill);
    expect(pillElem.hidden).toBe(false);
    expect(pillElem.getAttribute('aria-label')).toBe('Score de la session\u00a0: toi 0, ordinateur 1');
    expect(getText(COMPUTER_SELECTORS.scoreValue)).toBe('0\u00a0: 1');
    expect(document.querySelector(COMPUTER_SELECTORS.scoreYou).classList.contains('red-player')).toBe(true);
    expect(document.querySelector(COMPUTER_SELECTORS.scoreComputer).classList.contains('yellow-player'))
      .toBe(true);
    expect(JSON.parse(sessionStorage.getItem(COMPUTER_STORAGE_KEYS.score)))
      .toEqual({ medium: { you: 0, computer: 1 } });
  });

  it('offers to play again once the player won, and keeps the score in the next game', async () => {
    await loadPage({ search: '?level=facile&first=me', game: gameAfter('010101') });
    await playColumn({ columnIndex: 0, game: gameAfter('0101010', RED_COLUMN_WIN) });

    expect(getText(SELECTORS.status)).toBe('Tu as gagné');
    expect(getText(SELECTORS.replayButton).trim()).toBe('Rejouer');
    expect(getText(COMPUTER_SELECTORS.scoreValue)).toBe('1\u00a0: 0');

    fetchGame.mockResolvedValueOnce(gameResponse({ ...gameAfter(''), id: 'def' }));
    document.querySelector(SELECTORS.replayButton).click();
    await settle();

    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
    expect(document.querySelector(COMPUTER_SELECTORS.scorePill).hidden).toBe(false);
    expect(getText(COMPUTER_SELECTORS.scoreValue)).toBe('1\u00a0: 0');
  });

  it.each([
    ['won', gameAfter('0101010', RED_COLUMN_WIN)],
    ['draw', { ...gameAfter('01'), state: 'draw' }],
  ])('starts a new game from the header once the game is %s', async (state, endedGame) => {
    await loadPage({ search: '?level=moyen&first=me', game: endedGame });
    expect(document.body.dataset.state).toBe(state);
    const startCount = countStarts();
    fetchGame.mockResolvedValueOnce(gameResponse({ ...gameAfter(''), id: 'def' }));
    document.querySelector(SELECTORS.newGameButton).click();
    await settle();

    expect(countStarts()).toBe(startCount + 1);
    expect(document.body.dataset.state).toBe('playing');
    expect(getText(SELECTORS.status)).toBe('À toi de jouer');
  });

  it('counts a game once, and a draw for nobody', async () => {
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('010101') });
    await playColumn({ columnIndex: 0, game: gameAfter('0101010', RED_COLUMN_WIN) });
    fetchGame.mockResolvedValueOnce(gameResponse(gameAfter('0101010', RED_COLUMN_WIN)));
    document.querySelector(SELECTORS.replayButton).click();
    await settle();

    expect(JSON.parse(sessionStorage.getItem(COMPUTER_STORAGE_KEYS.score)))
      .toEqual({ medium: { you: 1, computer: 0 } });

    fetchGame.mockResolvedValueOnce(gameResponse({ ...gameAfter('01'), id: 'draw', state: 'draw' }));
    document.querySelector(SELECTORS.replayButton).click();
    await settle();

    expect(getText(SELECTORS.status)).toBe('Match nul');
    expect(JSON.parse(sessionStorage.getItem(COMPUTER_STORAGE_KEYS.score)))
      .toEqual({ medium: { you: 1, computer: 0 } });
  });
});

describe('the nickname of the player', () => {
  /** Starts another game with « Changer de niveau », then « Lancer la partie ». */
  const changeLevel = () => {
    document.querySelector(COMPUTER_SELECTORS.setupOpener).click();
    document.querySelector('.setup-dialog [type="submit"]').click();
  };

  it.each([
    ['the one that another tab kept since', 'Karim', 'Karim'],
    ['none after an erasing', null, null],
  ])('is not kept again by « Changer de niveau », which leaves %s', async (_case, keptSince, expected) => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Samira');
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('') });
    localStorage.clear();
    if (keptSince) localStorage.setItem(STORAGE_KEYS.nickname, keptSince);

    changeLevel();

    expect(getCard('red').textContent).toContain('Samira');
    expect(goTo).toHaveBeenCalledExactlyOnceWith('/computer?level=moyen&first=me');
    expect(localStorage.getItem(STORAGE_KEYS.nickname)).toBe(expected);
  });

  it('never leaves the device: no request holds it', async () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Samira');
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('') });
    await playColumn({ columnIndex: 3, game: gameAfter('3') });
    await letComputerPlay({ columnIndex: 3, game: gameAfter('33') });

    expect(getCard('red').textContent).toContain('Samira');
    expect(getSentMoves()).toHaveLength(2);
    expect(JSON.stringify(fetchGame.mock.calls)).not.toContain('Samira');
  });
});

describe('a touch screen', () => {
  /**
   * Taps a column with a finger, as a touch screen sends it: a press, then a click.
   * @param {number} columnIndex - The column, from 0.
   */
  const tap = (columnIndex) => {
    const pickerElem = getPicker(columnIndex);
    const pressEvent = new Event('pointerdown', { bubbles: true });
    Object.defineProperty(pressEvent, 'pointerType', { value: 'touch' });
    pickerElem.dispatchEvent(pressEvent);
    pickerElem.click();
  };

  it('aims at a column with a first tap, and plays it with a second one', async () => {
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('') });

    expect(getText(SELECTORS.touchHint))
      .toBe('Touche une colonne pour viser, puis touche-la encore pour jouer.');

    tap(2);
    await settle();

    expect(getSentMoves()).toEqual([]);
    expect(getText(SELECTORS.touchHint)).toBe('Touche encore la colonne 3 pour lâcher ton jeton.');

    fetchGame.mockResolvedValueOnce(gameResponse(gameAfter('2')));
    tap(2);
    await settle();

    expect(getSentMoves()).toEqual([{ playerId: 'red', column: 3 }]);
    expect(getText(SELECTORS.touchHint))
      .toBe('Touche une colonne pour viser, puis touche-la encore pour jouer.');
  });

  it('aims at another column with a tap on it', async () => {
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('') });
    tap(2);
    tap(5);
    await settle();

    expect(getSentMoves()).toEqual([]);
    expect(getText(SELECTORS.touchHint)).toBe('Touche encore la colonne 6 pour lâcher ton jeton.');
  });

  it('aims with a first tap on a cell of the board, and plays with a second one (R2)', async () => {
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('') });
    const cellElem = getCell({ rowIndex: 0, columnIndex: 4 });
    const pressEvent = new Event('pointerdown', { bubbles: true });
    Object.defineProperty(pressEvent, 'pointerType', { value: 'touch' });
    cellElem.dispatchEvent(pressEvent);
    cellElem.click();
    await settle();

    expect(getSentMoves()).toEqual([]);
    expect(getText(SELECTORS.touchHint)).toBe('Touche encore la colonne 5 pour lâcher ton jeton.');

    fetchGame.mockResolvedValueOnce(gameResponse(gameAfter('4')));
    tap(4);
    await settle();

    expect(getSentMoves()).toEqual([{ playerId: 'red', column: 5 }]);
  });
});

describe('playing from the board (P1)', () => {
  it('plays the column of a cell clicked on the turn of the player', async () => {
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('') });
    fetchGame.mockResolvedValueOnce(gameResponse(gameAfter('3')));

    getCell({ rowIndex: 2, columnIndex: 3 }).click();
    await settle();

    expect(getSentMoves()).toEqual([{ playerId: 'red', column: 4 }]);
  });

  it('does nothing from a cell while the computer thinks, and no aim shows', async () => {
    await loadPage({ search: '?level=moyen&first=computer', game: gameAfter('') });
    const cellElem = getCell({ rowIndex: 5, columnIndex: 1 });

    const moveEvent = new Event('pointermove', { bubbles: true });
    Object.defineProperty(moveEvent, 'pointerType', { value: 'mouse' });
    cellElem.dispatchEvent(moveEvent);
    cellElem.click();
    await settle();

    expect(getSentMoves()).toEqual([]);
    expect(document.querySelector(SELECTORS.board).classList.contains('has-aim')).toBe(false);
    expect(document.querySelector(SELECTORS.board).classList.contains('is-pointer-aim'))
      .toBe(false);
    expect(document.querySelector(`${SELECTORS.message} ${SELECTORS.bannerText}`)).toBeNull();
  });

  it('does nothing from a cell of a full column, and from a cell once the game is over', async () => {
    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('000000') });

    getCell({ rowIndex: 3, columnIndex: 0 }).click();
    await settle();
    expect(getSentMoves()).toEqual([]);
    expect(document.querySelector(`${SELECTORS.message} ${SELECTORS.bannerText}`)).toBeNull();

    await loadPage({ search: '?level=moyen&first=me', game: gameAfter('0101010', RED_COLUMN_WIN) });
    getCell({ rowIndex: 0, columnIndex: 5 }).click();
    await settle();
    expect(getSentMoves()).toEqual([]);
    expect(document.querySelector(`${SELECTORS.message} ${SELECTORS.bannerText}`)).toBeNull();
  });
});
