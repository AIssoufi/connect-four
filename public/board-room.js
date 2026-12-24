import {
  BOARD_GIVEN_HEIGHT_PROPERTY, BOARD_ROOM_PROBE_CLASS_NAME, LONG_NICKNAME_MIN_LENGTH,
  ONLINE_SELECTORS, SHORT_NICKNAME, UPRIGHT_PHONES_QUERY,
} from './online-constants.js';

/**
 * @param {string|null|undefined} nickname - The nickname of a player.
 * @returns {boolean} Whether it may take more room than the short one: a nickname of fewer
 *   characters may be wider, but not a part of the short one.
 */
const isLongNickname = (nickname) => {
  if (typeof nickname !== 'string') return false;

  const mayBeWider = [...nickname].length >= LONG_NICKNAME_MIN_LENGTH;
  return mayBeWider && !SHORT_NICKNAME.includes(nickname);
};

/**
 * Keeps the nicknames that may wrap a text on a phone held upright.
 * @param {Array<string|null|undefined>} [nicknames] - The nicknames of the players.
 * @returns {string[]} Those that may be wider than the short one, the longest first: a nickname
 *   that holds another one is then replaced whole.
 * @example getLongNicknames(['Al', 'Zoé', 'Alexandrine', null]) // ['Alexandrine', 'Zoé']
 */
export const getLongNicknames = (nicknames) => {
  if (!Array.isArray(nicknames)) return [];

  return nicknames
    .filter(isLongNickname)
    .sort((nicknameA, nicknameB) => nicknameB.length - nicknameA.length);
};

/**
 * Finds the height that the board gives up so that a long nickname pushes no button out of the
 * first screen: a button that is in it with a short nickname stays in it. The board gives nothing
 * for a button that a short nickname leaves out of the first screen too.
 * @param {object} [params] - What `measureButtons` read.
 * @param {number} params.screenHeight - The height of the first screen, in pixels.
 * @param {Array<{ bottom: number, shortBottom: number }>} params.buttons - The bottom of each
 *   button from the top of the page, with the nicknames of the players and with the short one.
 * @returns {number} The height, in pixels, 0 when every button is where it has to be, and for
 *   values that are no numbers.
 * @example
 * getGivenHeight({ screenHeight: 640, buttons: [{ bottom: 680, shortBottom: 616 }] }) // 40
 */
export const getGivenHeight = ({ screenHeight, buttons } = {}) => {
  if (!Array.isArray(buttons)) return 0;

  const missingHeights = buttons
    .filter(({ shortBottom }) => shortBottom <= screenHeight)
    .map(({ bottom }) => bottom - screenHeight)
    .filter(Number.isFinite);
  return Math.max(0, ...missingHeights);
};

/**
 * Writes the short nickname in place of each long one in every text of an element.
 * @param {object} params
 * @param {Element} params.elem - The element.
 * @param {string[]} params.longNicknames - The long nicknames, the longest first.
 */
const shortenTexts = ({ elem, longNicknames }) => {
  const walker = document.createTreeWalker(elem, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const textNode = walker.currentNode;
    textNode.data = longNicknames.reduce(
      (text, nickname) => text.replaceAll(nickname, SHORT_NICKNAME),
      textNode.data,
    );
  }
};

/**
 * Lays out a copy of the game that nobody sees nor hears, then measures it with the nicknames of
 * the players, and with the short one. The game itself does not change, so a screen reader has
 * nothing to announce.
 * @param {object} params
 * @param {HTMLElement} params.gameElem - The view of the game.
 * @param {string[]} params.longNicknames - The long nicknames, the longest first.
 * @returns {{ screenHeight: number, buttons: Array<{ bottom: number, shortBottom: number }> }}
 *   The height of the first screen and the bottoms of the buttons shown, for `getGivenHeight`.
 */
const measureButtons = ({ gameElem, longNicknames }) => {
  const probeElem = document.createElement('div');
  probeElem.className = BOARD_ROOM_PROBE_CLASS_NAME;
  probeElem.inert = true;
  const copyElem = gameElem.cloneNode(true);
  copyElem.style.removeProperty(BOARD_GIVEN_HEIGHT_PROPERTY);
  probeElem.append(copyElem);
  document.body.append(probeElem);

  const buttonElems = Array.from(copyElem.querySelectorAll(ONLINE_SELECTORS.roundEndButtons))
    .filter((buttonElem) => buttonElem.getClientRects().length > 0);
  const readBottoms = () => {
    const gameOffset = gameElem.offsetTop - copyElem.getBoundingClientRect().top;
    return buttonElems.map((elem) => elem.getBoundingClientRect().bottom + gameOffset);
  };
  const bottoms = readBottoms();
  shortenTexts({ elem: copyElem, longNicknames });
  const shortBottoms = readBottoms();
  const screenHeight = probeElem.getBoundingClientRect().height;
  probeElem.remove();

  const buttons = bottoms.map((bottom, index) => ({ bottom, shortBottom: shortBottoms[index] }));
  return { screenHeight, buttons };
};

/**
 * Makes the board give up the height that a long nickname takes at the end of a round, on a phone
 * held upright: its texts wrap there on more lines, above and under the board. Nothing changes
 * with short nicknames, on a wider screen, on a phone held sideways and while the round goes on.
 * @param {Array<string|null|undefined>} [nicknames] - The nicknames of the players.
 */
export const fitBoard = (nicknames) => {
  const gameElem = document.querySelector(ONLINE_SELECTORS.game);
  if (!gameElem) return;

  const isUprightPhone = Boolean(globalThis.matchMedia?.(UPRIGHT_PHONES_QUERY).matches);
  const longNicknames = getLongNicknames(nicknames);
  const needsMeasure = isUprightPhone && longNicknames.length > 0;
  const givenHeight = needsMeasure
    ? getGivenHeight(measureButtons({ gameElem, longNicknames })) : 0;

  if (givenHeight > 0) {
    gameElem.style.setProperty(BOARD_GIVEN_HEIGHT_PROPERTY, `${Math.ceil(givenHeight)}px`);
  } else {
    gameElem.style.removeProperty(BOARD_GIVEN_HEIGHT_PROPERTY);
  }
};

/**
 * Fits the board again each time that the texts around it take another height, and that the window
 * changes size. The browser calls the observer before it paints, so the player sees one size only.
 * @param {() => Array<string|null|undefined>} getNicknames - Reads the nicknames of the players.
 */
export const watchBoardRoom = (getNicknames) => {
  const fit = () => fitBoard(getNicknames());
  window.addEventListener('resize', fit);
  if (!globalThis.ResizeObserver) return;

  const observer = new ResizeObserver(fit);
  observer.observe(document.querySelector(ONLINE_SELECTORS.statusArea));
  observer.observe(document.querySelector(ONLINE_SELECTORS.rematchArea));
};
