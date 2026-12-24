import {
  GAME_ROUTE, MESSAGE_ACTIONS, MESSAGE_TONES, SELECTORS, TOUCH_POINTER_TYPE,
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
import { setText } from './dom.js';
import {
  forgetGameInAddress, isGameGone, keepGameInAddress, readGameToResume,
} from './game-address.js';
import { startHeader } from './header.js';
import { onControlPanelFocusIn, onControlPanelKeyDown, onDocumentKeyDown } from './keyboard.js';
import { renderPlayerCards } from './players.js';
import { renderStatus } from './status.js';
import { getLocalMoveLine, getMoveRefusal, getTouchHint } from './texts.js';
import {
  findLastMoveCell, getBoardKey, getNextPlayer, getPositionNumber,
} from './utils.js';
import { getWinningCells } from './winning-cells.js';

/** The game status shown on the page, `undefined` until a game starts. */
let currentGame;

/**
 * The cell of the token played last, which the board outlines and the line under the status
 * names until the next move (J3); `null` before a move of this page and once the game is over.
 */
let lastMoveCell = null;

/**
 * The controller of the request that waits for its answer, `null` while none waits: the page
 * plays one move at a time, and a new game cancels the request that waits.
 */
let pendingRequest = null;

/** The request sent last, which « Réessayer » sends again. */
let lastRequest = null;

/** The column that a first tap on a touch screen aimed at, `null` for none (R2). */
let touchAimIndex = null;

/** What pressed a column last: a finger aims first, and plays with a second tap. */
let lastPointerType = '';

/** Shows where the next token goes, in the column that the player aims at. */
const showAim = () => {
  renderAim({
    game: currentGame,
    columnIndex: getAimedColumnIndex() ?? touchAimIndex,
    isPointerAim: hasPointerAim(),
  });
};

/** Shows the line of a touch screen: how to play, or that a second tap plays the column aimed. */
const showTouchHint = () => {
  setText({ selector: SELECTORS.touchHint, text: getTouchHint(touchAimIndex) });
};

/**
 * Shows a game status: the board with the outline of the token played last, the column pickers,
 * the status and the line that names that move, the player cards, where the next token goes, and
 * the line of a touch screen. A new game or a move forgets the column that a tap aimed at.
 * @param {object} game - The game status that the API returned.
 */
const updateGame = (game) => {
  lastMoveCell = findLastMoveCell({
    previousGame: currentGame,
    game,
    seat: game.lastPlayerWhoPlayed,
    previousCell: lastMoveCell,
  });
  touchAimIndex = null;
  currentGame = game;
  renderBoard({ board: game.board, winningCells: getWinningCells(game) });
  renderLastMoveOutline(lastMoveCell);
  renderControlPanel({ game });
  renderStatus({ game });
  setText({
    selector: SELECTORS.lastMoveLine,
    text: getLocalMoveLine({
      player: game.lastPlayerWhoPlayed, columnIndex: lastMoveCell?.columnIndex ?? null,
    }),
  });
  renderPlayerCards(game);
  showAim();
  showTouchHint();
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
 * the request that waits. When the answer to a move may leave the page behind the server, the
 * page reads the game again and shows it. The address of the page keeps the game that it opens.
 * @param {object} params
 * @param {string} params.route - The path of the request.
 * @param {RequestInit} [params.init] - The method, the headers and the body.
 * @param {object} [params.movedGame] - The game shown when the request plays a move in it; none
 *   for a request that opens a game, a new one or the one that the player comes back to.
 * @param {() => void} [params.onGameGone] - Runs in place of showing the game that the player
 *   comes back to, when it cannot go on.
 */
const sendGameRequest = async ({
  route, init, movedGame, onGameGone,
}) => {
  const isOpening = movedGame === undefined;
  if (pendingRequest && !isOpening) {
    return;
  }

  pendingRequest?.abort();
  const controller = new AbortController();
  pendingRequest = controller;
  lastRequest = {
    route, init, movedGame, onGameGone,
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
  if (isOpening) keepGameInAddress({ gameId: game.id });
  updateGame(game);
};

/**
 * Starts a new game for this page: each visitor plays their own game, and reloading the page,
 * « Nouvelle partie » or « Rejouer » starts another one, even while a move waits for its answer.
 * Only this page plays the game, so the board needs no polling.
 */
const startGame = () => sendGameRequest({ route: GAME_ROUTE, init: { method: 'POST' } });

/**
 * Opens the first game of the page: the one of its address when the player comes back with the
 * Back or the Forward button, as long as it can go on, and a new one otherwise. When the server
 * does not answer, « Réessayer » reads the same game again.
 */
const openFirstGame = () => {
  const gameToResume = readGameToResume();
  if (gameToResume) {
    sendGameRequest({ route: getStatusRoute(gameToResume.gameId), onGameGone: startGame });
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
 * Plays the next player in the column clicked, its button, any of its cells or a gap between
 * them (P1). On a touch screen, the first tap aims at the column and shows where the token goes,
 * and a second tap on it plays (R2). A button of the strip explains why its column cannot be
 * played; the board then does nothing.
 * @param {MouseEvent} event - The click, listened on the play area.
 */
const onPlayAreaClick = (event) => {
  const isTouchTap = lastPointerType === TOUCH_POINTER_TYPE;
  lastPointerType = '';
  const columnIndex = readPointerColumnIndex(event);
  if (columnIndex === null || !currentGame) {
    return;
  }

  const refusal = getMoveRefusal({ game: currentGame, columnIndex });
  if (refusal) {
    if (isOnColumnButton(event)) {
      renderMessage({ text: refusal, fallbackTone: MESSAGE_TONES.warning });
    }
    return;
  }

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
      body: JSON.stringify({
        playerId: getNextPlayer(currentGame),
        column: getPositionNumber(columnIndex),
      }),
    },
  });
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

document.addEventListener('DOMContentLoaded', () => {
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
  openFirstGame();
});
