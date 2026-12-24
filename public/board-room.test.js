// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import {
  fitBoard, getGivenHeight, getLongNicknames, watchBoardRoom,
} from './board-room.js';
import {
  BOARD_GIVEN_HEIGHT_PROPERTY, BOARD_ROOM_PROBE_CLASS_NAME, UPRIGHT_PHONES_QUERY,
} from './online-constants.js';

/** The longest nickname that the server takes. */
const LONG_NICKNAME = 'Maximilienne-Augusta';

/** The height of the first screen of the tests, in pixels. */
const SCREEN_HEIGHT = 640;

/** How much one character of the title of the tests pushes the buttons down, in pixels. */
const CHARACTER_HEIGHT = 10;

/** The bottom of the button of the tests under an empty title, in pixels. */
const BUTTON_BOTTOM = 500;

/** The end of a round on the page of an online game, with the title that names the winner. */
const GAME_HTML = `
  <main id="game">
    <div class="game-status"><h1 class="status-title"></h1></div>
    <div id="rematch-area">
      <div class="end-buttons">
        <a class="end-button" href="/">Retour</a>
        <button class="end-button" hidden>Annuler</button>
      </div>
    </div>
  </main>`;

/** @returns {HTMLElement} The view of the game. */
const getGameElem = () => document.querySelector('#game');

/** @returns {string} The height that the board gives up, empty when it gives up none. */
const readGivenHeight = () => getGameElem().style.getPropertyValue(BOARD_GIVEN_HEIGHT_PROPERTY);

/** @param {string} title - The title of the game. */
const showTitle = (title) => {
  document.querySelector('.status-title').textContent = title;
};

/** The size of a phone held upright, in pixels. */
const UPRIGHT_PHONE = { width: 390, height: 844 };

/**
 * Answers the media queries of the page as a screen does, which jsdom does not.
 * @param {object} params
 * @param {number} params.width - The width of the screen, in pixels.
 * @param {number} params.height - Its height, in pixels.
 */
const stubScreen = ({ width, height }) => {
  vi.stubGlobal('matchMedia', (query) => {
    const maxWidth = Number(/\(max-width: (\d+)px\)/.exec(query)?.[1] ?? Infinity);
    const isPortrait = height >= width;
    const takesOrientation = isPortrait || !query.includes('(orientation: portrait)');
    return { matches: width <= maxWidth && takesOrientation };
  });
};

/** Lays the page out, which jsdom does not: each character of the title pushes the button down. */
const stubLayout = () => {
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function getClientRects() {
    return this.hidden ? [] : [{}];
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function getBox() {
    if (this.className === BOARD_ROOM_PROBE_CLASS_NAME) return { top: 0, height: SCREEN_HEIGHT };
    if (this.id === 'game') return { top: 0 };

    const title = this.closest('#game').querySelector('.status-title').textContent;
    return { bottom: BUTTON_BOTTOM + title.length * CHARACTER_HEIGHT };
  });
};

beforeEach(() => {
  document.body.innerHTML = GAME_HTML;
  stubScreen(UPRIGHT_PHONE);
  stubLayout();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('getLongNicknames', () => {
  it('keeps the nicknames of 3 characters or more, the longest first', () => {
    expect(getLongNicknames(['WW', 'WWW', LONG_NICKNAME, 'Karima', 'WWWW']))
      .toEqual([LONG_NICKNAME, 'Karima', 'WWWW', 'WWW']);
  });

  it.each(['Karim', 'Kari', 'rim'])('leaves out %s, no wider than the short nickname', (nickname) => {
    expect(getLongNicknames([nickname, LONG_NICKNAME])).toEqual([LONG_NICKNAME]);
  });

  it('counts an emoji as one character', () => {
    expect(getLongNicknames(['🎲🎲', '🎲🎲🎲'])).toEqual(['🎲🎲🎲']);
  });

  it('leaves the list that it takes as it is', () => {
    const nicknames = ['Karima', LONG_NICKNAME];
    getLongNicknames(nicknames);
    expect(nicknames).toEqual(['Karima', LONG_NICKNAME]);
  });

  it.each([
    ['no nickname', []],
    ['players without a nickname', [null, undefined, '']],
    ['values that are no text', [123456, {}]],
    ['no list', undefined],
    ['null', null],
    ['a text', LONG_NICKNAME],
  ])('gives an empty list for %s', (name, nicknames) => {
    expect(getLongNicknames(nicknames)).toEqual([]);
  });
});

describe('getGivenHeight', () => {
  it('gives the height that the nickname pushes out of the first screen', () => {
    const buttons = [{ bottom: 680, shortBottom: 616 }];
    expect(getGivenHeight({ screenHeight: SCREEN_HEIGHT, buttons })).toBe(40);
  });

  it.each([
    ['ends one pixel under the first screen', { bottom: 641, shortBottom: 616 }, 1],
    ['ends at the bottom of the first screen', { bottom: 640, shortBottom: 616 }, 0],
    ['ends one pixel above it', { bottom: 639, shortBottom: 616 }, 0],
    ['just holds in it with a short nickname', { bottom: 680, shortBottom: 640 }, 40],
    ['is out of it with a short nickname too', { bottom: 680, shortBottom: 641 }, 0],
  ])('looks at a button that %s', (name, button, expected) => {
    expect(getGivenHeight({ screenHeight: SCREEN_HEIGHT, buttons: [button] })).toBe(expected);
  });

  it('keeps every button that a short nickname leaves in the first screen, and only those', () => {
    const buttons = [
      { bottom: 650, shortBottom: 570 },
      { bottom: 710, shortBottom: 630 },
      { bottom: 780, shortBottom: 690 },
    ];
    expect(getGivenHeight({ screenHeight: SCREEN_HEIGHT, buttons })).toBe(70);
  });

  it.each([
    ['no button', { screenHeight: SCREEN_HEIGHT, buttons: [] }],
    ['no list of buttons', { screenHeight: SCREEN_HEIGHT }],
    ['nothing', undefined],
    ['a screen without a height', { buttons: [{ bottom: 680, shortBottom: 616 }] }],
    ['bottoms that are no numbers', { screenHeight: SCREEN_HEIGHT, buttons: [{ bottom: NaN, shortBottom: 616 }, {}] }],
  ])('gives 0 for %s', (name, params) => {
    expect(getGivenHeight(params)).toBe(0);
  });
});

describe('fitBoard', () => {
  it('makes the board give up the height that a long nickname takes', () => {
    showTitle(LONG_NICKNAME);
    fitBoard(['Karim', LONG_NICKNAME]);
    expect(readGivenHeight()).toBe('60px');
  });

  it('follows the phones held upright, which are under 600 px wide', () => {
    expect(UPRIGHT_PHONES_QUERY).toBe('(max-width: 599px) and (orientation: portrait)');
  });

  it.each([
    ['320 px wide', { width: 320, height: 568 }, '60px'],
    ['360 px wide', { width: 360, height: 640 }, '60px'],
    ['599 px wide', { width: 599, height: 900 }, '60px'],
    ['600 px wide', { width: 600, height: 900 }, ''],
    ['held sideways', { width: 844, height: 390 }, ''],
    ['held sideways, under 600 px wide', { width: 568, height: 320 }, ''],
  ])('on a screen %s, gives the height only when it is a phone held upright', (name, screen, givenHeight) => {
    stubScreen(screen);
    showTitle(LONG_NICKNAME);
    fitBoard([LONG_NICKNAME]);
    expect(readGivenHeight()).toBe(givenHeight);
  });

  it('shortens the nicknames of both players to know where the buttons have to be', () => {
    showTitle(`${LONG_NICKNAME}Alexandrine`); // 500 px + 31 characters, or 10 with short ones
    fitBoard(['Alexandrine', LONG_NICKNAME]);
    expect(readGivenHeight()).toBe('170px');
  });

  it('leaves the game as it is, and no copy of it in the page', () => {
    showTitle(LONG_NICKNAME);
    fitBoard([LONG_NICKNAME]);
    expect(document.querySelector('.status-title').textContent).toBe(LONG_NICKNAME);
    expect(document.querySelectorAll('.status-title')).toHaveLength(1);
    expect(document.querySelector(`.${BOARD_ROOM_PROBE_CLASS_NAME}`)).toBeNull();
  });

  it('measures the game without the height that the board already gives up', () => {
    showTitle(LONG_NICKNAME);
    const givenHeights = [];
    Element.prototype.getClientRects.mockImplementation(function getClientRects() {
      givenHeights.push(this.closest('#game').style.getPropertyValue(BOARD_GIVEN_HEIGHT_PROPERTY));
      return [{}];
    });
    fitBoard([LONG_NICKNAME]);
    fitBoard([LONG_NICKNAME]);
    expect(new Set(givenHeights)).toEqual(new Set(['']));
    expect(readGivenHeight()).toBe('60px');
  });

  it('replaces whole a nickname that holds the one of the other player', () => {
    showTitle('AlexandraAlexandraB');
    fitBoard(['Alexandra', 'AlexandraAlexandraB']);
    expect(readGivenHeight()).toBe('50px');
  });

  it('keeps the buttons where the short nickname leaves them, however wide the letters are', () => {
    Element.prototype.getBoundingClientRect.mockImplementation(function getBox() {
      if (this.className === BOARD_ROOM_PROBE_CLASS_NAME) return { top: 0, height: SCREEN_HEIGHT };
      const isWide = this.closest('#game').querySelector('.status-title').textContent.includes('W');
      return { top: 0, bottom: isWide ? 664 : 632 };
    });
    showTitle('WWWWW');
    fitBoard(['WWWWW']);
    expect(readGivenHeight()).toBe('24px');
  });

  it.each([
    ['with short nicknames', () => fitBoard(['Karim', 'Al'])],
    ['without nicknames', () => fitBoard([null, undefined])],
    ['before the players are known', () => fitBoard([])],
    ['without a list', () => fitBoard()],
    ['while the round goes on, without its buttons', () => {
      document.querySelector('.end-buttons').remove();
      fitBoard([LONG_NICKNAME]);
    }],
    ['on a wider screen', () => {
      stubScreen({ width: 1280, height: 800 });
      fitBoard([LONG_NICKNAME]);
    }],
    ['in a browser without media queries', () => {
      vi.stubGlobal('matchMedia', undefined);
      fitBoard([LONG_NICKNAME]);
    }],
  ])('gives the board its height back %s', (name, fit) => {
    showTitle(LONG_NICKNAME);
    getGameElem().style.setProperty(BOARD_GIVEN_HEIGHT_PROPERTY, '60px');
    fit();
    expect(readGivenHeight()).toBe('');
  });

  it('does nothing on a page without a game', () => {
    document.body.innerHTML = '';
    expect(() => fitBoard([LONG_NICKNAME])).not.toThrow();
  });
});

describe('watchBoardRoom', () => {
  it('fits the board when a text around it changes height', () => {
    const observed = [];
    let notify;
    vi.stubGlobal('ResizeObserver', vi.fn(function ResizeObserver(callback) {
      notify = callback;
      this.observe = (elem) => observed.push(elem.id || elem.className);
    }));
    watchBoardRoom(() => [LONG_NICKNAME]);
    expect(observed).toEqual(['game-status', 'rematch-area']);

    showTitle(LONG_NICKNAME);
    notify();
    expect(readGivenHeight()).toBe('60px');
  });

  it('fits the board with the nicknames of the moment when the window changes size', () => {
    let nicknames = [];
    vi.stubGlobal('ResizeObserver', undefined);
    watchBoardRoom(() => nicknames);
    showTitle(LONG_NICKNAME);
    window.dispatchEvent(new Event('resize'));
    expect(readGivenHeight()).toBe('');

    nicknames = [LONG_NICKNAME];
    window.dispatchEvent(new Event('resize'));
    expect(readGivenHeight()).toBe('60px');
  });
});
