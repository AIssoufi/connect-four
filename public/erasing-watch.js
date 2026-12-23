import { isKeyErased, listKeptKeys } from './browser-storage.js';
import { HELD_EVENTS_DELAY_MS } from './constants.js';
import { reloadPage } from './navigation.js';

/**
 * Loads the page again when the browser shows it from its cache, as the Back button does, after
 * the player erased something that the site kept: the page would still show it, such as a nickname,
 * a score or a seat. When nothing was erased, the page stays as the player left it. Every page
 * that loads a module which reads what the browser keeps starts this, before it listens to
 * `pageshow` itself.
 *
 * What the browser kept is remembered in the memory of the page, by key and never by value, and
 * never in the storage, which an erasing leaves empty. A key that was erased then kept again, such
 * as another nickname, is not missing: the browser tells that erasing by the `storage` event that
 * it held back, where it does. The same event on a page that stayed on the screen, in another tab,
 * changes nothing: that tab keeps its score and its seat, as the privacy page says.
 */
export const watchErasing = () => {
  /** What the browser kept when the page went away. */
  let keptKeys = [];

  /** Whether the page shows what was erased: it does until it is loaded again. */
  let isOutdated = false;

  /** When the browser last showed the page from its cache, on the clock of `performance`. */
  let shownAgainAtMs = -Infinity;

  const loadAgain = () => {
    isOutdated = true;
    reloadPage();
  };

  const onPageHide = () => {
    // A page that left before it was loaded again still has to be: its keys are gone already.
    if (!isOutdated) keptKeys = listKeptKeys();
  };

  /** @param {PageTransitionEvent} event - The page shown. */
  const onPageShow = (event) => {
    if (!event.persisted) return;

    shownAgainAtMs = performance.now();
    const hasErasedKey = keptKeys.some(isKeyErased);
    if (!isOutdated && !hasErasedKey) return;

    // The page is about to go: it must not play on meanwhile, nor keep a score again.
    event.stopImmediatePropagation();
    loadAgain();
  };

  /** @param {StorageEvent} event - The change, whose key is `null` when a storage was emptied. */
  const onStorage = (event) => {
    const isEmptied = event.key === null;
    const isHeldBack = performance.now() - shownAgainAtMs < HELD_EVENTS_DELAY_MS;
    if (isEmptied && isHeldBack) loadAgain();
  };

  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);
  window.addEventListener('storage', onStorage);
};
