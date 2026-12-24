import {
  GAME_MESSAGE_SLOTS, GAME_STATES, MESSAGE_ACTIONS, MESSAGE_TONES, SELECTORS, TOUCH_POINTER_TYPE,
} from './constants.js';
import {
  ABORT_ERROR_NAME, CONNECTING_TEXT, COPY_CONFIRMATION_MS, COPY_FAILED_MESSAGE, CREATING_GAME_TEXT,
  HOME_PATH, LINK_COPIED_TEXT, LIVE_FINAL_CLOSE_CODES, LIVE_MESSAGE_TYPES, LIVE_STATUSES,
  MOVE_NOT_SENT_MESSAGE, NEW_ONLINE_GAME_PATH, ONLINE_ERROR_CODES, ONLINE_MESSAGE_SLOTS,
  ONLINE_SELECTORS, ONLINE_VIEWS, OPPONENT_LEFT_DIALOG_DELAY_MS, PLAY_PATH_PREFIX,
  QUIT_NOT_SENT_MESSAGE, REMATCH_ACTIONS, REMATCH_NOT_SENT_MESSAGE, REMATCH_STATUSES, SEATS,
  SHARE_TEXTS,
} from './online-constants.js';
import {
  getAimedColumnIndex, hasPointerAim, isOnColumnButton, onAimFocusIn, onAimFocusOut,
  onAimPointerLeave, onAimPointerMove, readPointerColumnIndex,
} from './aim.js';
import { getErrorMessage } from './api.js';
import { renderMessage } from './banner.js';
import {
  renderAim, renderBoard, renderControlPanel, renderLastMoveOutline,
} from './board.js';
import { watchBoardRoom } from './board-room.js';
import { isDialogOpen } from './dialog.js';
import { setText } from './dom.js';
import { watchErasing } from './erasing-watch.js';
import { startHeader } from './header.js';
import { onControlPanelFocusIn, onControlPanelKeyDown, onDocumentKeyDown } from './keyboard.js';
import { createAimSender, createLiveClient, isStateMessage } from './live-client.js';
import { goTo, reloadPage } from './navigation.js';
import { watchNicknameField } from './nickname-field.js';
import {
  createOnlineGame, getLiveUrl, isOnlineGameGone, joinOnlineGame, normalizeCode, readOnlineGame,
} from './online-api.js';
import {
  getForfeitTexts, getInviteLink, getOnlineMoveText, getOnlineStatusText, getOpponentAimText,
  getOpponentLeftTexts, getOpponentMoveLine, getOpponentSeat, getQuitDialogText,
  getRematchDeclinedMessage, getRematchOffer, getRematchTexts, getRoundResult, getScoreTexts,
  isForfeit, isScoreShown, isSeatOnline,
} from './online-texts.js';
import {
  clearLiveStatuses, closeOpponentDialog, closeQuitDialog, openOpponentDialog, openQuitDialog,
  renderConnection, renderEndReason, renderInviteView, renderJoinView, renderOpponentAim,
  renderRematch, renderRoundResult, renderScore, replaceView, showLoading, showView,
} from './online-views.js';
import { renderOnlinePlayerCards } from './online-players.js';
import {
  cleanNickname, forgetSeat, readNickname, readSeat, saveNickname, saveSeat,
} from './seat-store.js';
import { renderStatus } from './status.js';
import { getMoveRefusal, getTouchHint } from './texts.js';
import {
  findLastMoveCell, getBoardKey, getNextPlayer, getPositionNumber, isGameOver,
} from './utils.js';
import { getWinningCells } from './winning-cells.js';

/** The code of the game of the page, upper-cased, `null` until the page knows it. */
let code = null;

/** Whether the player gave the seat of the page up: they cancelled the game, or quit it. */
let isSeatGivenUp = false;

/** The live connection of the seat of the page, `null` without a seat. */
let liveClient = null;

/** Sends the aim of the player to the opponent, with the live connection. */
let aimSender = null;

/** The state of the live connection, one of `LIVE_STATUSES`. */
let liveStatus = LIVE_STATUSES.connecting;

/** The last `state` message of the server, `null` until the first one. */
let lastState = null;

/** The column where the opponent aims, from 0, `null` while they aim at none. */
let opponentAimIndex = null;

/**
 * The cell of the token that the opponent played last, which the board outlines until the next
 * move, `null` on their turn, once the game is over, and after a reload until their next move.
 */
let opponentMoveCell = null;

/** The column that a first tap aimed at on a touch screen, which a second tap plays. */
let touchAimIndex = null;

/** The kind of pointer that pressed a column last, `''` for a key press. */
let lastPointerType = '';

/** Whether a move was sent and its `state` has not come back yet. */
let isMovePending = false;

/** Whether a step of the rematch was sent and the server has not answered it yet. */
let isRematchPending = false;

/** Whether the join request waits for its answer. */
let isJoining = false;

/** The timer that opens the dialog of an opponent who stays away. */
let opponentLeftTimer = null;

/** The timer that puts back the label of a button that copied the link. */
let copyTimer = null;

/** What « Réessayer » runs again: the request that failed last. */
let retryAction = null;

/** The control that opened the confirmation of the quit, which gets the focus back. */
let quitOpenerElem = null;

/** @returns {string|undefined} The seat of the page, once the server gave it. */
const getYou = () => lastState?.you;

/** @returns {object|undefined} The game of the last `state`. */
const getGame = () => lastState?.game;

/** @returns {string|null} The seat that offered a rematch, `null` for none. */
const getRematchOfferedBy = () => lastState?.rematch?.offeredBy ?? null;

/** @returns {boolean} Whether the live socket is open and its seat proven. */
const isLive = () => liveStatus === LIVE_STATUSES.live;

/** @returns {boolean} Whether the player of the page plays the next move. */
const isOwnTurn = () => {
  const game = getGame();
  return !isGameOver(game) && getNextPlayer(game) === getYou();
};

/** @returns {boolean} Whether the opponent plays the next move. */
const isOpponentTurn = () => {
  const game = getGame();
  return !isGameOver(game) && getNextPlayer(game) === getOpponentSeat(getYou());
};

/**
 * Tells whether a state shows a guest who took the yellow seat.
 * @param {object|null} state - A `state` message.
 * @returns {boolean} `true` once the guest joined.
 */
const hasGuest = (state) => Boolean(state?.players?.[SEATS.guest]);

/**
 * Tells whether a state shows the opponent away while the game goes on.
 * @param {object|null} state - A `state` message.
 * @returns {boolean} `true` when the opponent joined, the game is not over, and they have no live
 *   socket open.
 */
const isOpponentAway = (state) => {
  const opponentSeat = getOpponentSeat(state?.you);
  const hasOpponent = Boolean(state?.players?.[opponentSeat]);
  return hasOpponent
    && !isGameOver(state.game)
    && !isSeatOnline({ players: state.players, seat: opponentSeat });
};

/** @returns {string} The link of the game, which the host sends. */
const getLink = () => getInviteLink({ origin: window.location.origin, code });

/** @returns {number|null} The column whose aim the board shows: the player's or the opponent's. */
const getShownAimIndex = () => {
  if (isOwnTurn()) return getAimedColumnIndex() ?? touchAimIndex;
  if (isOpponentTurn()) return opponentAimIndex;
  return null;
};

/** Shows where the next token goes, and sends the aim of the player to the opponent. */
const showAim = () => {
  const game = getGame();
  if (!game) return;

  const columnIndex = getShownAimIndex();
  renderAim({ game, columnIndex, isPointerAim: isOwnTurn() && hasPointerAim() });
  if (isOwnTurn()) {
    aimSender?.aim(Number.isInteger(columnIndex) ? getPositionNumber(columnIndex) : null);
  }
};

/** Shows the pill of the column where the opponent aims, on their turn. */
const showOpponentAim = () => {
  const text = isOpponentTurn()
    ? getOpponentAimText({
      players: lastState.players, seat: getOpponentSeat(getYou()), columnIndex: opponentAimIndex,
    })
    : '';
  renderOpponentAim({ text, seat: getOpponentSeat(getYou()) });
};

/**
 * Outlines the token that the opponent played last, and says its column in the line under the
 * status, which screen readers skip: they hear the move from the hidden line before the status.
 */
const showOpponentMove = () => {
  const { you, players } = lastState;
  renderLastMoveOutline(opponentMoveCell);
  setText({
    selector: ONLINE_SELECTORS.opponentMove,
    text: getOpponentMoveLine({
      players, seat: getOpponentSeat(you), columnIndex: opponentMoveCell?.columnIndex ?? null,
    }),
  });
};

/** Shows the hint of a touch screen: tap a column, then tap it again to play it. */
const showTouchHint = () => {
  const touchAimShown = isOwnTurn() ? touchAimIndex : null;
  setText({ selector: SELECTORS.touchHint, text: getTouchHint(touchAimShown) });
};

/** Shows the state of the live connection. */
const showConnection = () => {
  renderConnection({ status: liveStatus, you: getYou(), players: lastState?.players });
};

/**
 * Shows the end of the round of the last `state`: its result, why it ended, the score, and the
 * rematch, offered by the player, by the opponent, or by nobody yet.
 */
const renderRoundEnd = () => {
  const {
    game, you, players, score, round,
  } = lastState;
  const offeredBy = getRematchOfferedBy();
  renderRoundResult(getRoundResult({ game, you }));
  renderEndReason(game);
  renderScore(isScoreShown({ game, round }) ? getScoreTexts({ score, you, players }) : null);
  renderRematch({
    texts: getRematchTexts({ you, players, offeredBy }),
    offer: getRematchOffer({ you, players, offeredBy }),
  });
};

/**
 * Shows the status of the game of the last `state`: from the side of the player, with the last
 * move for screen readers, and for a game that a player quit, who quit.
 */
const renderOnlineStatus = () => {
  const { game, you, players } = lastState;
  const describeMove = (cell) => getOnlineMoveText({ ...cell, you, players });
  const forfeitTexts = getForfeitTexts({ game, you, players });
  if (forfeitTexts) {
    renderStatus({
      game,
      statusText: forfeitTexts.status,
      moveNumberText: forfeitTexts.eyebrow,
      detailText: forfeitTexts.detail,
      describeMove,
    });
    return;
  }

  renderStatus({ game, statusText: getOnlineStatusText({ game, you, players }), describeMove });
};

/**
 * Lets « Quitter » in the header open the confirmation of the quit while the round goes on, and
 * lead home without it once the round is over (M2): it then opens no dialog.
 */
const renderQuitButton = () => {
  const leaveElem = document.querySelector(ONLINE_SELECTORS.leaveButton);
  if (!leaveElem) return;

  if (isGameOver(getGame())) {
    leaveElem.removeAttribute('aria-haspopup');
  } else {
    leaveElem.setAttribute('aria-haspopup', 'dialog');
  }
};

/**
 * Shows the game of the last `state`: the board with the outline of the opponent's last token,
 * whose columns take a move only on the turn of the player and while the socket is live, the
 * status, the player cards, the aims, the end of the round and what « Quitter » does.
 */
const renderGame = () => {
  const { game, you, players } = lastState;
  renderBoard({ board: game.board, winningCells: getWinningCells(game) });
  showOpponentMove();
  renderControlPanel({ game, seat: isLive() ? you : null });
  renderOnlineStatus();
  renderOnlinePlayerCards({ game, you, players });
  renderRoundEnd();
  renderQuitButton();
  showAim();
  showOpponentAim();
  showTouchHint();
};

/** @returns {Array<string|null|undefined>} The nicknames of the players that the page knows. */
const getNicknames = () => Object.values(lastState?.players ?? {})
  .map((player) => player?.nickname);

/** @returns {boolean} Whether the focus is on a control of the end of the round. */
const isFocusInRoundEnd = () => Boolean(
  document.activeElement?.closest(ONLINE_SELECTORS.rematchArea),
);

/**
 * @returns {Element|null} The first control of the end of the round: « Nouvelle partie à
 *   distance » once a player quit, « Proposer une revanche » otherwise.
 */
const getRoundEndControl = () => document.querySelector(isForfeit(getGame())
  ? ONLINE_SELECTORS.newOnlineGameLink
  : ONLINE_SELECTORS.rematchButton);

/**
 * Puts the focus on a control that shows, once the one that had it at the end of the round hid:
 * the columns of the board when the next round starts, the first control of the end otherwise.
 * @param {boolean} hadFocus - Whether the focus was on a control of the end of the round before
 *   the page changed.
 */
const keepRoundEndFocus = (hadFocus) => {
  if (!hadFocus) return;

  if (!isGameOver(getGame())) {
    document.querySelector(ONLINE_SELECTORS.focusableColumn)?.focus();
    return;
  }
  const activeElem = document.activeElement;
  const isFocusLost = !activeElem || activeElem === document.body
    || Boolean(activeElem.closest('[hidden]'));
  if (isFocusLost) getRoundEndControl()?.focus();
};

/**
 * Closes the confirmation of the quit once the round ends, since the game takes no quit then,
 * and gives the focus to the first control of the end.
 */
const closeQuitDialogAtRoundEnd = () => {
  const isQuitTooLate = isGameOver(getGame()) && isDialogOpen(ONLINE_SELECTORS.quitDialog);
  if (!isQuitTooLate) return;

  quitOpenerElem = null;
  closeQuitDialog();
  getRoundEndControl()?.focus();
};

/** Shows the invitation of the host, while no guest joined. */
const renderInvite = () => {
  renderInviteView({
    code,
    link: getLink(),
    players: lastState.players,
    canShare: typeof navigator.share === 'function',
  });
};

/** Forgets the timer of the dialog of an absent opponent, and closes the dialog. */
const dismissOpponentDialog = () => {
  clearTimeout(opponentLeftTimer);
  opponentLeftTimer = null;
  closeOpponentDialog();
};

/**
 * Opens the dialog of an opponent who left once they stay away for a few seconds, and closes it
 * once they come back.
 * @param {object|null} previousState - The `state` before the last one.
 */
const watchOpponent = (previousState) => {
  if (!isOpponentAway(lastState)) {
    dismissOpponentDialog();
    return;
  }

  const wasAway = isOpponentAway(previousState);
  if (wasAway || opponentLeftTimer !== null) return;

  opponentLeftTimer = setTimeout(() => {
    opponentLeftTimer = null;
    openOpponentDialog(getOpponentLeftTexts({
      players: lastState.players, seat: getOpponentSeat(getYou()),
    }));
  }, OPPONENT_LEFT_DIALOG_DELAY_MS);
};

/**
 * Says a step of the rematch to screen readers: the offer of the opponent, or that the offer of
 * the player waits for the answer.
 * @param {string|null} offeredBy - The seat that offered a rematch, `null` for none.
 */
const announceRematch = (offeredBy) => {
  const { you, players } = lastState;
  const offer = getRematchOffer({ you, players, offeredBy });
  const { buttonText, isWaiting } = getRematchTexts({ you, players, offeredBy });
  let text = '';
  if (offer) text = `${offer.title}. ${offer.text}`;
  else if (isWaiting) text = buttonText;
  setText({ selector: ONLINE_SELECTORS.rematchStatus, text });
};

/**
 * Shows a new state of the game: the invitation while the guest has not joined, the game
 * otherwise. A new move clears the aims, and an opponent who leaves no longer aims anywhere.
 * @param {object} message - The `state` message.
 */
const onState = (message) => {
  const previousState = lastState;
  const hasMoved = getBoardKey(previousState?.game.board) !== getBoardKey(message.game.board);
  const hadRoundEndFocus = isFocusInRoundEnd();
  lastState = message;
  opponentMoveCell = findLastMoveCell({
    previousGame: previousState?.game,
    game: message.game,
    seat: getOpponentSeat(message.you),
    previousCell: opponentMoveCell,
  });
  isMovePending = false;
  isRematchPending = false;
  if (hasMoved || isOpponentAway(message)) opponentAimIndex = null;
  if (hasMoved) {
    touchAimIndex = null;
    aimSender?.reset();
  }

  if (hasGuest(message)) {
    renderMessage({ text: '' });
    renderGame();
    announceRematch(getRematchOfferedBy());
    showView(ONLINE_VIEWS.game);
  } else {
    renderInvite();
    showView(ONLINE_VIEWS.invite);
  }
  watchOpponent(previousState);
  showConnection();
  keepRoundEndFocus(hadRoundEndFocus);
  closeQuitDialogAtRoundEnd();
};

/**
 * Shows a step of the rematch: an offer, or its end, which the player whose offer the opponent
 * turned down reads in a banner. Each step takes the banner of the step before away.
 * @param {object} message - The `rematch` message, with its `status` and the seat `by` that
 *   took the step.
 */
const onRematchMessage = (message) => {
  const isKnownStatus = Object.values(REMATCH_STATUSES).includes(message.status);
  const isKnownSeat = getOpponentSeat(message.by) !== null;
  if (!lastState || !isKnownStatus || !isKnownSeat) return;

  const hadRoundEndFocus = isFocusInRoundEnd();
  const offeredBy = message.status === REMATCH_STATUSES.offered ? message.by : null;
  lastState = { ...lastState, rematch: { offeredBy } };
  isRematchPending = false;
  renderRoundEnd();
  announceRematch(offeredBy);
  const isDeclinedByOpponent = message.status === REMATCH_STATUSES.declined
    && message.by !== getYou();
  renderMessage({
    text: isDeclinedByOpponent
      ? getRematchDeclinedMessage({ players: lastState.players, seat: message.by })
      : '',
    fallbackTone: MESSAGE_TONES.info,
  });
  keepRoundEndFocus(hadRoundEndFocus);
};

/**
 * Shows where the opponent aims.
 * @param {object} message - The `aim` message, with the seat of the opponent and the column,
 *   numbered from 1, or `null`.
 */
const onAimMessage = (message) => {
  if (message.seat !== getOpponentSeat(getYou())) return;

  opponentAimIndex = Number.isInteger(message.column) ? message.column - 1 : null;
  showAim();
  showOpponentAim();
};

/**
 * Takes a message of the server.
 * @param {object} message - The message, from `parseServerMessage`.
 */
const onLiveMessage = (message) => {
  switch (message.type) {
    case LIVE_MESSAGE_TYPES.state:
      if (isStateMessage(message)) onState(message);
      break;
    case LIVE_MESSAGE_TYPES.aim:
      onAimMessage(message);
      break;
    case LIVE_MESSAGE_TYPES.rematch:
      onRematchMessage(message);
      break;
    case LIVE_MESSAGE_TYPES.error:
      isMovePending = false;
      isRematchPending = false;
      renderMessage({ text: getErrorMessage({ body: message }) });
      break;
    default:
      break;
  }
};

/**
 * Reads the game of the page for a visitor without a seat: the invitation while the yellow seat
 * is free, the screen of a game that is no longer there otherwise.
 */
const visitGame = async () => {
  showLoading(CONNECTING_TEXT);
  renderMessage({ text: '', slots: ONLINE_MESSAGE_SLOTS.loading });
  const result = await readOnlineGame({ code });
  if (result.errorCode === ONLINE_ERROR_CODES.gameNotFound) {
    replaceView(ONLINE_VIEWS.unavailable);
    return;
  }
  if (result.error) {
    retryAction = visitGame;
    renderMessage({ text: result.error, slots: ONLINE_MESSAGE_SLOTS.loading });
    return;
  }

  const { players, state } = result.data;
  const isOpen = state === GAME_STATES.playing && !players[SEATS.guest];
  if (!isOpen) {
    replaceView(ONLINE_VIEWS.unavailable);
    return;
  }
  renderJoinView({ players, nickname: readNickname() });
  replaceView(ONLINE_VIEWS.join);
};

/**
 * Ends the live connection that the server closed for good: a wrong key, or a seat that quit in
 * another tab, makes the page a visitor again, and a deleted game shows that it is no longer there.
 * The title of the next view takes the focus, so the statuses empty and the dialogs close first.
 * @param {number} closeCode - The close code of the server.
 */
const onFinalClose = (closeCode) => {
  liveClient = null;
  aimSender = null;
  lastState = null;
  clearLiveStatuses();
  dismissOpponentDialog();
  quitOpenerElem = null;
  closeQuitDialog();
  forgetSeat({ code });
  if (closeCode === LIVE_FINAL_CLOSE_CODES.seatKeyInvalid) {
    visitGame();
    return;
  }
  replaceView(ONLINE_VIEWS.unavailable);
};

/**
 * Shows the new state of the live connection, and locks the board while it is not live.
 * @param {object} change - The change, from the live client.
 * @param {string} change.status - The state of `LIVE_STATUSES`.
 * @param {number} [change.closeCode] - The close code, for `closed`.
 */
const onLiveStatusChange = ({ status, closeCode }) => {
  liveStatus = status;
  if (status === LIVE_STATUSES.closed) {
    onFinalClose(closeCode);
    return;
  }

  showConnection();
  if (hasGuest(lastState)) renderGame();
};

/**
 * Opens the live connection of a seat of the game of the page.
 * @param {object} seat - The seat.
 * @param {string} seat.seatKey - Its key.
 */
const connect = ({ seatKey }) => {
  lastState = null;
  liveStatus = LIVE_STATUSES.connecting;
  showLoading(CONNECTING_TEXT);
  liveClient = createLiveClient({
    url: getLiveUrl({ code, location: window.location }),
    seatKey,
    onMessage: onLiveMessage,
    onStatusChange: onLiveStatusChange,
    checkGameGone: () => isOnlineGameGone({ code }),
  });
  aimSender = createAimSender({ send: (message) => liveClient?.send(message) });
};

/**
 * Creates a game whose red seat the page takes, then shows its invitation at its own address, so
 * that a reload comes back to it.
 */
const createGame = async () => {
  showLoading(CREATING_GAME_TEXT);
  renderMessage({ text: '', slots: ONLINE_MESSAGE_SLOTS.loading });
  const result = await createOnlineGame({ nickname: readNickname() });
  if (result.error) {
    retryAction = createGame;
    renderMessage({ text: result.error, slots: ONLINE_MESSAGE_SLOTS.loading });
    return;
  }

  const { seat, seatKey } = result.data;
  code = normalizeCode(result.data.code);
  saveSeat({ code, seat, seatKey });
  window.history.replaceState(null, '', `${PLAY_PATH_PREFIX}${code}`);
  connect({ seatKey });
};

/** Takes the yellow seat with the nickname of the field, then opens its live connection. */
const joinGame = async () => {
  if (isJoining) return;

  isJoining = true;
  const nickname = cleanNickname(document.querySelector(ONLINE_SELECTORS.nicknameInput)?.value);
  renderMessage({ text: '', slots: ONLINE_MESSAGE_SLOTS.join });
  const result = await joinOnlineGame({ code, nickname });
  isJoining = false;

  const isGone = [ONLINE_ERROR_CODES.gameFull, ONLINE_ERROR_CODES.gameNotFound]
    .includes(result.errorCode);
  if (isGone) {
    replaceView(ONLINE_VIEWS.unavailable);
    return;
  }
  if (result.error) {
    retryAction = joinGame;
    renderMessage({ text: result.error, slots: ONLINE_MESSAGE_SLOTS.join });
    return;
  }

  saveNickname({ nickname });
  saveSeat({ code, ...result.data });
  connect(result.data);
};

/**
 * Joins the game from the form of the invitation, without reloading the page.
 * @param {SubmitEvent} event - The submit of the form.
 */
const onJoinSubmit = (event) => {
  event.preventDefault();
  joinGame();
};

/**
 * Says on a button that it copied the link, for a moment, and to screen readers.
 * @param {string} labelSelector - The selector of the label of the button.
 */
const confirmCopy = (labelSelector) => {
  const labelElem = document.querySelector(labelSelector);
  if (!labelElem) return;

  labelElem.dataset.label ??= labelElem.textContent;
  labelElem.textContent = LINK_COPIED_TEXT;
  setText({ selector: ONLINE_SELECTORS.copyStatus, text: LINK_COPIED_TEXT });
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    labelElem.textContent = labelElem.dataset.label;
    setText({ selector: ONLINE_SELECTORS.copyStatus, text: '' });
  }, COPY_CONFIRMATION_MS);
};

/**
 * Copies the link of the game, or explains that the browser refused.
 * @param {object} params
 * @param {string} params.labelSelector - The label of the button that copies.
 * @param {{ status: string, alert: string }} [params.slots] - Where to explain a refusal: the
 *   regions of the game by default.
 */
const copyLink = async ({ labelSelector, slots }) => {
  try {
    await navigator.clipboard.writeText(getLink());
  } catch {
    renderMessage({ text: COPY_FAILED_MESSAGE, fallbackTone: MESSAGE_TONES.warning, slots });
    return;
  }
  confirmCopy(labelSelector);
};

/** Copies the link from the invitation. */
const onCopyLinkClick = () => copyLink({
  labelSelector: ONLINE_SELECTORS.copyLinkLabel, slots: ONLINE_MESSAGE_SLOTS.invite,
});

/** Copies the link from the dialog of an opponent who left. */
const onResendLinkClick = () => copyLink({ labelSelector: ONLINE_SELECTORS.resendLinkLabel });

/** Opens the share sheet of the browser with the link, or copies it when sharing fails. */
const onShareClick = async () => {
  try {
    await navigator.share({ ...SHARE_TEXTS, url: getLink() });
  } catch (error) {
    if (error?.name !== ABORT_ERROR_NAME) onCopyLinkClick();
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
  const canTryMove = columnIndex !== null && hasGuest(lastState) && !isMovePending;
  if (!canTryMove) return;

  const refusal = getMoveRefusal({ game: getGame(), columnIndex });
  if (refusal) {
    if (isOnColumnButton(event)) {
      renderMessage({ text: refusal, fallbackTone: MESSAGE_TONES.warning });
    }
    return;
  }
  if (!isOwnTurn()) return;

  const isFirstTap = isTouchTap && touchAimIndex !== columnIndex;
  if (isFirstTap) {
    touchAimIndex = columnIndex;
    showAim();
    showTouchHint();
    return;
  }

  const isSent = liveClient?.send({
    type: LIVE_MESSAGE_TYPES.play, column: getPositionNumber(columnIndex),
  });
  if (!isSent) {
    renderMessage({ text: MOVE_NOT_SENT_MESSAGE, fallbackTone: MESSAGE_TONES.warning });
    return;
  }
  isMovePending = true;
  touchAimIndex = null;
  showTouchHint();
};

/**
 * Follows the mouse or the pen over the play area, and shows the column under it once it changes.
 * @param {PointerEvent} event - The pointer entering or moving over the play area.
 */
const onPlayAreaPointerMove = (event) => {
  if (onAimPointerMove(event)) showAim();
};

/**
 * Runs a listener of the aim, then shows the column aimed at, which it may have changed.
 * @param {(event: Event) => void} listener - The listener of the aim.
 * @returns {(event: Event) => void} The listener to add to the control panel.
 */
const thenShowAim = (listener) => (event) => {
  listener(event);
  showAim();
};

/**
 * Runs the action of the button of a message banner: send the failed request again, or start a
 * new online game.
 * @param {MouseEvent} event - The click, listened on the regions of the banners.
 */
const onBannerClick = (event) => {
  const actionElem = event.target.closest(SELECTORS.bannerAction);
  switch (actionElem?.dataset.action) {
    case MESSAGE_ACTIONS.retry:
      retryAction?.();
      break;
    case MESSAGE_ACTIONS.newGame:
      window.location.assign(NEW_ONLINE_GAME_PATH);
      break;
    default:
      break;
  }
};

/**
 * Sends a step of the rematch, one at a time, or explains that the socket is not open.
 * @param {string} action - The step, one of `REMATCH_ACTIONS`.
 * @returns {boolean} Whether the step was sent.
 */
const sendRematch = (action) => {
  if (isRematchPending) return false;

  const isSent = liveClient?.send({ type: LIVE_MESSAGE_TYPES.rematch, action }) ?? false;
  if (!isSent) {
    renderMessage({ text: REMATCH_NOT_SENT_MESSAGE, fallbackTone: MESSAGE_TONES.warning });
    return false;
  }
  isRematchPending = true;
  return true;
};

/**
 * Offers a rematch, unless the offer of the player already waits for its answer.
 * @param {MouseEvent} event - The click on « Proposer une revanche ».
 */
const onRematchClick = (event) => {
  const isWaiting = event.currentTarget.getAttribute('aria-disabled') === 'true';
  if (isWaiting) return;

  renderMessage({ text: '' });
  sendRematch(REMATCH_ACTIONS.offer);
};

/** Takes the offer of the player back, and gives the focus to the button that offers. */
const onCancelRematchClick = () => {
  if (sendRematch(REMATCH_ACTIONS.cancel)) {
    document.querySelector(ONLINE_SELECTORS.rematchButton)?.focus();
  }
};

/** Takes the offer of the opponent: the next round starts. */
const onAcceptRematchClick = () => sendRematch(REMATCH_ACTIONS.accept);

/** Turns the offer of the opponent down. */
const onDeclineRematchClick = () => sendRematch(REMATCH_ACTIONS.decline);

/** Forgets the seat that the player gives up, before the link leaves the page. */
const giveSeatUp = () => {
  isSeatGivenUp = true;
  forgetSeat({ code });
};

/**
 * Loads the page again when Back shows it from the cache of the browser after the player gave its
 * seat up: it would still show the game and the nickname of a seat that is gone.
 * @param {PageTransitionEvent} event - The page shown.
 */
const onPageShow = (event) => {
  if (event.persisted && isSeatGivenUp) reloadPage();
};

/**
 * Cancels the invitation of the host, whose link leads home at once: the server deletes the game,
 * or gives it to a guest who joined just before. Nothing waits for an answer nor says that the
 * message is lost, such as offline: the game then stays open until its deletion.
 */
const onCancelClick = () => {
  liveClient?.send({ type: LIVE_MESSAGE_TYPES.quit });
  liveClient?.stop();
  giveSeatUp();
};

/**
 * Gives the focus back to the control that opened the confirmation of the quit, or to « Quitter »
 * in the header when that control hid, such as in the dialog of an absent opponent.
 */
const focusQuitOpener = () => {
  const isOpenerShown = Boolean(quitOpenerElem?.isConnected)
    && !quitOpenerElem.closest('[hidden], dialog:not([open])');
  const focusElem = isOpenerShown
    ? quitOpenerElem
    : document.querySelector(ONLINE_SELECTORS.leaveButton);
  focusElem?.focus();
  quitOpenerElem = null;
};

/**
 * Opens the confirmation of the quit (screen 18), from the header or from the dialog of an absent
 * opponent, which closes first. Once the round is over, « Quitter » leads home without it (M2),
 * as « Retour à l’accueil » does.
 * @param {MouseEvent} event - The click on « Quitter ».
 */
const onOpenQuitClick = (event) => {
  if (!lastState) return;

  if (isGameOver(getGame())) {
    goTo(HOME_PATH);
    return;
  }

  quitOpenerElem = event.currentTarget;
  closeOpponentDialog();
  openQuitDialog(getQuitDialogText({ you: getYou(), players: lastState.players }));
};

/**
 * Gives the focus back once the browser closed the confirmation of the quit, such as on Escape.
 * The page gives it back itself when it closes the confirmation, before this event comes.
 */
const onQuitDialogClose = () => {
  if (quitOpenerElem === null) return;

  focusQuitOpener();
};

/** Closes the confirmation of the quit with « Rester »: the game goes on. */
const onStayClick = () => {
  closeQuitDialog();
  focusQuitOpener();
};

/**
 * Quits the game with « Quitter »: the server gives the round to the opponent, the page forgets
 * its seat, and the link leads home. When the socket is not open, the page stays, and says why.
 * @param {MouseEvent} event - The click on the link « Quitter ».
 */
const onConfirmQuitClick = (event) => {
  const isSent = liveClient?.send({ type: LIVE_MESSAGE_TYPES.quit }) ?? false;
  if (!isSent) {
    event.preventDefault();
    closeQuitDialog();
    focusQuitOpener();
    renderMessage({ text: QUIT_NOT_SENT_MESSAGE, fallbackTone: MESSAGE_TONES.warning });
    return;
  }

  liveClient.stop();
  liveClient = null;
  giveSeatUp();
};

/**
 * Starts the page from its address: `/online/new` creates a game, and `/p/{code}` opens the
 * game of the code, with the seat that this device holds in it, or as a visitor.
 */
const startPage = () => {
  const { pathname } = window.location;
  if (pathname === NEW_ONLINE_GAME_PATH) {
    createGame();
    return;
  }

  const isPlayPath = pathname.startsWith(PLAY_PATH_PREFIX);
  code = isPlayPath ? normalizeCode(pathname.slice(PLAY_PATH_PREFIX.length)) : null;
  if (code === null) {
    // The page loads on this view, so it reads as any page and the focus stays where it is.
    showView(ONLINE_VIEWS.unavailable);
    return;
  }

  const seat = readSeat({ code });
  if (seat) {
    connect(seat);
    return;
  }
  visitGame();
};

document.addEventListener('DOMContentLoaded', () => {
  watchErasing({ getSeatCode: () => code });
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
  document.querySelector(ONLINE_SELECTORS.joinForm).addEventListener('submit', onJoinSubmit);
  document.querySelector(ONLINE_SELECTORS.copyLinkButton).addEventListener('click', onCopyLinkClick);
  document.querySelector(ONLINE_SELECTORS.shareButton).addEventListener('click', onShareClick);
  document.querySelector(ONLINE_SELECTORS.resendLinkButton)
    .addEventListener('click', onResendLinkClick);
  document.querySelector(ONLINE_SELECTORS.cancelLink).addEventListener('click', onCancelClick);
  document.querySelectorAll(ONLINE_SELECTORS.openQuitButtons).forEach((buttonElem) => {
    buttonElem.addEventListener('click', onOpenQuitClick);
  });
  document.querySelector(ONLINE_SELECTORS.stayButton).addEventListener('click', onStayClick);
  document.querySelector(ONLINE_SELECTORS.confirmQuitLink)
    .addEventListener('click', onConfirmQuitClick);
  document.querySelector(ONLINE_SELECTORS.quitDialog).addEventListener('close', onQuitDialogClose);
  [
    [ONLINE_SELECTORS.rematchButton, onRematchClick],
    [ONLINE_SELECTORS.cancelRematchButton, onCancelRematchClick],
    [ONLINE_SELECTORS.acceptRematchButton, onAcceptRematchClick],
    [ONLINE_SELECTORS.declineRematchButton, onDeclineRematchClick],
  ].forEach(([selector, listener]) => {
    document.querySelector(selector).addEventListener('click', listener);
  });
  [GAME_MESSAGE_SLOTS, ...Object.values(ONLINE_MESSAGE_SLOTS)].forEach((slots) => {
    Object.values(slots).forEach((selector) => {
      document.querySelector(selector).addEventListener('click', onBannerClick);
    });
  });
  window.addEventListener('pageshow', onPageShow);
  watchNicknameField();
  watchBoardRoom(getNicknames);
  startPage();
});
