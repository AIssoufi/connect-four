import {
  COMPUTER_MOVE_DELAY_MS, COMPUTER_SELECTORS, COMPUTER_SIDES,
  THINKING_ATTRIBUTE,
} from './computer-constants.js';
import { createComputerPlayer } from './computer-player.js';
import {
  drawColors, getComputerUrl, getSideColors, readScore, recordWin, resolveSettings, storeSettings,
} from './computer-settings.js';
import { startComputerSetup } from './computer-setup.js';
import {
  describeComputerGameMove, getComputerCardTexts, getComputerEyebrow, getComputerMoveText,
  getComputerScoreTexts, getComputerStatusText,
} from './computer-texts.js';
import { getDropDurationMs } from './computer-timing.js';
import {
  GAME_ROUTE, GAME_STATES, MESSAGE_ACTIONS, MESSAGE_TONES, SELECTORS, TOUCH_POINTER_TYPE,
} from './constants.js';
import {
  getAimedColumnIndex, hasPointerAim, isOnColumnButton, onAimFocusIn, onAimFocusOut,
  onAimPointerLeave, onAimPointerMove, readPointerColumnIndex,
} from './aim.js';
import {
  getPlayRoute, getStatusRoute, requestGame, shouldReadStatusAfterMove,
} from './api.js';
import { renderMessage } from './banner.js';
import {
  renderAim, renderBoard, renderControlPanel, renderLastMoveOutline,
} from './board.js';
import { setPlayerClass, setText } from './dom.js';
import { watchErasing, watchKeptValue } from './erasing-watch.js';
import {
  forgetGameInAddress, isGameGone, keepGameInAddress, readGameToResume,
} from './game-address.js';
import { startHeader } from './header.js';
import { onControlPanelFocusIn, onControlPanelKeyDown, onDocumentKeyDown } from './keyboard.js';
import { renderCardsFromTexts } from './players.js';
import { readNickname } from './seat-store.js';
import { renderStatus } from './status.js';
import { getMoveRefusal, getTouchHint } from './texts.js';
import {
  findLastMoveCell, getBoardKey, getDroppedCell, getNextPlayer, getPositionNumber, isColumnFull,
  isGameOver,
} from './utils.js';
import { isNewVisit } from './visit.js';
import { getWinningCells } from './winning-cells.js';

/** The order in which the page picks a column when the search gives none: the center first. */
const FALLBACK_COLUMN_ORDER = [3, 2, 4, 1, 5, 0, 6];

/** The setup of the page: the id of the level and who starts. */
let settings;

/** The color of each side of the game shown, `you` and `computer`. */
let colors;

/** The game status shown on the page, `undefined` until a game starts. */
let currentGame;

/**
 * The controller of the request that waits for its answer, `null` while none waits: the page
 * plays one move at a time, and a new game cancels the request that waits.
 */
let pendingRequest = null;

/** The request sent last, which « Réessayer » sends again. */
let lastRequest = null;

/** The player of the computer, which searches its moves in a Web Worker. */
let computerPlayer;

/**
 * The turn of the computer under way, `null` while it does not think: a new object for each
 * position, so that an answer that comes after a new game never plays.
 */
let computerTurn = null;

/** The cell of the computer's last token, which the board outlines on the turn of the player. */
let computerMoveCell = null;

/** The id of the game whose result the score of the session counts, so that it counts once. */
let countedGameId = null;

/** The column that a first tap on a touch screen aimed at, `null` for none. */
let touchAimIndex = null;

/** What pressed a column last: a finger aims first, and plays with a second tap. */
let lastPointerType = '';

/**
 * @param {object} [game] - A game status.
 * @returns {boolean} Whether the game is played and the player plays next.
 */
const isYourTurn = (game) => game?.state === GAME_STATES.playing
  && getNextPlayer(game) === colors.you;

/**
 * @param {object} [game] - A game status.
 * @returns {boolean} Whether the game is played and the computer plays next.
 */
const isComputerTurn = (game) => game?.state === GAME_STATES.playing
  && getNextPlayer(game) === colors.computer;

/**
 * Waits for a time.
 * @param {number} delayMs - The time in milliseconds.
 * @returns {Promise<void>} Settles once the time has passed.
 */
const wait = (delayMs) => new Promise((resolve) => {
  setTimeout(resolve, delayMs);
});

/** Shows where the next token goes, on the turn of the player only. */
const showAim = () => {
  const isTurn = isYourTurn(currentGame);
  const columnIndex = isTurn ? getAimedColumnIndex() ?? touchAimIndex : null;
  renderAim({ game: currentGame, columnIndex, isPointerAim: isTurn && hasPointerAim() });
};

/** Shows the hint of a touch screen: tap a column, then tap it again to play it. */
const showTouchHint = () => {
  const touchAimShown = isYourTurn(currentGame) ? touchAimIndex : null;
  setText({ selector: SELECTORS.touchHint, text: getTouchHint(touchAimShown) });
};

/** Shows the score of the session at the level, once a game of the session is over. */
const showScore = () => {
  const pillElem = document.querySelector(COMPUTER_SELECTORS.scorePill);
  if (!pillElem) return;

  const score = readScore({ level: settings.level });
  const hasScore = score.you + score.computer > 0;
  pillElem.hidden = !hasScore && !isGameOver(currentGame);
  if (pillElem.hidden) return;

  const texts = getComputerScoreTexts({ score, colors });
  pillElem.setAttribute('aria-label', texts.label);
  setText({ selector: COMPUTER_SELECTORS.scoreValue, text: texts.value });
  [
    [COMPUTER_SELECTORS.scoreYou, COMPUTER_SELECTORS.scoreYouName, texts.you],
    [COMPUTER_SELECTORS.scoreComputer, COMPUTER_SELECTORS.scoreComputerName, texts.computer],
  ].forEach(([selector, nameSelector, side]) => {
    setPlayerClass({ elem: document.querySelector(selector), seat: side.seat });
    setText({ selector: nameSelector, text: side.name });
  });
};

/** Shows whether the computer thinks: the dots of the title, and an attribute of the body. */
const showThinking = () => {
  const isThinking = isComputerTurn(currentGame);
  document.body.toggleAttribute(THINKING_ATTRIBUTE, isThinking);
  const dotsElem = document.querySelector(COMPUTER_SELECTORS.thinkingDots);
  if (dotsElem) dotsElem.hidden = !isThinking;
};

/**
 * Counts the result of a game over in the score of the session, once per game.
 * @param {object} game - The game status that the API returned.
 */
const countResult = (game) => {
  const isNewResult = isGameOver(game) && game.id !== countedGameId;
  if (!isNewResult) return;

  countedGameId = game.id;
  if (game.state !== GAME_STATES.won) return;

  const winner = game.winner === colors.you ? COMPUTER_SIDES.you : COMPUTER_SIDES.computer;
  recordWin({ level: settings.level, winner });
};

/**
 * Picks a free column when the search gives none, which never happens on a board of the API.
 * @param {Array<Array<string|number>>} board - The board, top row first.
 * @returns {number} The first free column from the center.
 */
const getFallbackColumn = (board) => FALLBACK_COLUMN_ORDER
  .find((columnIndex) => !isColumnFull({ board, columnIndex })) ?? FALLBACK_COLUMN_ORDER[0];

/* eslint-disable no-use-before-define -- a move of the computer answers the game it updates */

/**
 * Lets the computer play in a game where it plays next: it searches its column in the Web Worker
 * and drops its token no sooner than 500 ms after the token played last has landed, then sends
 * its move through the API, as the second player of a local game. A new game, or a later
 * position, drops the move under way.
 * @param {object} params
 * @param {object} params.game - The game status, on the turn of the computer.
 * @param {{ rowIndex: number } | null} params.droppedCell - The cell of the token played last,
 *   which the page lets fall, or `null` for none.
 */
const playComputerMove = async ({ game, droppedCell }) => {
  const boardKey = getBoardKey(game.board);
  const isSameTurn = computerTurn?.gameId === game.id && computerTurn.boardKey === boardKey;
  if (isSameTurn) return;

  const turn = { gameId: game.id, boardKey };
  computerTurn = turn;
  const landingMs = droppedCell ? getDropDurationMs({ rowIndex: droppedCell.rowIndex }) : 0;
  const [column] = await Promise.all([
    computerPlayer.chooseColumn({
      board: game.board, player: colors.computer, level: settings.level,
    }),
    wait(landingMs + COMPUTER_MOVE_DELAY_MS),
  ]);
  if (computerTurn !== turn) return;

  computerTurn = null;
  const playedColumn = Number.isInteger(column) ? column : getFallbackColumn(game.board);
  sendGameRequest({
    route: getPlayRoute(game.id),
    movedGame: game,
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: colors.computer,
        column: getPositionNumber(playedColumn),
      }),
    },
  });
};

/**
 * Shows the cards of the two sides, with the nickname that the browser keeps.
 * @param {object} game - The game status that the API returned.
 */
const showCards = (game) => {
  renderCardsFromTexts({
    game,
    getTexts: getComputerCardTexts({
      you: colors.you, level: settings.level, yourName: readNickname(),
    }),
  });
};

/**
 * Shows a game status: the board with the outline of the computer's last token, the column
 * pickers of the player, the status, the cards, the score, and the buttons of the end. On the
 * turn of the computer, it lets the computer play.
 * @param {object} game - The game status that the API returned.
 */
const updateGame = (game) => {
  const previousGame = currentGame;
  const droppedCell = previousGame?.id === game.id
    ? getDroppedCell({ previousBoard: previousGame.board, board: game.board })
    : null;
  computerMoveCell = findLastMoveCell({
    previousGame, game, seat: colors.computer, previousCell: computerMoveCell,
  });
  currentGame = game;
  if (!isYourTurn(game)) touchAimIndex = null;

  renderBoard({ board: game.board, winningCells: getWinningCells(game) });
  renderLastMoveOutline(computerMoveCell);
  renderControlPanel({ game, seat: colors.you });
  renderStatus({
    game,
    statusText: getComputerStatusText({ game, you: colors.you }),
    moveNumberText: getComputerEyebrow({ game, level: settings.level }),
    describeMove: describeComputerGameMove(colors.you),
  });
  setText({
    selector: COMPUTER_SELECTORS.lastMoveLine,
    text: getComputerMoveText(computerMoveCell?.columnIndex ?? null),
  });
  showCards(game);
  countResult(game);
  showScore();
  showThinking();
  showAim();
  showTouchHint();
  if (isComputerTurn(game)) playComputerMove({ game, droppedCell });
};

/**
 * Reads the game again when the answer to a move may leave the page behind the server, so that
 * the page shows the board and the turn of the server rather than ask for a reload. When the
 * server still has the board that the page shows, the move was not played, and the failure of
 * the move stays, with its « Réessayer ».
 * @param {object} params
 * @param {object} params.result - The result of the move, from `requestGame`.
 * @param {object} [params.movedGame] - The game shown when the move was sent; none for a new
 *   game.
 * @param {AbortSignal} params.signal - The signal that cancels the request.
 * @returns {Promise<object>} The result to show: the status read, or the result of the move.
 */
const readStatusIfBehind = async ({ result, movedGame, signal }) => {
  const isMove = movedGame !== undefined;
  if (!isMove || !shouldReadStatusAfterMove(result)) {
    return result;
  }

  const statusResult = await requestGame({ route: getStatusRoute(movedGame.id), signal });
  const isMoveUnplayed = statusResult.game !== undefined
    && getBoardKey(statusResult.game.board) === getBoardKey(movedGame.board);
  return isMoveUnplayed ? result : statusResult;
};

/**
 * Sends a request that returns a game status, then shows the game, or the message that explains
 * why the request failed. A move sent while another request waits is dropped; a new game cancels
 * the request that waits, and takes its colors once it starts. The address of the page keeps the
 * game that it opens.
 * @param {object} params
 * @param {string} params.route - The path of the request.
 * @param {RequestInit} [params.init] - The method, the headers and the body.
 * @param {object} [params.movedGame] - The game shown when the request plays a move in it; none
 *   for a request that opens a game, a new one or the one that the player comes back to.
 * @param {{ you: string, computer: string }} [params.newColors] - The colors of the game that
 *   the request opens.
 * @param {() => void} [params.onGameGone] - Runs in place of showing the game that the player
 *   comes back to, when it cannot go on.
 */
const sendGameRequest = async ({
  route, init, movedGame, newColors, onGameGone,
}) => {
  const isOpening = movedGame === undefined;
  if (pendingRequest && !isOpening) {
    return;
  }

  pendingRequest?.abort();
  const controller = new AbortController();
  pendingRequest = controller;
  lastRequest = {
    route, init, movedGame, newColors, onGameGone,
  };
  // The signal aborts only when a new game replaces this request: its answer is then dropped.
  const { signal } = controller;
  const result = await requestGame({ route, init, signal });
  if (signal.aborted) {
    return;
  }

  const { game, error, code } = await readStatusIfBehind({ result, movedGame, signal });
  if (signal.aborted) {
    return;
  }

  pendingRequest = null;
  const mustReplaceGame = onGameGone !== undefined && isGameGone({ game, code });
  if (mustReplaceGame) {
    onGameGone();
    return;
  }

  if (error) {
    renderMessage({ text: error });
    return;
  }

  renderMessage({ text: '' });
  if (newColors) colors = newColors;
  if (isOpening) keepGameInAddress({ gameId: game.id, you: colors.you });
  updateGame(game);
};

/* eslint-enable no-use-before-define */

/**
 * Starts a new game at the level of the page: « Nouvelle partie », « Rejouer » and « Prendre ma
 * revanche » keep who starts, and « Au hasard » draws again. The search under way stops, so that
 * its answer never plays in the new game.
 */
const startGame = () => {
  computerPlayer.stop();
  computerTurn = null;
  touchAimIndex = null;
  sendGameRequest({
    route: GAME_ROUTE,
    init: { method: 'POST' },
    newColors: drawColors({ first: settings.first }),
  });
};

/**
 * Opens the first game of the page: the one of its address, with the color that the player has
 * there, when they come back with the Back or the Forward button and the game can go on, and a
 * new one otherwise. When the server does not answer, « Réessayer » reads the same game again.
 */
const openFirstGame = () => {
  const gameToResume = readGameToResume();
  const colorsToResume = getSideColors(gameToResume?.you);
  const canResume = gameToResume !== null && colorsToResume !== null;
  if (canResume) {
    sendGameRequest({
      route: getStatusRoute(gameToResume.gameId),
      newColors: colorsToResume,
      onGameGone: startGame,
    });
    return;
  }

  forgetGameInAddress();
  startGame();
};

/** Sends the request that failed last again, from the button of its banner. */
const retryLastRequest = () => {
  if (lastRequest) {
    sendGameRequest(lastRequest);
  }
};

/**
 * Plays the column clicked on the turn of the player, its button, any of its cells or a gap
 * between them (P1). On a touch screen, the first tap aims at the column and shows where the token
 * goes, and a second tap on it plays. A button of the strip explains why its column cannot be
 * played; the board then does nothing.
 * @param {MouseEvent} event - The click, listened on the play area.
 */
const onPlayAreaClick = (event) => {
  const isTouchTap = lastPointerType === TOUCH_POINTER_TYPE;
  lastPointerType = '';
  const columnIndex = readPointerColumnIndex(event);
  if (columnIndex === null || !currentGame) return;

  const refusal = getMoveRefusal({ game: currentGame, columnIndex });
  if (refusal) {
    if (isOnColumnButton(event)) {
      renderMessage({ text: refusal, fallbackTone: MESSAGE_TONES.warning });
    }
    return;
  }
  if (!isYourTurn(currentGame)) return;

  const isFirstTap = isTouchTap && touchAimIndex !== columnIndex;
  if (isFirstTap) {
    touchAimIndex = columnIndex;
    showAim();
    showTouchHint();
    return;
  }

  touchAimIndex = null;
  showTouchHint();
  sendGameRequest({
    route: getPlayRoute(currentGame.id),
    movedGame: currentGame,
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: colors.you, column: getPositionNumber(columnIndex) }),
    },
  });
};

/**
 * Remembers what pressed a column: a finger aims first, and plays with a second tap.
 * @param {PointerEvent} event - The press on the play area.
 */
const onPlayAreaPointerDown = (event) => {
  lastPointerType = event.pointerType ?? '';
};

/**
 * Moves between the columns with the keyboard, whose Enter plays at once.
 * @param {KeyboardEvent} event - The key press on the control panel.
 */
const onPanelKeyDown = (event) => {
  lastPointerType = '';
  onControlPanelKeyDown(event);
};

/**
 * Runs the action of the button of a message banner: send the failed request again, or start a
 * new game.
 * @param {MouseEvent} event - The click, listened on the regions of the banners.
 */
const onBannerClick = (event) => {
  const actionElem = event.target.closest(SELECTORS.bannerAction);
  switch (actionElem?.dataset.action) {
    case MESSAGE_ACTIONS.retry:
      retryLastRequest();
      break;
    case MESSAGE_ACTIONS.newGame:
      startGame();
      break;
    default:
      break;
  }
};

/**
 * Follows the mouse or the pen over the play area, and shows the column under it once it changes.
 * @param {PointerEvent} event - The pointer entering or moving over the play area.
 */
const onPlayAreaPointerMove = (event) => {
  if (onAimPointerMove(event)) showAim();
};

/**
 * Runs a listener, then shows the column that the player aims at, which it may have changed.
 * @param {(event: Event) => void} listener - The listener of the aim.
 * @returns {(event: Event) => void} The listener to add to the play area or the control panel.
 */
const thenShowAim = (listener) => (event) => {
  listener(event);
  showAim();
};

/**
 * Stops the search when the page goes away, so that its answer never plays once the page comes
 * back from the cache of the browser.
 */
const onPageHide = () => {
  computerPlayer.stop();
  computerTurn = null;
};

/**
 * Lets the computer play again when the browser shows the page from its cache on its turn.
 * @param {PageTransitionEvent} event - The page shown.
 */
const onPageShow = (event) => {
  if (event.persisted && isComputerTurn(currentGame)) {
    playComputerMove({ game: currentGame, droppedCell: null });
  }
};

/**
 * Shows the nickname and the score that the browser keeps now, when Back shows the page from the
 * cache and they changed since: the game goes on without what the player erased.
 */
const watchShownPlayer = () => {
  watchKeptValue({
    readValue: readNickname,
    onChange: () => {
      if (currentGame) showCards(currentGame);
    },
  });
  watchKeptValue({
    readValue: () => readScore({ level: settings.level }),
    onChange: showScore,
  });
};

/**
 * Starts the page: reads its setup from its address, else from the last setup, keeps it for the
 * setup dialog on a new visit and shows it in the address, next to the game that the address
 * keeps, then opens a game.
 */
const startComputerPage = () => {
  settings = resolveSettings({ search: window.location.search });
  if (isNewVisit()) storeSettings({ settings });
  const { hash } = window.location;
  window.history.replaceState(window.history.state, '', `${getComputerUrl(settings)}${hash}`);
  computerPlayer = createComputerPlayer();

  watchErasing();
  startHeader();
  const panelElem = document.querySelector(SELECTORS.controlPanel);
  const playAreaElem = document.querySelector(SELECTORS.playArea);
  playAreaElem.addEventListener('pointerdown', onPlayAreaPointerDown);
  playAreaElem.addEventListener('click', onPlayAreaClick);
  panelElem.addEventListener('focusin', onControlPanelFocusIn);
  panelElem.addEventListener('keydown', onPanelKeyDown);
  document.addEventListener('keydown', onDocumentKeyDown);
  playAreaElem.addEventListener('pointerover', onPlayAreaPointerMove);
  playAreaElem.addEventListener('pointermove', onPlayAreaPointerMove);
  playAreaElem.addEventListener('pointerleave', thenShowAim(onAimPointerLeave));
  panelElem.addEventListener('focusin', thenShowAim(onAimFocusIn));
  panelElem.addEventListener('focusout', thenShowAim(onAimFocusOut));
  document.querySelector(SELECTORS.newGameButton).addEventListener('click', startGame);
  document.querySelector(SELECTORS.replayButton).addEventListener('click', startGame);
  document.querySelector(SELECTORS.message).addEventListener('click', onBannerClick);
  document.querySelector(SELECTORS.alert).addEventListener('click', onBannerClick);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);
  watchShownPlayer();
  startComputerSetup();
  openFirstGame();
};

document.addEventListener('DOMContentLoaded', startComputerPage);
