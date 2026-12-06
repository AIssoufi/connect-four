// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it,
} from 'vitest';
import {
  CONNECTION_ERROR_MESSAGE, GAME_NOT_FOUND_MESSAGE, GAME_OVER_MESSAGE, MESSAGE_ACTION_LABELS,
  MESSAGE_ACTIONS, MESSAGE_TONES, SELECTORS, TOO_MANY_STARTS_MESSAGE, UNKNOWN_ROUTE_MESSAGE,
} from './constants.js';
import { buildBanner, getMessageBanner, renderMessage } from './banner.js';

/** @returns {HTMLElement} The status region of the banners. */
const getStatusSlot = () => document.querySelector(SELECTORS.message);

/** @returns {HTMLElement} The alert region of the banners. */
const getAlertSlot = () => document.querySelector(SELECTORS.alert);

beforeEach(() => {
  document.body.innerHTML = '<div id="game-message" role="status"></div>'
    + '<div id="game-alert" role="alert"></div>';
});

describe('getMessageBanner', () => {
  it.each([
    [GAME_OVER_MESSAGE, MESSAGE_TONES.info, MESSAGE_ACTIONS.newGame],
    [GAME_NOT_FOUND_MESSAGE, MESSAGE_TONES.danger, MESSAGE_ACTIONS.newGame],
    [CONNECTION_ERROR_MESSAGE, MESSAGE_TONES.danger, MESSAGE_ACTIONS.retry],
    [TOO_MANY_STARTS_MESSAGE, MESSAGE_TONES.warning, null],
  ])('gives the tone and the action of « %s »', (text, tone, action) => {
    expect(getMessageBanner({ text })).toEqual({ tone, action });
  });

  it('shows any other message of the server as a failure without a button', () => {
    expect(getMessageBanner({ text: UNKNOWN_ROUTE_MESSAGE }))
      .toEqual({ tone: MESSAGE_TONES.danger, action: null });
  });

  it('takes the fallback tone for a message it does not list', () => {
    expect(getMessageBanner({ text: 'La colonne 4 est pleine.', fallbackTone: MESSAGE_TONES.warning }))
      .toEqual({ tone: MESSAGE_TONES.warning, action: null });
  });

  it('never reads an inherited key as a listed message', () => {
    expect(getMessageBanner({ text: 'toString' }))
      .toEqual({ tone: MESSAGE_TONES.danger, action: null });
  });
});

describe('buildBanner', () => {
  it('draws the icon of the tone, the message and the button of its action', () => {
    const bannerElem = buildBanner({
      text: CONNECTION_ERROR_MESSAGE, tone: MESSAGE_TONES.danger, action: MESSAGE_ACTIONS.retry,
    });

    expect(bannerElem.className).toBe('banner banner-danger');
    expect(bannerElem.querySelector('use').getAttribute('href')).toBe('#icon-danger');
    expect(bannerElem.querySelector(SELECTORS.bannerText).textContent)
      .toBe(CONNECTION_ERROR_MESSAGE);
    expect(bannerElem.querySelector('button').textContent)
      .toBe(MESSAGE_ACTION_LABELS[MESSAGE_ACTIONS.retry]);
  });

  it('draws no button for a message without an action', () => {
    const bannerElem = buildBanner({
      text: TOO_MANY_STARTS_MESSAGE, tone: MESSAGE_TONES.warning, action: null,
    });

    expect(bannerElem.className).toBe('banner banner-warning');
    expect(bannerElem.querySelector('button')).toBeNull();
  });

  it('leaves the page as it is: the banner is not shown until it is placed', () => {
    buildBanner({ text: GAME_OVER_MESSAGE, tone: MESSAGE_TONES.info, action: null });

    expect(getStatusSlot().childElementCount).toBe(0);
    expect(getAlertSlot().childElementCount).toBe(0);
  });
});

describe('renderMessage', () => {
  it('shows a failure in the alert region, with its icon, its text and its button', () => {
    renderMessage({ text: CONNECTION_ERROR_MESSAGE });

    const bannerElem = getAlertSlot().firstElementChild;
    expect(bannerElem.className).toBe('banner banner-danger');
    expect(bannerElem.querySelector('use').getAttribute('href')).toBe('#icon-danger');
    expect(bannerElem.querySelector('svg').getAttribute('aria-hidden')).toBe('true');
    expect(bannerElem.querySelector(SELECTORS.bannerText).textContent)
      .toBe(CONNECTION_ERROR_MESSAGE);
    const buttonElem = bannerElem.querySelector(SELECTORS.bannerAction);
    expect(buttonElem.type).toBe('button');
    expect(buttonElem.dataset.action).toBe(MESSAGE_ACTIONS.retry);
    expect(buttonElem.textContent).toBe(MESSAGE_ACTION_LABELS[MESSAGE_ACTIONS.retry]);
    expect(getStatusSlot().children).toHaveLength(0);
  });

  it('shows the other tones in the status region, and clears the alert region', () => {
    renderMessage({ text: CONNECTION_ERROR_MESSAGE });

    renderMessage({ text: GAME_OVER_MESSAGE });

    expect(getStatusSlot().firstElementChild.className).toBe('banner banner-info');
    expect(getAlertSlot().children).toHaveLength(0);
  });

  it('keeps the banner of a message shown already', () => {
    renderMessage({ text: GAME_OVER_MESSAGE });
    const bannerElem = getStatusSlot().firstElementChild;

    renderMessage({ text: GAME_OVER_MESSAGE });

    expect(getStatusSlot().firstElementChild).toBe(bannerElem);
  });

  it('draws no button for a message without an action', () => {
    renderMessage({ text: TOO_MANY_STARTS_MESSAGE });

    expect(getStatusSlot().querySelector('button')).toBeNull();
  });

  it.each([
    ['empty', ''],
    ['missing', undefined],
  ])('clears both regions when the message is %s', (_case, text) => {
    renderMessage({ text: CONNECTION_ERROR_MESSAGE });

    renderMessage({ text });

    expect(getStatusSlot().children).toHaveLength(0);
    expect(getAlertSlot().children).toHaveLength(0);
  });

  it('shows the message in the regions it is given, and leaves those of the game', () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div id="join-message" role="status"></div><div id="join-alert" role="alert"></div>',
    );

    renderMessage({
      text: CONNECTION_ERROR_MESSAGE,
      slots: { status: '#join-message', alert: '#join-alert' },
    });

    expect(document.querySelector('#join-alert').textContent).toContain(CONNECTION_ERROR_MESSAGE);
    expect(getAlertSlot().children).toHaveLength(0);
  });

  it('does not fail on a page without its regions', () => {
    document.body.innerHTML = '';

    expect(() => renderMessage({ text: CONNECTION_ERROR_MESSAGE })).not.toThrow();
  });
});
