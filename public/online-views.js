import { PLAYER_CLASS_SUFFIX, PLAYER_COLOR_NAMES, PLAYER_TOKEN_CLASS_SUFFIX } from './constants.js';
import {
  END_REASON_ATTRIBUTE, END_REASONS, ONLINE_CLASS_NAMES, ONLINE_SELECTORS, ONLINE_VIEW_ATTRIBUTE,
  ONLINE_VIEWS, PRESENCE_TEXTS, ROUND_RESULT_ATTRIBUTE, SEATS,
} from './online-constants.js';
import { setText } from './dom.js';
import {
  getCodeLabel, getConnectionTexts, getJoinTexts, getSeatName, getShownLink, isSeatOnline,
} from './online-texts.js';

/**
 * Shows or hides an element of the page, when the page has it.
 * @param {object} params
 * @param {string} params.selector - The selector of the element.
 * @param {boolean} params.isShown - Whether to show it.
 */
const toggleShown = ({ selector, isShown }) => {
  const elem = document.querySelector(selector);
  if (elem) elem.hidden = !isShown;
};

/**
 * Gives an element the class of one player, such as `red-player`, and takes those of the others
 * away.
 * @param {object} params
 * @param {Element|null} params.elem - The element, if the page has it.
 * @param {string} params.seat - The seat of the player, such as `red`.
 * @param {string} [params.suffix] - The end of the class, `-player` by default.
 */
const setPlayerClass = ({ elem, seat, suffix = PLAYER_CLASS_SUFFIX }) => {
  Object.keys(PLAYER_COLOR_NAMES).forEach((player) => {
    elem?.classList.toggle(`${player}${suffix}`, player === seat);
  });
};

/**
 * Shows one view of the page and hides the others, with the actions of its header: « Annuler »
 * on the invitation, « Quitter la partie » in the game. The view also goes on the `data-view`
 * attribute of the body, which the stylesheet reads.
 * @param {string} view - A view of `ONLINE_VIEWS`.
 */
export const showView = (view) => {
  document.body.setAttribute(ONLINE_VIEW_ATTRIBUTE, view);
  document.querySelectorAll(ONLINE_SELECTORS.views).forEach((viewElem) => {
    const isView = viewElem.dataset.viewName === view;
    viewElem.toggleAttribute('hidden', !isView);
  });
  toggleShown({ selector: ONLINE_SELECTORS.cancelLink, isShown: view === ONLINE_VIEWS.invite });
  toggleShown({ selector: ONLINE_SELECTORS.leaveButton, isShown: view === ONLINE_VIEWS.game });
};

/**
 * Shows the loading view, with what the page waits for.
 * @param {string} text - The text, such as `Connexion à la partie…`.
 */
export const showLoading = (text) => {
  setText({ selector: ONLINE_SELECTORS.loadingText, text });
  showView(ONLINE_VIEWS.loading);
};

/**
 * Fills the invitation that a guest sees: the host, whether they are online, and the nickname
 * that this device gave last.
 * @param {object} params
 * @param {object} [params.players] - The players, as `GET /online/{code}` gives them.
 * @param {string} params.nickname - The nickname to put in the field, empty for none.
 */
export const renderJoinView = ({ players, nickname }) => {
  const texts = getJoinTexts(players);
  const isHostOnline = isSeatOnline({ players, seat: SEATS.host });
  setText({ selector: ONLINE_SELECTORS.joinTitle, text: texts.title });
  setText({ selector: ONLINE_SELECTORS.joinDetail, text: texts.detail });
  setText({ selector: ONLINE_SELECTORS.joinHostName, text: texts.hostName });
  setText({
    selector: ONLINE_SELECTORS.joinHostPresence,
    text: isHostOnline ? PRESENCE_TEXTS.online : PRESENCE_TEXTS.offline,
  });
  document.querySelector(ONLINE_SELECTORS.joinHostPresence)
    ?.classList.toggle(ONLINE_CLASS_NAMES.offline, !isHostOnline);

  const inputElem = document.querySelector(ONLINE_SELECTORS.nicknameInput);
  if (inputElem) inputElem.value = nickname;
};

/**
 * Draws the tiles of a code, one per character, unless they show it already. A screen reader
 * reads the whole code from the name of the tiles.
 * @param {string} code - The code of the game.
 */
const renderCodeTiles = (code) => {
  const tilesElem = document.querySelector(ONLINE_SELECTORS.inviteCode);
  const isShown = !tilesElem || tilesElem.dataset.code === code;
  if (isShown) return;

  const tileElems = [...code].map((character) => {
    const tileElem = document.createElement('span');
    tileElem.className = ONLINE_CLASS_NAMES.codeTile;
    tileElem.textContent = character;
    return tileElem;
  });
  tilesElem.replaceChildren(...tileElems);
  tilesElem.dataset.code = code;
  tilesElem.setAttribute('aria-label', getCodeLabel(code));
};

/**
 * Fills the invitation that the host sends: the link, the code, and the host.
 * @param {object} params
 * @param {string} params.code - The code of the game.
 * @param {string} params.link - The link of the game.
 * @param {object} [params.players] - The players of the game.
 * @param {boolean} params.canShare - Whether the browser has a share sheet, which « Partager »
 *   opens.
 */
export const renderInviteView = ({
  code, link, players, canShare,
}) => {
  setText({ selector: ONLINE_SELECTORS.inviteLink, text: getShownLink(link) });
  renderCodeTiles(code);
  setText({
    selector: ONLINE_SELECTORS.inviteHostName,
    text: getSeatName({ players, seat: SEATS.host }),
  });
  toggleShown({ selector: ONLINE_SELECTORS.shareButton, isShown: canShare });
};

/**
 * Shows the state of the live connection: in the pill of the header, in the chip under the
 * board, and in a hidden status that screen readers announce. The pill and the chip take the
 * colors of a warning while a player is away.
 * @param {object} params
 * @param {string} params.status - The state of `LIVE_STATUSES`.
 * @param {string} [params.you] - The seat of the player, once the server gave it.
 * @param {object} [params.players] - The players of the game, from the last `state`.
 */
export const renderConnection = ({ status, you, players }) => {
  const texts = getConnectionTexts({ status, you, players });
  [
    [ONLINE_SELECTORS.connectionPill, texts.pill],
    [ONLINE_SELECTORS.connectionChip, texts.chip],
  ].forEach(([selector, text]) => {
    const elem = document.querySelector(selector);
    if (!elem) return;
    setText({ root: elem, selector: ONLINE_SELECTORS.connectionText, text });
    elem.classList.toggle(ONLINE_CLASS_NAMES.warning, texts.isWarning);
  });
  setText({ selector: ONLINE_SELECTORS.connectionStatus, text: texts.chip });
};

/**
 * Shows the pill that tells where the opponent aims, in their color, or hides it.
 * @param {object} params
 * @param {string} params.text - The text of the pill, empty to hide it.
 * @param {string} params.seat - The seat of the opponent, such as `red`.
 */
export const renderOpponentAim = ({ text, seat }) => {
  const pillElem = document.querySelector(ONLINE_SELECTORS.opponentAim);
  if (!pillElem) return;

  setPlayerClass({ elem: pillElem, seat });
  setText({ selector: ONLINE_SELECTORS.opponentAim, text });
  pillElem.hidden = text === '';
};

/**
 * Shows the hint for a touch screen under the board.
 * @param {string} text - The hint, empty for none.
 */
export const renderTouchHint = (text) => {
  setText({ selector: ONLINE_SELECTORS.touchHint, text });
};

/**
 * @param {string} selector - The selector of a dialog.
 * @returns {boolean} Whether the page has the dialog and it is open.
 */
export const isDialogOpen = (selector) => document.querySelector(selector)?.hasAttribute('open')
  ?? false;

/**
 * Opens a dialog as a modal one where the browser can, which keeps the focus inside and closes it
 * on Escape, unless it is open already or the page does not have it.
 * @param {string} selector - The selector of the dialog.
 */
const openDialog = (selector) => {
  const dialogElem = document.querySelector(selector);
  if (!dialogElem || isDialogOpen(selector)) return;

  if (typeof dialogElem.showModal === 'function') {
    dialogElem.showModal();
  } else {
    dialogElem.setAttribute('open', '');
  }
};

/**
 * Closes a dialog, when it is open.
 * @param {string} selector - The selector of the dialog.
 */
const closeDialog = (selector) => {
  if (!isDialogOpen(selector)) return;

  const dialogElem = document.querySelector(selector);
  if (typeof dialogElem.close === 'function') {
    dialogElem.close();
  } else {
    dialogElem.removeAttribute('open');
  }
};

/**
 * Opens the dialog that says that the opponent left.
 * @param {string} title - The title of the dialog, which names the opponent.
 */
export const openOpponentDialog = (title) => {
  if (isDialogOpen(ONLINE_SELECTORS.opponentDialog)) return;

  setText({ selector: ONLINE_SELECTORS.opponentDialogTitle, text: title });
  openDialog(ONLINE_SELECTORS.opponentDialog);
};

/** Closes the dialog that says that the opponent left, when it is open. */
export const closeOpponentDialog = () => closeDialog(ONLINE_SELECTORS.opponentDialog);

/**
 * Opens the confirmation of the quit (screen 18), a bottom sheet on a narrow screen.
 * @param {string} text - Its text, which names the opponent.
 */
export const openQuitDialog = (text) => {
  setText({ selector: ONLINE_SELECTORS.quitDialogText, text });
  openDialog(ONLINE_SELECTORS.quitDialog);
};

/** Closes the confirmation of the quit, when it is open. */
export const closeQuitDialog = () => closeDialog(ONLINE_SELECTORS.quitDialog);

/**
 * Names why the round ended on the body, which the stylesheet reads, such as to show the end of
 * a game that a player quit, under an icon in the color of the winner.
 * @param {object} [game] - The game of the `state` message, whose `endReason` is one of
 *   `END_REASONS`; any other value, such as `null` while the round goes on, takes the
 *   attribute away.
 */
export const renderEndReason = (game) => {
  const endReason = game?.endReason;
  const isKnownReason = Object.values(END_REASONS).includes(endReason);
  if (isKnownReason) {
    document.body.setAttribute(END_REASON_ATTRIBUTE, endReason);
  } else {
    document.body.removeAttribute(END_REASON_ATTRIBUTE);
  }
  setPlayerClass({
    elem: document.querySelector(ONLINE_SELECTORS.forfeitIcon),
    seat: game?.winner,
  });
};

/**
 * Names the result of the round on the body, which the stylesheet reads, such as to show the
 * trophy of a win.
 * @param {string|null} result - A result of `ROUND_RESULTS`, or `null` while the round goes on.
 */
export const renderRoundResult = (result) => {
  if (result) {
    document.body.setAttribute(ROUND_RESULT_ATTRIBUTE, result);
  } else {
    document.body.removeAttribute(ROUND_RESULT_ATTRIBUTE);
  }
};

/**
 * Shows the score pill, the player first, each dot in the color of the seat, or hides it.
 * @param {object|null} texts - The texts of `getScoreTexts`, or `null` to hide the pill.
 */
export const renderScore = (texts) => {
  const pillElem = document.querySelector(ONLINE_SELECTORS.scorePill);
  if (!pillElem) return;

  pillElem.hidden = texts === null;
  if (texts === null) return;

  pillElem.setAttribute('aria-label', texts.label);
  setText({ selector: ONLINE_SELECTORS.scoreValue, text: texts.value });
  [
    [ONLINE_SELECTORS.scoreYou, ONLINE_SELECTORS.scoreYouName, texts.you],
    [ONLINE_SELECTORS.scoreOpponent, ONLINE_SELECTORS.scoreOpponentName, texts.opponent],
  ].forEach(([selector, nameSelector, player]) => {
    setPlayerClass({ elem: document.querySelector(selector), seat: player.seat });
    setText({ selector: nameSelector, text: player.name });
  });
};

/**
 * Shows the end of a round: the offer of the opponent, with « Accepter » and « Non merci », or
 * else « Proposer une revanche », which says that it waits for the opponent once the player
 * offered, next to « Annuler ».
 * @param {object} params
 * @param {{ buttonText: string, isWaiting: boolean, note: string }} params.texts - The texts of
 *   `getRematchTexts`.
 * @param {{ title: string, text: string, seat: string } | null} params.offer - The offer of the
 *   opponent, from `getRematchOffer`, or `null` for none.
 */
export const renderRematch = ({ texts, offer }) => {
  const hasOffer = offer !== null;
  toggleShown({ selector: ONLINE_SELECTORS.endActions, isShown: !hasOffer });
  toggleShown({ selector: ONLINE_SELECTORS.rematchOffer, isShown: hasOffer });
  toggleShown({ selector: ONLINE_SELECTORS.cancelRematchButton, isShown: texts.isWaiting });
  setText({ selector: ONLINE_SELECTORS.rematchButtonLabel, text: texts.buttonText });
  setText({ selector: ONLINE_SELECTORS.rematchNote, text: texts.note });
  document.querySelector(ONLINE_SELECTORS.rematchButton)
    ?.setAttribute('aria-disabled', String(texts.isWaiting));
  if (!hasOffer) return;

  setText({ selector: ONLINE_SELECTORS.rematchOfferTitle, text: offer.title });
  setText({ selector: ONLINE_SELECTORS.rematchOfferText, text: offer.text });
  setPlayerClass({
    elem: document.querySelector(ONLINE_SELECTORS.rematchOfferToken),
    seat: offer.seat,
    suffix: PLAYER_TOKEN_CLASS_SUFFIX,
  });
};
