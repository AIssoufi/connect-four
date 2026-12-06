import {
  BANNER_BUTTON_CLASS_NAMES, BANNER_CLASS_NAMES, GAME_MESSAGE_SLOTS, MESSAGE_ACTION_LABELS,
  MESSAGE_BANNERS, MESSAGE_ICON_IDS, MESSAGE_TONES, SELECTORS, SVG_NAMESPACE,
} from './constants.js';
import { hasOwnKey } from './utils.js';

/**
 * Finds how to show a message: its tone, and the action of its button.
 * @param {object} params
 * @param {string} params.text - The message.
 * @param {string} [params.fallbackTone] - The tone of a message that `MESSAGE_BANNERS` does not
 *   list: `danger` by default, for a failure of the server.
 * @returns {{ tone: string, action: string|null }} The tone of `MESSAGE_TONES`, and the action of
 *   `MESSAGE_ACTIONS` or `null` for a banner without a button.
 * @example getMessageBanner({ text: CONNECTION_ERROR_MESSAGE })
 *   // { tone: 'danger', action: 'retry' }
 */
export const getMessageBanner = ({ text, fallbackTone = MESSAGE_TONES.danger }) => {
  const isListed = hasOwnKey({ table: MESSAGE_BANNERS, key: text });
  return isListed ? MESSAGE_BANNERS[text] : { tone: fallbackTone, action: null };
};

/**
 * Draws the icon of a tone, from the icons of the page.
 * @param {string} tone - A tone of `MESSAGE_TONES`.
 * @returns {SVGSVGElement} The icon, hidden from screen readers.
 */
const buildBannerIcon = (tone) => {
  const iconElem = document.createElementNS(SVG_NAMESPACE, 'svg');
  const useElem = document.createElementNS(SVG_NAMESPACE, 'use');
  iconElem.setAttribute('class', BANNER_CLASS_NAMES.icon);
  iconElem.setAttribute('aria-hidden', 'true');
  iconElem.setAttribute('focusable', 'false');
  useElem.setAttribute('href', MESSAGE_ICON_IDS[tone]);
  iconElem.appendChild(useElem);
  return iconElem;
};

/**
 * Draws a message banner: its icon, its text, and the button of its action. The page of the
 * components shows it too.
 * @param {object} params
 * @param {string} params.text - The message.
 * @param {string} params.tone - A tone of `MESSAGE_TONES`.
 * @param {string|null} params.action - An action of `MESSAGE_ACTIONS`, or `null`.
 * @returns {HTMLDivElement} The banner.
 * @example buildBanner({ text: CONNECTION_ERROR_MESSAGE, tone: 'danger', action: 'retry' })
 */
export const buildBanner = ({ text, tone, action }) => {
  const bannerElem = document.createElement('div');
  const textElem = document.createElement('span');
  bannerElem.className = `${BANNER_CLASS_NAMES.banner} ${BANNER_CLASS_NAMES.tonePrefix}${tone}`;
  textElem.className = BANNER_CLASS_NAMES.text;
  textElem.textContent = text;
  bannerElem.append(buildBannerIcon(tone), textElem);

  if (action) {
    const buttonElem = document.createElement('button');
    buttonElem.type = 'button';
    buttonElem.className = BANNER_BUTTON_CLASS_NAMES[action];
    buttonElem.dataset.action = action;
    buttonElem.textContent = MESSAGE_ACTION_LABELS[action];
    bannerElem.appendChild(buttonElem);
  }

  return bannerElem;
};

/**
 * Shows a message in a banner, or clears it. A failure goes in the alert region, which screen
 * readers announce at once; the other tones go in the status region. A message already shown
 * stays as it is, so that it is not announced again.
 * @param {object} params
 * @param {string} params.text - The message, empty to clear the banner.
 * @param {string} [params.fallbackTone] - The tone of a message that `MESSAGE_BANNERS` does not
 *   list, as in `getMessageBanner`.
 * @param {{ status: string, alert: string }} [params.slots] - The selectors of the status region
 *   and of the alert region: those of the game by default.
 */
export const renderMessage = ({ text, fallbackTone, slots = GAME_MESSAGE_SLOTS }) => {
  const statusSlotElem = document.querySelector(slots.status);
  const alertSlotElem = document.querySelector(slots.alert);
  const hasSlots = statusSlotElem !== null && alertSlotElem !== null;
  if (!hasSlots) return;

  if (!text) {
    statusSlotElem.replaceChildren();
    alertSlotElem.replaceChildren();
    return;
  }

  const { tone, action } = getMessageBanner({ text, fallbackTone });
  const isAlert = tone === MESSAGE_TONES.danger;
  const slotElem = isAlert ? alertSlotElem : statusSlotElem;
  const otherSlotElem = isAlert ? statusSlotElem : alertSlotElem;
  otherSlotElem.replaceChildren();

  const isShown = slotElem.querySelector(SELECTORS.bannerText)?.textContent === text;
  if (isShown) return;

  slotElem.replaceChildren(buildBanner({ text, tone, action }));
};
