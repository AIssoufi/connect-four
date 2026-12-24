/**
 * Tells the page that the player leaves it, as the browser does before it opens another one.
 * @param {object} [params]
 * @param {boolean} [params.isToCache] - Whether the browser puts the page in its cache, yes by
 *   default.
 */
const hidePage = ({ isToCache = true } = {}) => {
  const event = new Event('pagehide');
  Object.defineProperty(event, 'persisted', { value: isToCache });
  window.dispatchEvent(event);
};

export default hidePage;
