/**
 * Tells the page that the browser shows it, as it does after the loading of the page, or when the
 * player comes back to it with the Back button and the browser takes it from its cache.
 * @param {object} [params]
 * @param {boolean} [params.isFromCache] - Whether the page comes from the cache, yes by default.
 */
const showPage = ({ isFromCache = true } = {}) => {
  const event = new Event('pageshow');
  Object.defineProperty(event, 'persisted', { value: isFromCache });
  window.dispatchEvent(event);
};

export default showPage;
