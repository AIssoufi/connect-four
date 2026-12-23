// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { saveNickname, saveSeat } from './seat-store.js';
import pageHtml from './privacy.html?raw';
import {
  FORGET_BLOCKED_MESSAGE, FORGET_DONE_MESSAGE, FORGET_MESSAGE_SLOTS, FORGET_SELECTORS,
} from './privacy-constants.js';
import showPage from './test-utils/show-page.js';

/*
 * The card of the privacy page that erases what the browser keeps (#277): its sentences are those
 * that the owner agreed with, word for word.
 */

/** What the browser throws when it blocks the data of the site. */
const BLOCKED_STORAGE = { get length() { throw new Error('blocked'); } };

/**
 * @param {string} selector - The selector of an element of the page.
 * @returns {HTMLElement} The element.
 */
const find = (selector) => document.querySelector(selector);

/**
 * @param {string} selector - The selector of an element of the page.
 * @returns {string} Its text, every run of spaces read as one plain space.
 */
const getText = (selector) => find(selector).textContent.replace(/\s+/g, ' ').trim();

/** @returns {boolean} Whether the page asks to confirm. */
const isAsking = () => find(FORGET_SELECTORS.dialog).hasAttribute('open');

/** Clicks the button of the card with its focus, as a browser does. */
const openQuestion = () => {
  find(FORGET_SELECTORS.openButton).focus();
  find(FORGET_SELECTORS.openButton).click();
};

/** Erases, from the button of the card to the confirmation. */
const erase = () => {
  openQuestion();
  find(FORGET_SELECTORS.confirmButton).focus();
  find(FORGET_SELECTORS.confirmButton).click();
};

/** Keeps a nickname and a seat in the browser. */
const keepPlayer = () => {
  saveNickname({ nickname: 'Karim' });
  saveSeat({ code: 'K7M2QX', seat: 'red', seatKey: 'red-key' });
};

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  document.body.innerHTML = new DOMParser().parseFromString(pageHtml, 'text/html').body.innerHTML;
  const addListener = vi.spyOn(document, 'addEventListener');
  vi.resetModules();
  await import('./privacy.js');
  const [, onPageLoaded] = addListener.mock.calls.find(([type]) => type === 'DOMContentLoaded');
  addListener.mockRestore();
  onPageLoaded();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the card that erases what the browser keeps', () => {
  it('follows what the browser keeps, and says what goes before any click', () => {
    const cardElem = find(FORGET_SELECTORS.card);

    expect(cardElem.hidden).toBe(false);
    expect(cardElem.previousElementSibling.querySelector('h2').textContent)
      .toBe('Ce que garde ton navigateur');
    expect(cardElem.querySelector('h2').textContent).toBe('Effacer ce que garde ton navigateur');
    expect([...cardElem.querySelectorAll('p')].map((elem) => elem.textContent)).toEqual([
      'Un seul geste efface ton pseudo, tes réglages et ton score contre l’ordinateur, et ta place dans tes parties en ligne.',
      'Tes parties en ligne en cours ne pourront pas être reprises sur cet appareil. Elles restent sur le serveur jusqu’à leur suppression.',
    ]);
    expect(getText(FORGET_SELECTORS.openButton)).toBe('Effacer de ce navigateur');
  });

  it('asks before erasing, with « Annuler » first and focused', () => {
    keepPlayer();
    openQuestion();

    const dialogElem = find(FORGET_SELECTORS.dialog);
    expect(isAsking()).toBe(true);
    expect(dialogElem.getAttribute('role')).toBe('alertdialog');
    expect(getText(`#${dialogElem.getAttribute('aria-labelledby')}`))
      .toBe('Effacer de ce navigateur ?');
    expect(getText(`#${dialogElem.getAttribute('aria-describedby')}`)).toBe(
      'Tes parties en ligne en cours ne pourront pas être reprises sur cet appareil. Elles restent sur le serveur, avec ton pseudo, jusqu’à leur suppression.',
    );
    expect([...dialogElem.querySelectorAll('button')]
      .map((elem) => [elem.textContent, elem.autofocus])).toEqual([['Annuler', true], ['Effacer', false]]);
    expect(localStorage).toHaveLength(2);
  });

  it('erases nothing on « Annuler », and gives the focus back to its button', () => {
    keepPlayer();
    openQuestion();
    find(FORGET_SELECTORS.cancelButton).focus();
    find(FORGET_SELECTORS.cancelButton).click();

    expect(isAsking()).toBe(false);
    expect(localStorage).toHaveLength(2);
    expect(getText(FORGET_MESSAGE_SLOTS.status)).toBe('');
    expect(document.activeElement).toBe(find(FORGET_SELECTORS.openButton));
  });

  it('gives the focus back to its button when Escape closes the question', () => {
    openQuestion();
    find(FORGET_SELECTORS.cancelButton).focus();
    find(FORGET_SELECTORS.dialog).removeAttribute('open');
    find(FORGET_SELECTORS.dialog).dispatchEvent(new Event('close'));

    expect(document.activeElement).toBe(find(FORGET_SELECTORS.openButton));
  });

  it('erases everything on « Effacer », says so in the status region and keeps the focus', () => {
    keepPlayer();
    sessionStorage.setItem('added-later', '1');
    erase();

    expect(isAsking()).toBe(false);
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
    expect(find(FORGET_MESSAGE_SLOTS.status).getAttribute('role')).toBe('status');
    expect(getText(FORGET_MESSAGE_SLOTS.status)).toBe(
      'C’est fait : ton pseudo, tes réglages, ton score et tes places dans les parties en ligne ne sont plus dans ce navigateur. Si un autre onglet du jeu est ouvert, ferme-le : il garde encore son score et sa place dans la partie en ligne.',
    );
    expect(find(`${FORGET_MESSAGE_SLOTS.status} .banner-info use`).getAttribute('href')).toBe('#icon-info');
    expect(getText(FORGET_MESSAGE_SLOTS.alert)).toBe('');
    expect(document.activeElement).toBe(find(FORGET_SELECTORS.openButton));
  });

  it('gives the same answer when there is nothing to erase, and a second time', () => {
    erase();
    expect(find(FORGET_MESSAGE_SLOTS.status).textContent).toBe(FORGET_DONE_MESSAGE);
    const firstBannerElem = find(`${FORGET_MESSAGE_SLOTS.status} .banner`);

    erase();
    expect(find(FORGET_MESSAGE_SLOTS.status).textContent).toBe(FORGET_DONE_MESSAGE);
    // A new banner: screen readers announce it again.
    expect(find(`${FORGET_MESSAGE_SLOTS.status} .banner`)).not.toBe(firstBannerElem);
  });

  it('scrolls to the answer', () => {
    const scrollIntoView = vi.fn();
    find(FORGET_MESSAGE_SLOTS.status).scrollIntoView = scrollIntoView;

    erase();

    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
  });

  it('forgets its answer when Back shows the page again, since the player may have played', () => {
    erase();
    showPage();

    expect(getText(FORGET_MESSAGE_SLOTS.status)).toBe('');
  });

  it('has the icons that its messages and its question draw', () => {
    const usedIds = [...document.querySelectorAll('dialog use')].map((elem) => elem.getAttribute('href'));

    expect([...usedIds, '#icon-info', '#icon-danger'].filter((id) => !find(id))).toEqual([]);
  });
});

describe('the card when the browser blocks the data of the site', () => {
  it.each([
    ['localStorage is missing', 'localStorage', () => null],
    ['localStorage refuses its use', 'localStorage', () => BLOCKED_STORAGE],
    ['sessionStorage is missing', 'sessionStorage', () => null],
    ['sessionStorage refuses its use', 'sessionStorage', () => BLOCKED_STORAGE],
  ])('says at once that nothing could be erased, without asking: %s', (_case, name, getStorage) => {
    vi.stubGlobal(name, getStorage());
    openQuestion();

    expect(isAsking()).toBe(false);
    expect(find(FORGET_MESSAGE_SLOTS.alert).getAttribute('role')).toBe('alert');
    expect(getText(FORGET_MESSAGE_SLOTS.alert)).toBe(
      'Rien n’a pu être effacé : ton navigateur bloque l’accès aux données de ce site. Efface-les depuis les réglages du navigateur.',
    );
    expect(find(`${FORGET_MESSAGE_SLOTS.alert} .banner-danger`)).not.toBeNull();
    expect(getText(FORGET_MESSAGE_SLOTS.status)).toBe('');
    expect(document.activeElement).toBe(find(FORGET_SELECTORS.openButton));
  });

  it('never says that it erased something when the blocking starts after the question', () => {
    keepPlayer();
    openQuestion();
    vi.stubGlobal('localStorage', BLOCKED_STORAGE);
    find(FORGET_SELECTORS.confirmButton).click();

    expect(find(FORGET_MESSAGE_SLOTS.alert).textContent).toBe(FORGET_BLOCKED_MESSAGE);
    expect(getText(FORGET_MESSAGE_SLOTS.status)).toBe('');
  });
});
