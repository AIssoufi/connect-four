// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import pageHtml from './index.html?raw';
import { NICKNAME_MAX_LENGTH, ONLINE_SELECTORS, STORAGE_KEYS } from './online-constants.js';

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
  onPageLoaded();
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
 * @param {string} selector - The selector of a link.
 * @returns {string|null} Where the link leads.
 */
const getHref = (selector) => document.querySelector(selector)?.getAttribute('href') ?? null;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the nickname of the home page', () => {
  it('starts empty on a device that kept no nickname', async () => {
    await loadPage();

    expect(getNicknameInput().value).toBe('');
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

  it('runs on a page without the field', async () => {
    await expect(loadPage({ html: '<p>Vide</p>' })).resolves.toBeUndefined();
  });
});

describe('the links of the home page', () => {
  it('lead to the ways to play and to the code of a game', async () => {
    await loadPage();

    expect(getHref('#create-game')).toBe('/online/new');
    expect(getHref('.mode-card:not(.mode-card-online) .mode-button')).toBe('/local');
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

  it('open the rules from « Première fois ? Voir comment jouer », without leaving the page', async () => {
    await loadPage();
    const rulesButton = document.querySelector('.home-links [data-open-rules]');

    rulesButton.click();

    expect(rulesButton.tagName).toBe('BUTTON');
    expect(rulesButton.textContent.trim()).toBe('Première fois\u00a0? Voir comment jouer');
    expect(document.querySelector('.rules-dialog').hasAttribute('open')).toBe(true);
  });

  it('open the rules even on a page without the field of the nickname', async () => {
    await loadPage({ html: '<button type="button" data-open-rules>Règles</button>' });

    document.querySelector('[data-open-rules]').click();

    expect(document.querySelector('.rules-dialog').hasAttribute('open')).toBe(true);
  });
});
