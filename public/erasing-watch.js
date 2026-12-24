import { isBrowserDataOpen, isKeyErased, listKeptKeys } from './browser-storage.js';
import { HELD_EVENTS_DELAY_MS } from './constants.js';
import { reloadPage } from './navigation.js';
import { isSeatKey } from './seat-store.js';

/**
 * Loads the page again when the browser shows it from its cache, as the Back button does, after
 * the player erased something that the site kept: the page would still show it, such as a nickname,
 * a score or a seat. When nothing was erased, the page stays as the player left it. Every page
 * that loads a module which reads what the browser keeps starts this, before it listens to
 * `pageshow` itself.
 *
 * The seat of an online game goes away without an erasing too: the player cancels or quits the
 * game, or the server deleted it. It counts on the page of that game alone, since no other page
 * shows it.
 *
 * What the browser kept is remembered in the memory of the page, by key and never by value, and
 * never in the storage, which an erasing leaves empty. A key that was erased then kept again, such
 * as another nickname, is not missing: the browser tells that erasing by the `storage` event that
 * it held back, where it does. WebKit never sends it: there, `watchKeptValue` replaces what the
 * page shows of a value that was erased then kept again. The same event on a page that stayed on
 * the screen, in another tab, changes nothing: that tab keeps its score and its seat, as the
 * privacy page says.
 * @param {object} [params]
 * @param {() => string|null} [params.getSeatCode] - Gives the code of the online game that the
 *   page shows, `null` for none.
 */
export const watchErasing = ({ getSeatCode = () => null } = {}) => {
  /** What the browser kept when the page went away. */
  let keptKeys = [];

  /** Whether the page shows what was erased: it does until it is loaded again. */
  let isOutdated = false;

  /** When the browser last showed the page from its cache, on the clock of `performance`. */
  let shownAgainAtMs = -Infinity;

  /**
   * @param {{ key: string }} keptKey - A key that the browser kept.
   * @returns {boolean} Whether it is the seat of a game that the page does not show.
   */
  const isSeatOfAnotherGame = ({ key }) => {
    const code = getSeatCode();
    const isOwnSeat = code !== null && isSeatKey({ key, code });
    return isSeatKey({ key }) && !isOwnSeat;
  };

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
    const hasErasedKey = keptKeys
      .filter((keptKey) => !isSeatOfAnotherGame(keptKey))
      .some(isKeyErased);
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

/**
 * Tells a page that Back shows again from the cache of the browser that a value it shows changed
 * while it was away, so that it replaces the old one: the player may have erased it, then given
 * another one, which `watchErasing` cannot see in every browser. A page starts `watchErasing`
 * first, so that nothing runs on a page about to be loaded again. The old value is remembered in
 * the memory of the page alone.
 * @param {object} params
 * @param {() => unknown} params.readValue - Reads the value that the browser keeps, as JSON can
 *   write it.
 * @param {(change: { previousValue: unknown, value: unknown }) => void} params.onChange - Runs
 *   with the value kept when the page went away, and the one kept now.
 */
export const watchKeptValue = ({ readValue, onChange }) => {
  /** The value kept when the page went away. */
  let previousValue;

  window.addEventListener('pagehide', () => {
    previousValue = readValue();
  });
  window.addEventListener('pageshow', (event) => {
    // A storage that is refused says nothing of what it keeps.
    if (!event.persisted || !isBrowserDataOpen()) return;

    const value = readValue();
    const isChanged = JSON.stringify(value) !== JSON.stringify(previousValue);
    if (isChanged) onChange({ previousValue, value });
  });
};
