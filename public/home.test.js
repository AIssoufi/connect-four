// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { COMPUTER_SELECTORS } from './computer-constants.js';
import pageHtml from './index.html?raw';
import { goTo, reloadPage } from './navigation.js';
import { NICKNAME_MAX_LENGTH, ONLINE_SELECTORS, STORAGE_KEYS } from './online-constants.js';
import hidePage from './test-utils/hide-page.js';
import showPage from './test-utils/show-page.js';

vi.mock('./navigation.js', () => ({ goTo: vi.fn(), reloadPage: vi.fn() }));

/** The listeners that the page of a test added to the window, which the next test must not run. */
const pageListeners = [];

/**
 * Puts the elements of `index.html` in the document, without its script, then loads `home.js` as
 * a new module and runs what it does once the page is loaded, as `play.test.js` does.
 * @param {object} [params]
 * @param {string} [params.html] - The page, `index.html` by default.
 */
const loadPage = async ({ html = pageHtml } = {}) => {
  const page = new DOMParser().parseFromString(html, 'text/html');
  page.querySelectorAll('script').forEach((scriptElem) => scriptElem.remove());
  document.body.innerHTML = page.body.innerHTML;

  const addListener = vi.spyOn(document, 'addEventListener');
  vi.resetModules();
  await import('./home.js');
  const [, onPageLoaded] = addListener.mock.calls.find(([type]) => type === 'DOMContentLoaded');
  addListener.mockRestore();

  const addWindowListener = vi.spyOn(window, 'addEventListener');
  onPageLoaded();
  pageListeners.push(...addWindowListener.mock.calls);
  addWindowListener.mockRestore();
};

/** @returns {HTMLInputElement} The field of the nickname. */
const getNicknameInput = () => document.querySelector(ONLINE_SELECTORS.nicknameInput);

/**
 * Types a nickname in the field.
 * @param {string} value - The value of the field after the change.
 */
const typeNickname = (value) => {
  getNicknameInput().value = value;
  getNicknameInput().dispatchEvent(new Event('input', { bubbles: true }));
};

/**
 * Clicks a link as a mouse does, and stops the navigation, which jsdom cannot do.
 * @param {object} params
 * @param {HTMLAnchorElement} params.linkElem - The link.
 * @param {string} [params.type] - The event, `auxclick` for a button other than the main one.
 * @param {object} [params.keys] - The keys or the button held, such as `{ ctrlKey: true }`.
 * @returns {boolean} Whether the browser would follow the link: no script prevented it.
 */
const clickLink = ({ linkElem, type = 'click', keys = {} }) => {
  let isFollowed = false;
  const recordClick = (event) => {
    isFollowed = !event.defaultPrevented;
    event.preventDefault();
  };
  document.addEventListener(type, recordClick);
  linkElem.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...keys }));
  document.removeEventListener(type, recordClick);
  return isFollowed;
};

/**
 * @param {string} selector - The selector of a link.
 * @returns {string|null} Where the link leads.
 */
const getHref = (selector) => document.querySelector(selector)?.getAttribute('href') ?? null;

beforeEach(() => {
  localStorage.clear();
  vi.mocked(goTo).mockReset();
  vi.mocked(reloadPage).mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  pageListeners.splice(0).forEach(([type, listener, options]) => {
    window.removeEventListener(type, listener, options);
  });
});

describe('the nickname of the home page', () => {
  it('starts empty on a device that kept no nickname', async () => {
    await loadPage();

    expect(getNicknameInput().value).toBe('');
  });

  it('is loaded again with the page when Back shows it after an erasing', async () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Karim');
    await loadPage();
    hidePage();

    localStorage.clear();
    showPage();

    expect(reloadPage).toHaveBeenCalledOnce();
  });

  it('stays as it was when Back shows the page and nothing was erased', async () => {
    await loadPage();
    typeNickname('Karim ');
    hidePage();

    showPage();

    expect(reloadPage).not.toHaveBeenCalled();
    expect(getNicknameInput().value).toBe('Karim ');
  });

  it('shows the nickname given after an erasing, never the erased one', async () => {
    await loadPage();
    typeNickname('Samira');
    hidePage();

    localStorage.clear();
    localStorage.setItem(STORAGE_KEYS.nickname, 'Karim');
    showPage();

    expect(getNicknameInput().value).toBe('Karim');
  });

  it('leaves the page alone when the seat of an online game is gone', async () => {
    await loadPage();
    typeNickname('Karim ');
    localStorage.setItem(`${STORAGE_KEYS.seatPrefix}K7M2QX`, '{}');
    hidePage();

    localStorage.removeItem(`${STORAGE_KEYS.seatPrefix}K7M2QX`);
    showPage();

    expect(reloadPage).not.toHaveBeenCalled();
    expect(getNicknameInput().value).toBe('Karim ');
  });

  it('leaves alone what the browser fills in when it blocks the storage', async () => {
    vi.stubGlobal('localStorage', null);
    await loadPage();
    getNicknameInput().value = 'Karim';

    showPage({ isFromCache: false });

    expect(getNicknameInput().value).toBe('Karim');
  });

  it('is empty after an erasing when the browser fills the field in again by itself', async () => {
    await loadPage();
    getNicknameInput().value = 'Karim';

    showPage({ isFromCache: false });

    expect(getNicknameInput().value).toBe('');
  });

  it('keeps what the player typed before the browser finished showing the page', async () => {
    await loadPage();
    typeNickname('Karim ');

    showPage({ isFromCache: false });

    expect(getNicknameInput().value).toBe('Karim ');
  });

  it('fills in the nickname that this device kept', async () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Issoufi');

    await loadPage();

    expect(getNicknameInput().value).toBe('Issoufi');
  });

  it('fills in a kept nickname cleaned, as the server would take it', async () => {
    localStorage.setItem(STORAGE_KEYS.nickname, `  Iss\toufi${'x'.repeat(30)}`);

    await loadPage();

    expect([...getNicknameInput().value]).toHaveLength(NICKNAME_MAX_LENGTH);
    expect(getNicknameInput().value.startsWith('Issoufi')).toBe(true);
  });

  it('keeps the nickname as the player types it, cleaned', async () => {
    await loadPage();

    typeNickname('  Karim  ');

    expect(localStorage.getItem(STORAGE_KEYS.nickname)).toBe('Karim');
  });

  it('forgets the nickname once the player erases it', async () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Issoufi');
    await loadPage();

    typeNickname('   ');

    expect(localStorage.getItem(STORAGE_KEYS.nickname)).toBeNull();
  });

  it('starts empty when the browser refuses to read the storage', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('The storage is disabled.', 'SecurityError');
    });

    await loadPage();

    expect(getNicknameInput().value).toBe('');
  });

  it('lets the player type when the browser refuses to write the storage', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota is exceeded.', 'QuotaExceededError');
    });
    await loadPage();

    expect(() => typeNickname('Karim')).not.toThrow();
    expect(getNicknameInput().value).toBe('Karim');
  });

  it('runs on a page with the field alone', async () => {
    await loadPage({ html: '<input id="nickname">' });

    typeNickname('Karim');

    expect(localStorage.getItem(STORAGE_KEYS.nickname)).toBe('Karim');
  });

  it('runs on a page without the field', async () => {
    await expect(loadPage({ html: '<p>Vide</p>' })).resolves.toBeUndefined();
  });
});

describe('the nickname that the field still shows after an erasing in another tab', () => {
  /** @returns {string|null} The nickname that the browser keeps, `null` for none. */
  const readKeptNickname = () => localStorage.getItem(STORAGE_KEYS.nickname);

  /** @returns {HTMLAnchorElement} « À distance », which opens the page that creates a game. */
  const getOnlineLink = () => document.querySelector(ONLINE_SELECTORS.onlineMode);

  /** @returns {HTMLAnchorElement} « Contre l’ordinateur », which opens the setup of a game. */
  const getComputerLink = () => document.querySelector(COMPUTER_SELECTORS.setupOpener);

  /**
   * Opens the setup of a game against the computer, then clicks in it.
   * @param {string} selector - The selector of what to click, in the page.
   */
  const clickInSetup = (selector) => {
    clickLink({ linkElem: getComputerLink() });
    document.querySelector(selector).click();
  };

  /** The clicks that open a link in another tab or another window. */
  const ELSEWHERE_CLICKS = [
    ['a click with Ctrl', { keys: { ctrlKey: true } }],
    ['a click with Cmd', { keys: { metaKey: true } }],
    ['a click with Shift', { keys: { shiftKey: true } }],
    ['a middle click', { type: 'auxclick', keys: { button: 1 } }],
    ['a middle click with Shift', { type: 'auxclick', keys: { button: 1, shiftKey: true } }],
  ];

  beforeEach(async () => {
    await loadPage();
    typeNickname('Samira');
    localStorage.clear();
  });

  afterEach(() => {
    document.querySelector('.setup-dialog')?.remove();
  });

  it.each([
    ['a click', {}],
    ...ELSEWHERE_CLICKS,
  ])('is kept for the online game that %s creates', (_case, click) => {
    expect(clickLink({ linkElem: getOnlineLink(), ...click })).toBe(true);

    expect(readKeptNickname()).toBe('Samira');
  });

  it('is kept by « Lancer la partie », before the game against the computer opens', () => {
    let keptAtOpening = null;
    vi.mocked(goTo).mockImplementation(() => { keptAtOpening = readKeptNickname(); });

    clickInSetup('.setup-dialog [type="submit"]');

    expect(goTo).toHaveBeenCalledExactlyOnceWith('/computer?level=moyen&first=me');
    expect(keptAtOpening).toBe('Samira');
  });

  it.each(ELSEWHERE_CLICKS)('is kept for the game against the computer that %s starts elsewhere', (_case, click) => {
    expect(clickLink({ linkElem: getComputerLink(), ...click })).toBe(true);

    expect(readKeptNickname()).toBe('Samira');
  });

  it.each([
    ['« Lancer la partie »', () => clickInSetup('.setup-dialog [type="submit"]')],
    ['a middle click on « Contre l’ordinateur »', () => {
      clickLink({ linkElem: getComputerLink(), type: 'auxclick', keys: { button: 1 } });
    }],
  ])('gives way to no nickname when %s starts a game with an empty field', (_case, start) => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Karim');
    getNicknameInput().value = '  ';

    start();

    expect(readKeptNickname()).toBeNull();
  });

  it.each([
    ['nothing', '', null],
    ['spaces', '   ', null],
    ['outer spaces around it', '  Zoé ', 'Zoé'],
    ['more characters than the server takes', 'x'.repeat(NICKNAME_MAX_LENGTH + 1), 'x'.repeat(NICKNAME_MAX_LENGTH)],
  ])('is kept as the server takes it when the field shows %s', (_case, shown, expected) => {
    getNicknameInput().value = shown;

    clickLink({ linkElem: getOnlineLink() });

    expect(readKeptNickname()).toBe(expected);
  });

  it('wins over the nickname that another tab kept since, even when the field is empty', () => {
    localStorage.setItem(STORAGE_KEYS.nickname, 'Karim');
    getNicknameInput().value = '';

    clickLink({ linkElem: getOnlineLink() });

    expect(readKeptNickname()).toBeNull();
  });

  it.each([
    ['does nothing', () => {}],
    ['goes over the field', () => {
      getNicknameInput().focus();
      getNicknameInput().blur();
    }],
    ['opens the menu of « À distance »', () => {
      clickLink({ linkElem: getOnlineLink(), type: 'auxclick', keys: { button: 2 } });
    }],
    ['downloads « À distance », by a click with Alt', () => {
      clickLink({ linkElem: getOnlineLink(), keys: { altKey: true } });
    }],
    ['clicks « À distance » with Alt and Ctrl', () => {
      clickLink({ linkElem: getOnlineLink(), keys: { altKey: true, ctrlKey: true } });
    }],
    ['clicks « À distance » with Alt and the middle button', () => {
      clickLink({ linkElem: getOnlineLink(), type: 'auxclick', keys: { altKey: true, button: 1 } });
    }],
    ['opens the setup of a game against the computer', () => {
      clickLink({ linkElem: getComputerLink() });
    }],
    ['closes that setup with « Fermer »', () => { clickInSetup('.setup-close'); }],
    ['closes that setup with « Annuler »', () => {
      clickInSetup('.setup-actions [data-setup-action="close"]');
    }],
    ['closes that setup with a click beside it', () => { clickInSetup('.setup-dialog'); }],
    ['opens the menu of « Contre l’ordinateur »', () => {
      clickLink({ linkElem: getComputerLink(), type: 'auxclick', keys: { button: 2 } });
    }],
    ['clicks « Contre l’ordinateur » with Alt', () => {
      clickLink({ linkElem: getComputerLink(), keys: { altKey: true } });
    }],
    ['clicks « Contre l’ordinateur » with Alt and Ctrl', () => {
      clickLink({ linkElem: getComputerLink(), keys: { altKey: true, ctrlKey: true } });
    }],
    ['clicks « Contre l’ordinateur » with Alt and the middle button', () => {
      clickLink({ linkElem: getComputerLink(), type: 'auxclick', keys: { altKey: true, button: 1 } });
    }],
    ['opens a game on this screen', () => {
      clickLink({ linkElem: document.querySelector('#local-mode') });
    }],
    ['opens « J’ai un code »', () => {
      clickLink({ linkElem: document.querySelector('.home-link') });
    }],
    ['leaves the page', () => { hidePage({ isToCache: false }); }],
  ])('is kept nowhere when the player %s', (_case, act) => {
    act();

    expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }])).not.toContain('Samira');
    expect(getNicknameInput().value).toBe('Samira');
  });

  it('does not stop « À distance » when the browser refuses to write the storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota is exceeded.', 'QuotaExceededError');
    });

    expect(clickLink({ linkElem: getOnlineLink() })).toBe(true);
    expect(readKeptNickname()).toBeNull();
  });

  it('does not stop « Lancer la partie » when the browser refuses to write the storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota is exceeded.', 'QuotaExceededError');
    });

    clickInSetup('.setup-dialog [type="submit"]');

    expect(goTo).toHaveBeenCalledOnce();
    expect(readKeptNickname()).toBeNull();
  });
});

describe('the modes of the home page', () => {
  /** The three ways to play, in their order: their title, their line and where they lead. */
  const MODES = [
    { title: 'À distance', text: 'Envoie un lien, ton adversaire joue de son côté.', href: '/online/new' },
    { title: 'Contre l’ordinateur', text: 'Trois niveaux, du débutant au coriace.', href: '/computer' },
    { title: 'Sur cet écran', text: 'Deux joueurs, un seul appareil, chacun son tour.', href: '/local' },
  ];

  /** @returns {HTMLAnchorElement[]} The links of the modes, in their order. */
  const getModeLinks = () => [...document.querySelectorAll('nav[aria-label="Modes de jeu"] li > a')];

  /**
   * @param {object} params
   * @param {Element} params.elem - An element.
   * @param {string} params.attribute - An attribute of it that holds the id of another element.
   * @returns {string|undefined} The text of that other element.
   */
  const readNamedText = ({ elem, attribute }) => document.getElementById(
    elem.getAttribute(attribute),
  )?.textContent;

  /** @returns {HTMLDialogElement|null} The setup of a game against the computer. */
  const getSetupDialog = () => document.querySelector('.setup-dialog');

  afterEach(() => {
    getSetupDialog()?.remove();
  });

  it('lists the three ways to play in their order, each link named by its title', async () => {
    await loadPage();

    expect(getModeLinks().map((linkElem) => ({
      title: readNamedText({ elem: linkElem, attribute: 'aria-labelledby' }),
      text: readNamedText({ elem: linkElem, attribute: 'aria-describedby' }),
      href: linkElem.getAttribute('href'),
    }))).toEqual(MODES);
  });

  it('puts the three links in one list, in the order of the keyboard', async () => {
    await loadPage();
    const listElem = document.querySelector('nav[aria-label="Modes de jeu"] ul');

    expect(listElem.getAttribute('role')).toBe('list');
    expect(listElem.children).toHaveLength(MODES.length);
    expect(getModeLinks().filter((linkElem) => linkElem.hasAttribute('tabindex'))).toEqual([]);
  });

  it('raises the online mode alone', async () => {
    await loadPage();

    expect(getModeLinks().map((linkElem) => linkElem.classList.contains('mode-row-raised')))
      .toEqual([true, false, false]);
  });

  it('opens the setup of a game against the computer from its mode, without leaving the page', async () => {
    await loadPage();
    const [, computerLinkElem] = getModeLinks();

    expect(clickLink({ linkElem: computerLinkElem })).toBe(false);
    expect(computerLinkElem.getAttribute('aria-haspopup')).toBe('dialog');
    expect(getSetupDialog().hasAttribute('open')).toBe(true);
    expect(readNamedText({ elem: getSetupDialog(), attribute: 'aria-labelledby' }))
      .toBe('Contre l’ordinateur');
  });

  it('gives the focus back to the mode of the computer once the setup closes', async () => {
    await loadPage();
    const [, computerLinkElem] = getModeLinks();
    computerLinkElem.focus();
    clickLink({ linkElem: computerLinkElem });

    getSetupDialog().querySelector('.setup-close').click();

    expect(getSetupDialog().hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(computerLinkElem);
  });

  it.each(['ctrlKey', 'metaKey', 'shiftKey', 'altKey'])('lets a click with %s open /computer elsewhere', async (key) => {
    await loadPage();
    const [, computerLinkElem] = getModeLinks();

    expect(clickLink({ linkElem: computerLinkElem, keys: { [key]: true } })).toBe(true);
    expect(getSetupDialog()).toBeNull();
  });

  it.each([0, 2])('leaves the link of mode %i to the browser', async (index) => {
    await loadPage();

    expect(clickLink({ linkElem: getModeLinks()[index] })).toBe(true);
    expect(getSetupDialog()).toBeNull();
  });
});

describe('the links of the home page', () => {
  it('lead to the code of a game and to the home page', async () => {
    await loadPage();

    expect(getHref('.home-link')).toBe('/code');
    expect(getHref('.brand')).toBe('/');
  });

  it('name the field of the nickname by its label', async () => {
    await loadPage();

    expect(document.querySelector(`label[for="${getNicknameInput().id}"]`)?.textContent)
      .toContain('Ton pseudo');
  });

  it('hide the board of the page from screen readers', async () => {
    await loadPage();

    expect(document.querySelector('.home-visual').getAttribute('aria-hidden')).toBe('true');
  });

  it('open the rules from « Règles » in the header, the one opener of the page (T5)', async () => {
    await loadPage();
    const rulesButtons = document.querySelectorAll('[data-open-rules]');

    rulesButtons[0].click();

    expect(rulesButtons).toHaveLength(1);
    expect(rulesButtons[0].closest('.site-header')).not.toBeNull();
    expect(document.querySelector('.rules-dialog').hasAttribute('open')).toBe(true);
  });

  it('open the rules even on a page without the field of the nickname', async () => {
    await loadPage({ html: '<button type="button" data-open-rules>Règles</button>' });

    document.querySelector('[data-open-rules]').click();

    expect(document.querySelector('.rules-dialog').hasAttribute('open')).toBe(true);
  });
});
