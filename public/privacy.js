import { renderMessage } from './banner.js';
import { forgetBrowserData, isBrowserDataOpen } from './browser-storage.js';
import { MESSAGE_TONES } from './constants.js';
import { closeDialog, openDialog } from './dialog.js';
import { startHeader } from './header.js';
import {
  FORGET_BLOCKED_MESSAGE, FORGET_DONE_MESSAGE, FORGET_MESSAGE_SLOTS, FORGET_SELECTORS,
} from './privacy-constants.js';

/**
 * Gives the focus back to the button of the card, once the confirmation is closed. A button that
 * has it already is left alone: focusing it again would scroll away from the answer above it.
 */
const focusForgetButton = () => {
  const buttonElem = document.querySelector(FORGET_SELECTORS.openButton);
  if (document.activeElement !== buttonElem) buttonElem.focus();
};

/** Takes away the answer of the last erasing, so that the next one is announced again. */
const clearResult = () => renderMessage({ text: '', slots: FORGET_MESSAGE_SLOTS });

/**
 * Says above the button whether the browser forgot the player, and scrolls to the whole answer.
 * @param {boolean} isForgotten - Whether nothing is left in the browser.
 */
const showResult = (isForgotten) => {
  clearResult();
  renderMessage({
    text: isForgotten ? FORGET_DONE_MESSAGE : FORGET_BLOCKED_MESSAGE,
    fallbackTone: isForgotten ? MESSAGE_TONES.info : MESSAGE_TONES.danger,
    slots: FORGET_MESSAGE_SLOTS,
  });
  const slotSelector = isForgotten ? FORGET_MESSAGE_SLOTS.status : FORGET_MESSAGE_SLOTS.alert;
  document.querySelector(slotSelector)?.scrollIntoView?.({ block: 'nearest' });
};

/** Asks before erasing, or says at once that the browser blocks what the site keeps. */
const onOpenClick = () => {
  if (!isBrowserDataOpen()) {
    showResult(false);
    return;
  }
  clearResult();
  openDialog(FORGET_SELECTORS.dialog);
};

/** Closes the confirmation without erasing anything. */
const onCancelClick = () => {
  closeDialog(FORGET_SELECTORS.dialog);
  focusForgetButton();
};

/**
 * Erases what this browser keeps. The answer comes once the confirmation is closed, since screen
 * readers do not hear the page behind an open one.
 */
const onConfirmClick = () => {
  closeDialog(FORGET_SELECTORS.dialog);
  focusForgetButton();
  showResult(forgetBrowserData());
};

/**
 * Takes away the last answer when the browser shows the page from its cache: the player may have
 * played since, so that the browser keeps something again.
 * @param {PageTransitionEvent} event - The page shown.
 */
const onPageShow = (event) => {
  if (event.persisted) clearResult();
};

/**
 * Fills the header, then shows the card that erases what this browser keeps: without JavaScript,
 * its button would do nothing, so the page hides it.
 */
const startPrivacyPage = () => {
  startHeader();
  const cardElem = document.querySelector(FORGET_SELECTORS.card);
  if (!cardElem) return;

  [
    [FORGET_SELECTORS.openButton, onOpenClick],
    [FORGET_SELECTORS.cancelButton, onCancelClick],
    [FORGET_SELECTORS.confirmButton, onConfirmClick],
  ].forEach(([selector, listener]) => {
    document.querySelector(selector).addEventListener('click', listener);
  });
  // Escape closes the dialog without a click.
  document.querySelector(FORGET_SELECTORS.dialog).addEventListener('close', focusForgetButton);
  window.addEventListener('pageshow', onPageShow);
  cardElem.hidden = false;
};

document.addEventListener('DOMContentLoaded', startPrivacyPage);
