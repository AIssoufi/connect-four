/**
 * The components that the page of the components shows, each in its states (step 11.1 of
 * `docs/design/roadmap.md`), in the order of the roadmap. A state names the page it comes from,
 * whose stylesheets and icons draw it, and builds its elements with the modules that build them on
 * that page, or takes them from the page itself when no module builds them.
 */
import { buildBanner, getMessageBanner } from './banner.js';
import { buildBoardPicture, readBoardPicture } from './board-picture.js';
import { renderCodeEntry } from './code-entry.js';
import { DEFAULT_COMPUTER_SETTINGS } from './computer-constants.js';
import { buildLevelCards, buildSegmentedControl } from './computer-setup.js';
import { getComputerCardTexts } from './computer-texts.js';
import {
  CONNECTION_ERROR_MESSAGE, GAME_OVER_MESSAGE, GAME_STATE_ATTRIBUTE, GAME_STATES, HEADER_PAGES,
  PLAYER_COLOR_NAMES, PLAYER_TOKEN_CLASS_SUFFIX, RULES_OPENER_SELECTOR, RULES_STEPS, SELECTORS,
  TOKEN_CLASS_NAME, TOO_MANY_STARTS_MESSAGE,
} from './constants.js';
import {
  DESIGN_CODES, DESIGN_LAYOUTS, DESIGN_NICKNAME, DESIGN_PART_SELECTORS, DESIGN_PLAYERS,
  DESIGN_PLAYING_ROWS, DESIGN_SELECTORS, SITE_HEADER_CLASS_NAME,
} from './design-constants.js';
import { createElem, setText } from './dom.js';
import { buildHeader } from './header.js';
import {
  CODE_PAGE_SELECTORS, LIVE_STATUSES, ONLINE_SELECTORS, ONLINE_VIEW_ATTRIBUTE, ONLINE_VIEWS, SEATS,
} from './online-constants.js';
import { renderOnlinePlayerCards } from './online-players.js';
import { getQuitDialogText } from './online-texts.js';
import { renderConnection } from './online-views.js';
import { renderCardsFromTexts } from './players.js';
import { getPlayerCardTexts } from './texts.js';

/** The players, red first. */
const PLAYERS = Object.keys(PLAYER_COLOR_NAMES);
const [RED, YELLOW] = PLAYERS;

/** A game being played, red to play. */
const PLAYING_GAME = {
  board: readBoardPicture(DESIGN_PLAYING_ROWS),
  players: PLAYERS,
  lastPlayerWhoPlayed: YELLOW,
  state: GAME_STATES.playing,
};

/** A game that red won, with the second board of the rules. */
const WON_GAME = {
  board: readBoardPicture(RULES_STEPS[1].picture.rows),
  players: PLAYERS,
  lastPlayerWhoPlayed: RED,
  state: GAME_STATES.won,
  winner: RED,
};

/** The players of the online examples, yellow away. */
const AWAY_PLAYERS = { ...DESIGN_PLAYERS, [YELLOW]: { ...DESIGN_PLAYERS[YELLOW], online: false } };

/**
 * Takes a part of a page, as the page holds it, for a state: without `hidden`, which a script of
 * the page removes, and without `autofocus`, so that the state never takes the focus of the page.
 * @param {object} params
 * @param {Document|null|undefined} params.source - The page, as `DOMParser` read it.
 * @param {string} params.selector - The selector of the part.
 * @returns {Element|null} A copy of the part for this document, or `null` when the page has none.
 */
export const takePart = ({ source, selector }) => {
  const partElem = source?.querySelector(selector);
  if (!partElem) return null;

  const copyElem = document.importNode(partElem, true);
  copyElem.removeAttribute('hidden');
  [copyElem, ...copyElem.querySelectorAll(DESIGN_SELECTORS.focusTaker)].forEach((elem) => {
    elem.removeAttribute('autofocus');
  });
  return copyElem;
};

/**
 * Puts elements in a box, which the renderers of the page fill as they fill the page.
 * @param {...Element} elems - The elements.
 * @returns {HTMLDivElement} The box.
 */
const wrap = (...elems) => {
  const boxElem = createElem({ tagName: 'div' });
  boxElem.append(...elems);
  return boxElem;
};

/**
 * Builds the header of a page, as `header.js` fills it, with the action of the page shown.
 * @param {object} params
 * @param {string} params.page - The page, from `HEADER_PAGES`.
 * @param {string} [params.action] - The selector of the action that the page shows, hidden until
 *   then.
 * @returns {HTMLElement} The header.
 */
const buildPageHeader = ({ page, action }) => {
  const headerElem = createElem({ tagName: 'header', className: SITE_HEADER_CLASS_NAME });
  headerElem.append(...buildHeader({ page }));
  if (action) headerElem.querySelector(action)?.removeAttribute('hidden');
  return headerElem;
};

/**
 * Builds the header of the page of an online game in one of its views, with its presence pill.
 * @param {object} params
 * @param {string} params.view - The view, from `ONLINE_VIEWS`.
 * @param {string} params.action - The selector of the action of the view.
 * @param {object} params.players - The players of the game.
 * @returns {HTMLDivElement} The header, in a box that names the view as the body of the page does.
 */
const buildOnlineHeader = ({ view, action, players }) => {
  const viewElem = wrap(buildPageHeader({ page: HEADER_PAGES.online, action }));
  viewElem.setAttribute(ONLINE_VIEW_ATTRIBUTE, view);
  renderConnection({
    status: LIVE_STATUSES.live, you: SEATS.host, players, root: viewElem,
  });
  return viewElem;
};

/**
 * Builds a player card from the cards of a page, filled by the renderer of that page.
 * @param {object} params
 * @param {Document|null|undefined} params.source - The page.
 * @param {string} params.player - The player of the card, such as `red`.
 * @param {(root: HTMLElement) => void} params.render - Fills the cards of a box.
 * @returns {HTMLDivElement|null} The card in a box, or `null` when the page has no such card.
 */
const buildCard = ({ source, player, render }) => {
  const cardElem = takePart({ source, selector: `${SELECTORS.playerCard}[data-player="${player}"]` });
  if (!cardElem) return null;

  const boxElem = wrap(cardElem);
  render(boxElem);
  return boxElem;
};

/**
 * Fills the cards of a box as the page of a local game does.
 * @param {object} game - The game.
 * @returns {(root: HTMLElement) => void} The renderer.
 */
const renderLocalCards = (game) => (root) => {
  renderCardsFromTexts({ game, getTexts: getPlayerCardTexts, root });
};

/**
 * Fills the cards of a box as the page of a game against the computer does, red being the
 * player.
 * @param {HTMLElement} root - The box.
 */
const renderComputerCards = (root) => {
  renderCardsFromTexts({
    game: PLAYING_GAME,
    getTexts: getComputerCardTexts({ you: RED, level: DEFAULT_COMPUTER_SETTINGS.level }),
    root,
  });
};

/**
 * Fills the cards of a box as the page of an online game does, red being the player. The box
 * stands for the body of the page during the game and takes its state, since the look of an
 * offline card holds while the game goes on only (M16).
 * @param {object} players - The players of the game.
 * @returns {(root: HTMLElement) => void} The renderer.
 */
const renderOnlineCards = (players) => (root) => {
  root.setAttribute(GAME_STATE_ATTRIBUTE, PLAYING_GAME.state);
  renderOnlinePlayerCards({
    game: PLAYING_GAME, you: RED, players, root,
  });
};

/**
 * Builds a token of a player, as the cards and the status draw it.
 * @param {string} player - The player, such as `red`.
 * @returns {HTMLSpanElement} The token.
 */
const buildToken = (player) => {
  const tokenElem = createElem({
    tagName: 'span', className: `${TOKEN_CLASS_NAME} ${player}${PLAYER_TOKEN_CLASS_SUFFIX}`,
  });
  tokenElem.setAttribute('aria-hidden', 'true');
  return tokenElem;
};

/**
 * Builds the banner of a message, in the tone and with the button that the game gives it.
 * @param {string} text - The message.
 * @returns {HTMLDivElement} The banner.
 */
const buildMessageBanner = (text) => buildBanner({ text, ...getMessageBanner({ text }) });

/**
 * Takes the confirmation of the quit from the page of an online game, open, with its text.
 * @param {Document|null|undefined} source - The page.
 * @returns {HTMLDialogElement|null} The dialog, or `null` when the page has none.
 */
const buildQuitDialog = (source) => {
  const dialogElem = takePart({ source, selector: ONLINE_SELECTORS.quitDialog });
  if (!dialogElem) return null;

  setText({
    root: dialogElem,
    selector: ONLINE_SELECTORS.quitDialogText,
    text: getQuitDialogText({ you: SEATS.host, players: DESIGN_PLAYERS }),
  });
  dialogElem.setAttribute('open', '');
  return dialogElem;
};

/**
 * Checks the radio button of a value in a group.
 * @param {object} params
 * @param {HTMLElement} params.root - The group.
 * @param {string} params.value - The value.
 * @returns {HTMLElement} The group.
 */
const checkValue = ({ root, value }) => {
  const inputElem = root.querySelector(`input[value="${value}"]`);
  if (inputElem) inputElem.checked = true;
  return root;
};

/**
 * Takes the primary button « Rejoindre » of the page of a code, in one of its two states.
 * @param {object} params
 * @param {Document|null|undefined} params.source - The page.
 * @param {boolean} params.isDisabled - Whether the code is not whole yet.
 * @returns {Element|null} The button, or `null` when the page has none.
 */
const buildJoinButton = ({ source, isDisabled }) => {
  const buttonElem = takePart({ source, selector: CODE_PAGE_SELECTORS.submitButton });
  buttonElem?.setAttribute('aria-disabled', String(isDisabled));
  return buttonElem;
};

/**
 * Takes the nickname field of an invitation, empty or filled.
 * @param {object} params
 * @param {Document|null|undefined} params.source - The page.
 * @param {string} params.value - What the field holds.
 * @returns {Element|null} The field with its label, or `null` when the page has none.
 */
const buildNicknameField = ({ source, value }) => {
  const fieldElem = takePart({ source, selector: DESIGN_PART_SELECTORS.nicknameField });
  const inputElem = fieldElem?.querySelector(ONLINE_SELECTORS.nicknameInput);
  if (inputElem) inputElem.value = value;
  return fieldElem;
};

/**
 * Takes the code tiles of the page of a code, showing a code.
 * @param {object} params
 * @param {Document|null|undefined} params.source - The page.
 * @param {string} params.code - The code, possibly not whole yet.
 * @returns {Element|null} The tiles and their field, or `null` when the page has none.
 */
const buildCodeEntry = ({ source, code }) => {
  const entryElem = takePart({ source, selector: DESIGN_PART_SELECTORS.codeEntry });
  if (entryElem) renderCodeEntry({ code, root: entryElem });
  return entryElem;
};

/**
 * The components and their states, in the order of the roadmap: each with the id of its anchor,
 * its name and the width of its states, from `DESIGN_LAYOUTS`. Each state names its page, from
 * `DESIGN_PAGES`, and builds its elements from that page, as `DOMParser` read it.
 * @type {Array<{ id: string, name: string, layout: string, states: Array<{ name: string,
 *   page: string, build: (source: Document|null|undefined) => Element|null }> }>}
 */
export const DESIGN_SECTIONS = [
  {
    id: 'header',
    name: 'Header',
    layout: DESIGN_LAYOUTS.full,
    states: [
      { name: 'No action', page: 'home', build: () => buildPageHeader({ page: HEADER_PAGES.home }) },
      { name: 'New game', page: 'local', build: () => buildPageHeader({ page: HEADER_PAGES.local }) },
      {
        name: 'Cancel',
        page: 'online',
        build: () => buildOnlineHeader({
          view: ONLINE_VIEWS.invite, action: ONLINE_SELECTORS.cancelLink, players: DESIGN_PLAYERS,
        }),
      },
      {
        name: 'Quit, live',
        page: 'online',
        build: () => buildOnlineHeader({
          view: ONLINE_VIEWS.game, action: ONLINE_SELECTORS.leaveButton, players: DESIGN_PLAYERS,
        }),
      },
      {
        name: 'Quit, opponent away',
        page: 'online',
        build: () => buildOnlineHeader({
          view: ONLINE_VIEWS.game, action: ONLINE_SELECTORS.leaveButton, players: AWAY_PLAYERS,
        }),
      },
    ],
  },
  {
    id: 'buttons',
    name: 'Buttons',
    layout: DESIGN_LAYOUTS.inline,
    states: [
      { name: 'Primary', page: 'code', build: (source) => buildJoinButton({ source, isDisabled: false }) },
      {
        name: 'Secondary',
        page: 'online',
        build: (source) => takePart({ source, selector: DESIGN_PART_SELECTORS.secondaryButton }),
      },
      {
        name: 'Ghost',
        page: 'home',
        build: () => buildPageHeader({ page: HEADER_PAGES.home })
          .querySelector(RULES_OPENER_SELECTOR),
      },
      {
        name: 'Icon',
        page: 'online',
        build: (source) => takePart({ source, selector: ONLINE_SELECTORS.shareButton }),
      },
      {
        name: 'Danger',
        page: 'online',
        build: (source) => takePart({ source, selector: ONLINE_SELECTORS.confirmQuitLink }),
      },
      { name: 'Disabled', page: 'code', build: (source) => buildJoinButton({ source, isDisabled: true }) },
    ],
  },
  {
    id: 'token',
    name: 'Token',
    layout: DESIGN_LAYOUTS.inline,
    states: [
      { name: 'Red', page: 'local', build: () => buildToken(RED) },
      { name: 'Yellow', page: 'local', build: () => buildToken(YELLOW) },
    ],
  },
  {
    id: 'player-card',
    name: 'Player card',
    layout: DESIGN_LAYOUTS.card,
    states: [
      {
        name: 'Waiting',
        page: 'local',
        build: (source) => buildCard({
          source, player: YELLOW, render: renderLocalCards(PLAYING_GAME),
        }),
      },
      {
        name: 'To play',
        page: 'local',
        build: (source) => buildCard({
          source, player: RED, render: renderLocalCards(PLAYING_GAME),
        }),
      },
      {
        name: 'Winner',
        page: 'local',
        build: (source) => buildCard({ source, player: RED, render: renderLocalCards(WON_GAME) }),
      },
      {
        name: 'You',
        page: 'computer',
        build: (source) => buildCard({ source, player: RED, render: renderComputerCards }),
      },
      {
        name: 'Computer',
        page: 'computer',
        build: (source) => buildCard({ source, player: YELLOW, render: renderComputerCards }),
      },
      {
        name: 'Online',
        page: 'online',
        build: (source) => buildCard({
          source, player: YELLOW, render: renderOnlineCards(DESIGN_PLAYERS),
        }),
      },
      {
        name: 'Offline',
        page: 'online',
        build: (source) => buildCard({
          source, player: YELLOW, render: renderOnlineCards(AWAY_PLAYERS),
        }),
      },
    ],
  },
  {
    id: 'board',
    name: 'Board',
    layout: DESIGN_LAYOUTS.wide,
    states: [
      { name: 'Aimed', page: 'local', build: () => buildBoardPicture(RULES_STEPS[0].picture) },
      { name: 'Won', page: 'local', build: () => buildBoardPicture(RULES_STEPS[1].picture) },
      { name: 'Full', page: 'local', build: () => buildBoardPicture(RULES_STEPS[2].picture) },
    ],
  },
  {
    id: 'banner',
    name: 'Banner',
    layout: DESIGN_LAYOUTS.wide,
    states: [
      { name: 'Warning', page: 'local', build: () => buildMessageBanner(TOO_MANY_STARTS_MESSAGE) },
      { name: 'Danger', page: 'local', build: () => buildMessageBanner(CONNECTION_ERROR_MESSAGE) },
      { name: 'Info', page: 'local', build: () => buildMessageBanner(GAME_OVER_MESSAGE) },
    ],
  },
  {
    id: 'dialog',
    name: 'Dialog',
    layout: DESIGN_LAYOUTS.wide,
    states: [{ name: 'Quit confirmation', page: 'online', build: buildQuitDialog }],
  },
  {
    id: 'mode-list',
    name: 'Mode list',
    layout: DESIGN_LAYOUTS.wide,
    states: [{
      name: 'Default',
      page: 'home',
      build: (source) => takePart({ source, selector: DESIGN_PART_SELECTORS.modeList }),
    }],
  },
  {
    id: 'level-cards',
    name: 'Level cards',
    layout: DESIGN_LAYOUTS.wide,
    states: [{
      name: 'One checked',
      page: 'computer',
      build: () => checkValue({ root: buildLevelCards(), value: DEFAULT_COMPUTER_SETTINGS.level }),
    }],
  },
  {
    id: 'segmented-control',
    name: 'Segmented control',
    layout: DESIGN_LAYOUTS.wide,
    states: [{
      name: 'One checked',
      page: 'computer',
      build: () => checkValue({
        root: buildSegmentedControl(), value: DEFAULT_COMPUTER_SETTINGS.first,
      }),
    }],
  },
  {
    id: 'input',
    name: 'Input',
    layout: DESIGN_LAYOUTS.wide,
    states: [
      { name: 'Empty', page: 'online', build: (source) => buildNicknameField({ source, value: '' }) },
      {
        name: 'Filled',
        page: 'online',
        build: (source) => buildNicknameField({ source, value: DESIGN_NICKNAME }),
      },
    ],
  },
  {
    id: 'code-tiles',
    name: 'Code tiles',
    layout: DESIGN_LAYOUTS.wide,
    states: [
      { name: 'Empty', page: 'code', build: (source) => buildCodeEntry({ source, code: DESIGN_CODES.empty }) },
      {
        name: 'Typing',
        page: 'code',
        build: (source) => buildCodeEntry({ source, code: DESIGN_CODES.typing }),
      },
      {
        name: 'Complete',
        page: 'code',
        build: (source) => buildCodeEntry({ source, code: DESIGN_CODES.complete }),
      },
    ],
  },
];
