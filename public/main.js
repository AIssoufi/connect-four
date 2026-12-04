import {
  GAME_ROUTE, MESSAGE_ACTIONS, MESSAGE_TONES, SELECTORS,
} from './constants.js';
import {
  getAimedColumnIndex, onAimFocusIn, onAimFocusOut, onAimPointerLeave, onAimPointerOver,
} from './aim.js';
import { getPlayRoute, requestGame } from './api.js';
import { renderMessage } from './banner.js';
import { renderAim, renderBoard, renderControlPanel } from './board.js';
import { onControlPanelFocusIn, onControlPanelKeyDown, onDocumentKeyDown } from './keyboard.js';
import { renderPlayerCards } from './players.js';
import { startRules } from './rules-dialog.js';
import { renderStatus } from './status.js';
import { getMoveRefusal } from './texts.js';
import { getNextPlayer, getPositionNumber } from './utils.js';
import { getWinningCells } from './winning-cells.js';

/** The game status shown on the page, `undefined` until a game starts. */
let currentGame;

/** Whether a request to the API waits for its answer: the page sends one at a time. */
let isRequestPending = false;

/** The route and the options of the request sent last, which « Réessayer » sends again. */
let lastRequest = null;

/** Shows where the next token goes, in the column that the player aims at. */
const showAim = () => {
  renderAim({ game: currentGame, columnIndex: getAimedColumnIndex() });
};

/**
 * Shows a game status: the board, the column pickers, the status, the player cards, and where
 * the next token goes.
 * @param {object} game - The game status that the API returned.
 */
const updateGame = (game) => {
  currentGame = game;
  renderBoard({ board: game.board, winningCells: getWinningCells(game) });
  renderControlPanel({ game });
  renderStatus({ game });
  renderPlayerCards(game);
  showAim();
};

/**
 * Sends a request that returns a game status, then shows the game, or the message that explains
 * why the request failed. A request sent while another one waits is dropped.
 * @param {object} params
 * @param {string} params.route - The path of the request.
 * @param {RequestInit} params.init - The method, the headers and the body.
 */
const sendGameRequest = async ({ route, init }) => {
  if (isRequestPending) {
    return;
  }

  isRequestPending = true;
  lastRequest = { route, init };
  const { game, error } = await requestGame({ route, init });
  isRequestPending = false;

  if (error) {
    renderMessage({ text: error });
    return;
  }

  renderMessage({ text: '' });
  updateGame(game);
};

/**
 * Starts a new game for this page: each visitor plays their own game, and reloading the page,
 * « Nouvelle partie » or « Rejouer » starts another one. Only this page plays the game, so the
 * board needs no polling.
 */
const startGame = () => sendGameRequest({ route: GAME_ROUTE, init: { method: 'POST' } });

/** Sends the request that failed last again, from the button of its banner. */
const retryLastRequest = () => {
  if (lastRequest) {
    sendGameRequest(lastRequest);
  }
};

/**
 * Plays the next player in the column picked, or explains why the move cannot be played.
 * @param {MouseEvent} event - The click, listened on the control panel.
 */
const onControlPanelClick = (event) => {
  const pickerElem = event.target.closest(SELECTORS.columnPicker);
  if (!pickerElem) {
    return;
  }

  const columnIndex = Number(pickerElem.dataset.column);
  const refusal = getMoveRefusal({ game: currentGame, columnIndex });
  if (refusal) {
    renderMessage({ text: refusal, fallbackTone: MESSAGE_TONES.warning });
    return;
  }

  sendGameRequest({
    route: getPlayRoute(currentGame.id),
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
 * Runs a listener, then shows the column that the player aims at, which it may have changed.
 * @param {(event: Event) => void} listener - The listener of the aim.
 * @returns {(event: Event) => void} The listener to add to the control panel.
 */
const thenShowAim = (listener) => (event) => {
  listener(event);
  showAim();
};

document.addEventListener('DOMContentLoaded', () => {
  const panelElem = document.querySelector(SELECTORS.controlPanel);
  panelElem.addEventListener('click', onControlPanelClick);
  panelElem.addEventListener('focusin', onControlPanelFocusIn);
  panelElem.addEventListener('keydown', onControlPanelKeyDown);
  document.addEventListener('keydown', onDocumentKeyDown);
  panelElem.addEventListener('pointerover', thenShowAim(onAimPointerOver));
  panelElem.addEventListener('pointerleave', thenShowAim(onAimPointerLeave));
  panelElem.addEventListener('focusin', thenShowAim(onAimFocusIn));
  panelElem.addEventListener('focusout', thenShowAim(onAimFocusOut));
  document.querySelector(SELECTORS.newGameButton).addEventListener('click', startGame);
  document.querySelector(SELECTORS.replayButton).addEventListener('click', startGame);
  document.querySelector(SELECTORS.message).addEventListener('click', onBannerClick);
  document.querySelector(SELECTORS.alert).addEventListener('click', onBannerClick);
  startRules();
  startGame();
});
